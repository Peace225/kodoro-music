BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.staff_local_identities ADD COLUMN role varchar(24) NOT NULL DEFAULT 'UNASSIGNED'
 CHECK(role IN ('UNASSIGNED','SUPER_ADMIN','ARTIST_MANAGER','AUDIO_MANAGER','EDITORIAL_MANAGER','MARKETING_MANAGER','FINANCE_MANAGER'));
-- Existing named local administrator remains the sole privileged bootstrap identity.
UPDATE public.staff_local_identities SET role='SUPER_ADMIN' WHERE label='kodoro-admin';
DO $root$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE role='SUPER_ADMIN' AND enabled)
 THEN RAISE EXCEPTION 'Active local kodoro-admin required'; END IF;
END $root$;
ALTER TABLE public.staff_local_identities ADD CONSTRAINT staff_super_admin_label_check CHECK(role<>'SUPER_ADMIN' OR label='kodoro-admin');
CREATE TABLE public.staff_local_role_audit (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "actorId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "targetId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 action varchar(16) NOT NULL CHECK(action IN ('CREATE','ASSIGN','DISABLE','ROTATE')),
 "oldRole" varchar(24), "newRole" varchar(24) NOT NULL,
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.staff_local_role_audit FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT INSERT ON public.staff_local_role_audit TO kodoro_staff_owner;
GRANT INSERT(label,role,"accessHash"),UPDATE(role,enabled,"accessHash","accessVersion") ON public.staff_local_identities TO kodoro_staff_owner;
CREATE OR REPLACE FUNCTION kodoro_staff.sign_in(p_access_hash text,p_session_hash text)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $login$
DECLARE v_staff public.staff_local_identities%ROWTYPE;
BEGIN
 IF current_database()<>'kodoro_music_dev' OR p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$'
     OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' OR p_access_hash=p_session_hash
 THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT * INTO v_staff FROM public.staff_local_identities i WHERE i."accessHash"=p_access_hash AND i.enabled AND i.role<>'UNASSIGNED';
 IF NOT FOUND THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 DELETE FROM public.staff_local_sessions s WHERE s."expiresAt"<=clock_timestamp();
 INSERT INTO public.staff_local_sessions("tokenHash","staffId","accessVersion","expiresAt")
 VALUES(p_session_hash,v_staff.id,v_staff."accessVersion",clock_timestamp()+interval '1 hour');
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('label',v_staff.label);
END;
$login$;
ALTER FUNCTION kodoro_staff.sign_in(text,text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.sign_in(text,text) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.sign_in(text,text) TO kodoro_app;

CREATE OR REPLACE FUNCTION kodoro_staff.dashboard(p_hash text)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $dashboard$
DECLARE v_staff uuid; v_label text; v_role text; v_staff_list jsonb; v_requests jsonb; v_drafts jsonb;
BEGIN
 v_staff:=kodoro_staff.read_session(p_hash);
 IF v_staff IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT label,role INTO v_label,v_role FROM public.staff_local_identities WHERE id=v_staff;
 IF v_role='UNASSIGNED' THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT CASE WHEN v_role='SUPER_ADMIN' THEN COALESCE(jsonb_agg(jsonb_build_object('label',i.label,'role',i.role,'enabled',i.enabled) ORDER BY i.label),'[]'::jsonb) ELSE '[]'::jsonb END
 INTO v_staff_list FROM public.staff_local_identities i;

 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',q.id,'releaseId',q."releaseId",'artist',q."stageName",
     'title',q.title,'service',q.service,'amount',q.amount,'decision',q.decision) ORDER BY q."requestedAt" DESC,q.id),'[]'::jsonb)
 INTO v_requests FROM (
   SELECT r.id,r."releaseId",a."stageName",p.title,r.service,r.amount,coalesce(v.decision,'PENDING') AS decision,r."requestedAt"
   FROM public.artist_promotion_requests r
   JOIN public.artist_release_plans p ON p.id=r."releaseId" AND p."userId"=r."userId"
   JOIN public.artist_access_applications a ON a."userId"=r."userId" AND a.status='APPROVED'
   LEFT JOIN public.artist_promotion_reviews v ON v."requestId"=r.id
   WHERE r.status='REQUESTED' AND (v_role IN ('SUPER_ADMIN','ARTIST_MANAGER')
     OR (v_role='EDITORIAL_MANAGER' AND r.service='ASSISTED_PUBLICATION')
     OR (v_role='MARKETING_MANAGER' AND r.service<>'ASSISTED_PUBLICATION')) ORDER BY r."requestedAt" DESC,r.id LIMIT 50
 ) q;

 SELECT coalesce(jsonb_agg(jsonb_build_object('draftId',q.id,'artist',q."stageName",'title',q.title,'hasAudio',q."hasAudio") ORDER BY q."createdAt" DESC,q.id),'[]'::jsonb)
 INTO v_drafts FROM (
   SELECT d.id,a."stageName",d.title,d."createdAt",EXISTS(SELECT 1 FROM public.artist_draft_audio_files f WHERE f."draftId"=d.id) AS "hasAudio"
   FROM public.artist_studio_drafts d JOIN public.artist_access_applications a ON a."userId"=d."userId" AND a.status='APPROVED'
   WHERE v_role IN ('SUPER_ADMIN','ARTIST_MANAGER','AUDIO_MANAGER') ORDER BY d."createdAt" DESC,d.id LIMIT 50
 ) q;

 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('label',v_label,'currency','XAF','role',v_role,'staffMembers',v_staff_list,
   'services',CASE WHEN v_role IN ('SUPER_ADMIN','FINANCE_MANAGER') THEN jsonb_build_array(
     jsonb_build_object('service','ASSISTED_PUBLICATION','amount',500,'days',NULL),
     jsonb_build_object('service','BOOST_7D','amount',1500,'days',7),
     jsonb_build_object('service','CAMPAIGN_30D','amount',2500,'days',30)) ELSE '[]'::jsonb END,
   'requests',v_requests,'drafts',v_drafts,'priceEditingEnabled',false,'audioUploadEnabled',false,'publicationEnabled',false);
