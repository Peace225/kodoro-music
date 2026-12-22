BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

-- Separate local staff authority; never derived from a listener or artist session.
CREATE ROLE kodoro_staff_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;
CREATE SCHEMA kodoro_staff AUTHORIZATION kodoro_staff_owner;
REVOKE ALL ON SCHEMA kodoro_staff FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT USAGE ON SCHEMA kodoro_staff TO kodoro_app;
GRANT USAGE ON SCHEMA public TO kodoro_staff_owner;

CREATE TABLE public.staff_local_identities (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  label varchar(50) NOT NULL UNIQUE CHECK(label ~ '^[A-Za-z0-9_.-]{3,50}$'),
  "accessHash" char(64) NOT NULL UNIQUE CHECK("accessHash" ~ '^[a-f0-9]{64}$'),
  "accessVersion" uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT true,
  "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.staff_local_sessions (
  "tokenHash" char(64) PRIMARY KEY CHECK("tokenHash" ~ '^[a-f0-9]{64}$'),
  "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "accessVersion" uuid NOT NULL,
  "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" timestamptz(3) NOT NULL,
  "revokedAt" timestamptz(3),
  CHECK("expiresAt">"createdAt")
);
CREATE INDEX staff_local_sessions_staff_expiry_idx ON public.staff_local_sessions("staffId","expiresAt");
REVOKE ALL ON public.staff_local_identities,public.staff_local_sessions FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT ON public.staff_local_identities TO kodoro_staff_owner;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.staff_local_sessions TO kodoro_staff_owner;

-- Minimum private metadata for the local dashboard. No audio bytes or phone numbers.
GRANT SELECT ("userId","stageName",status) ON public.artist_access_applications TO kodoro_staff_owner;
GRANT SELECT (id,"userId",title,"updatedAt") ON public.artist_release_plans TO kodoro_staff_owner;
GRANT SELECT (id,"userId",title,"createdAt") ON public.artist_studio_drafts TO kodoro_staff_owner;
GRANT SELECT ("draftId") ON public.artist_draft_audio_files TO kodoro_staff_owner;
GRANT SELECT (id,"releaseId","userId",service,amount,status,"requestedAt") ON public.artist_promotion_requests TO kodoro_staff_owner;
GRANT SELECT ("requestId",decision) ON public.artist_promotion_reviews TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.read_session(p_hash text)
RETURNS uuid LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $session$
 SELECT i.id FROM public.staff_local_sessions s JOIN public.staff_local_identities i ON i.id=s."staffId"
 WHERE current_database()='kodoro_music_dev' AND p_hash ~ '^[a-f0-9]{64}$' AND s."tokenHash"=p_hash
   AND s."revokedAt" IS NULL AND s."expiresAt">statement_timestamp()
   AND i.enabled AND i."accessVersion"=s."accessVersion"
$session$;
ALTER FUNCTION kodoro_staff.read_session(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.read_session(text) FROM PUBLIC,kodoro_app,kodoro_registration_owner;

CREATE FUNCTION kodoro_staff.sign_in(p_access_hash text,p_session_hash text)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $login$
DECLARE v_staff public.staff_local_identities%ROWTYPE;
BEGIN
 IF current_database()<>'kodoro_music_dev' OR p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$'
     OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' OR p_access_hash=p_session_hash
 THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT * INTO v_staff FROM public.staff_local_identities i WHERE i."accessHash"=p_access_hash AND i.enabled;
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

CREATE FUNCTION kodoro_staff.sign_out(p_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $logout$
BEGIN
 IF current_database()<>'kodoro_music_dev' OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 UPDATE public.staff_local_sessions SET "revokedAt"=clock_timestamp() WHERE "tokenHash"=p_hash AND "revokedAt" IS NULL;
 RETURN true;
END;
$logout$;
ALTER FUNCTION kodoro_staff.sign_out(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.sign_out(text) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.sign_out(text) TO kodoro_app;

CREATE FUNCTION kodoro_staff.dashboard(p_hash text)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $dashboard$
DECLARE v_staff uuid; v_label text; v_requests jsonb; v_drafts jsonb;
BEGIN
 v_staff:=kodoro_staff.read_session(p_hash);
 IF v_staff IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT label INTO v_label FROM public.staff_local_identities WHERE id=v_staff;

 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',q.id,'releaseId',q."releaseId",'artist',q."stageName",
     'title',q.title,'service',q.service,'amount',q.amount,'decision',q.decision) ORDER BY q."requestedAt" DESC,q.id),'[]'::jsonb)
 INTO v_requests FROM (
   SELECT r.id,r."releaseId",a."stageName",p.title,r.service,r.amount,coalesce(v.decision,'PENDING') AS decision,r."requestedAt"
   FROM public.artist_promotion_requests r
   JOIN public.artist_release_plans p ON p.id=r."releaseId" AND p."userId"=r."userId"
   JOIN public.artist_access_applications a ON a."userId"=r."userId" AND a.status='APPROVED'
   LEFT JOIN public.artist_promotion_reviews v ON v."requestId"=r.id
   WHERE r.status='REQUESTED' ORDER BY r."requestedAt" DESC,r.id LIMIT 50
 ) q;

 SELECT coalesce(jsonb_agg(jsonb_build_object('draftId',q.id,'artist',q."stageName",'title',q.title,'hasAudio',q."hasAudio") ORDER BY q."createdAt" DESC,q.id),'[]'::jsonb)
 INTO v_drafts FROM (
   SELECT d.id,a."stageName",d.title,d."createdAt",EXISTS(SELECT 1 FROM public.artist_draft_audio_files f WHERE f."draftId"=d.id) AS "hasAudio"
   FROM public.artist_studio_drafts d JOIN public.artist_access_applications a ON a."userId"=d."userId" AND a.status='APPROVED'
   ORDER BY d."createdAt" DESC,d.id LIMIT 50
 ) q;

 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('label',v_label,'currency','XAF',
   'services',jsonb_build_array(
     jsonb_build_object('service','ASSISTED_PUBLICATION','amount',500,'days',NULL),
     jsonb_build_object('service','BOOST_7D','amount',1500,'days',7),
     jsonb_build_object('service','CAMPAIGN_30D','amount',2500,'days',30)),
   'requests',v_requests,'drafts',v_drafts,'priceEditingEnabled',false,'audioUploadEnabled',false,'publicationEnabled',false);
END;
$dashboard$;
ALTER FUNCTION kodoro_staff.dashboard(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.dashboard(text) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.dashboard(text) TO kodoro_app;
COMMIT;