END;
$dashboard$;
ALTER FUNCTION kodoro_staff.dashboard(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.dashboard(text) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.dashboard(text) TO kodoro_app;

CREATE FUNCTION kodoro_staff.manage(p_hash text,p_action text,p_label text,p_role text,p_key_hash text)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $manage$
DECLARE v_actor uuid; v_target public.staff_local_identities%ROWTYPE; v_old text;
BEGIN
 v_actor:=kodoro_staff.read_session(p_hash);
 IF v_actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE id=v_actor AND role='SUPER_ADMIN')
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_label IS NULL OR p_label !~ '^[A-Za-z0-9_.-]{3,50}$' OR lower(p_label)='kodoro-admin'
    OR p_action IS NULL OR p_action NOT IN ('CREATE','ASSIGN','DISABLE','ROTATE')
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF (p_action IN ('CREATE','ASSIGN') AND (p_role IS NULL OR p_role NOT IN ('ARTIST_MANAGER','AUDIO_MANAGER','EDITORIAL_MANAGER','MARKETING_MANAGER','FINANCE_MANAGER')))
    OR (p_action IN ('DISABLE','ROTATE') AND p_role IS NOT NULL)
    OR (p_action IN ('CREATE','ROTATE') AND (p_key_hash IS NULL OR p_key_hash !~ '^[a-f0-9]{64}$'))
    OR (p_action IN ('ASSIGN','DISABLE') AND p_key_hash IS NOT NULL)
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 -- Serialize account directory and enforce caps even under concurrent requests.
 PERFORM pg_catalog.pg_advisory_xact_lock(9321724);
 IF p_action='CREATE' THEN
  IF (SELECT count(*) FROM public.staff_local_identities)>=100 OR EXISTS(SELECT 1 FROM public.staff_local_identities WHERE lower(label)=lower(p_label))
  THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.staff_local_identities(label,role,"accessHash") VALUES(p_label,p_role,p_key_hash) RETURNING * INTO v_target;
 ELSE
  SELECT * INTO v_target FROM public.staff_local_identities WHERE label=p_label FOR UPDATE;
  IF NOT FOUND OR v_target.id=v_actor OR v_target.role='SUPER_ADMIN' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_old:=v_target.role;
  IF p_action='ASSIGN' THEN
   UPDATE public.staff_local_identities SET role=p_role,"accessVersion"=pg_catalog.gen_random_uuid() WHERE id=v_target.id RETURNING * INTO v_target;
  ELSIF p_action='DISABLE' THEN
   UPDATE public.staff_local_identities SET enabled=false,"accessVersion"=pg_catalog.gen_random_uuid() WHERE id=v_target.id RETURNING * INTO v_target;
  ELSE
   IF v_target.role='UNASSIGNED' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.staff_local_identities SET enabled=true,"accessHash"=p_key_hash,"accessVersion"=pg_catalog.gen_random_uuid() WHERE id=v_target.id RETURNING * INTO v_target;
  END IF;
 END IF;
 INSERT INTO public.staff_local_role_audit("actorId","targetId",action,"oldRole","newRole") VALUES(v_actor,v_target.id,p_action,v_old,v_target.role);
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('label',v_target.label,'role',v_target.role,'enabled',v_target.enabled);
END;
$manage$;
ALTER FUNCTION kodoro_staff.manage(text,text,text,text,text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.manage(text,text,text,text,text) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.manage(text,text,text,text,text) TO kodoro_app;
COMMIT;
