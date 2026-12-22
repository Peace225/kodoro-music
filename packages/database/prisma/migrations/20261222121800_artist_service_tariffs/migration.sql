BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.artist_service_tariff_versions (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 service varchar(24) NOT NULL CHECK(service IN ('ASSISTED_PUBLICATION','BOOST_7D','CAMPAIGN_30D')),
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 100000),
 "durationDays" integer,
 "staffId" uuid REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT artist_tariff_version_service_key UNIQUE(service,id),
 CONSTRAINT artist_tariff_version_quote_key UNIQUE(service,id,amount),
 CHECK((service='ASSISTED_PUBLICATION' AND "durationDays" IS NULL) OR
       (service='BOOST_7D' AND "durationDays" IS NOT NULL AND "durationDays"=7) OR
       (service='CAMPAIGN_30D' AND "durationDays" IS NOT NULL AND "durationDays"=30))
);
CREATE TABLE public.artist_service_tariffs (
 service varchar(24) PRIMARY KEY,
 revision uuid NOT NULL,
 CONSTRAINT artist_service_tariffs_version_fk FOREIGN KEY(service,revision) REFERENCES public.artist_service_tariff_versions(service,id) ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO public.artist_service_tariff_versions(service,amount,"durationDays") VALUES
 ('ASSISTED_PUBLICATION',500,NULL),('BOOST_7D',1500,7),('CAMPAIGN_30D',2500,30);
INSERT INTO public.artist_service_tariffs(service,revision) SELECT service,id FROM public.artist_service_tariff_versions;
ALTER TABLE public.artist_promotion_requests ADD COLUMN "tariffRevision" uuid;
UPDATE public.artist_promotion_requests r SET "tariffRevision"=p.id FROM public.artist_service_tariff_versions p WHERE p.service=r.service AND p.amount=r.amount;
ALTER TABLE public.artist_promotion_requests ALTER COLUMN "tariffRevision" SET NOT NULL;
ALTER TABLE public.artist_promotion_requests DROP CONSTRAINT artist_promotion_requests_price_check;
ALTER TABLE public.artist_promotion_requests ADD CONSTRAINT artist_promotion_requests_price_version_check CHECK(amount BETWEEN 1 AND 100000 AND
 ((service='ASSISTED_PUBLICATION' AND "durationDays" IS NULL) OR
 (service='BOOST_7D' AND "durationDays" IS NOT NULL AND "durationDays"=7) OR
 (service='CAMPAIGN_30D' AND "durationDays" IS NOT NULL AND "durationDays"=30)));
ALTER TABLE public.artist_promotion_requests ADD CONSTRAINT artist_promotion_requests_tariff_version_fk FOREIGN KEY(service,"tariffRevision",amount)
 REFERENCES public.artist_service_tariff_versions(service,id,amount) ON DELETE RESTRICT ON UPDATE CASCADE;
REVOKE ALL ON public.artist_service_tariff_versions,public.artist_service_tariffs FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT SELECT ON public.artist_service_tariff_versions,public.artist_service_tariffs TO kodoro_registration_owner,kodoro_staff_owner;
GRANT INSERT ON public.artist_service_tariff_versions TO kodoro_staff_owner;
GRANT UPDATE(revision) ON public.artist_service_tariffs TO kodoro_staff_owner;
REVOKE UPDATE ON public.artist_promotion_requests FROM kodoro_registration_owner;
GRANT UPDATE(status,"cancelledAt") ON public.artist_promotion_requests TO kodoro_registration_owner;

CREATE FUNCTION kodoro_staff.update_service_tariff(p_hash text,p_service text,p_amount integer,p_revision uuid)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $tariff$
DECLARE v_staff uuid; v_current uuid; v_old integer; v_days integer; v_new uuid;
BEGIN
 v_staff:=kodoro_staff.read_session(p_hash);
 IF v_staff IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.staff_local_identities WHERE id=v_staff AND role='SUPER_ADMIN')
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_service IS NULL OR p_service NOT IN ('ASSISTED_PUBLICATION','BOOST_7D','CAMPAIGN_30D') OR p_amount IS NULL OR p_amount NOT BETWEEN 1 AND 100000 OR p_revision IS NULL
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:promotion-tariff:'||p_service,0));
 SELECT t.revision,v.amount,v."durationDays" INTO v_current,v_old,v_days FROM public.artist_service_tariffs t
 JOIN public.artist_service_tariff_versions v ON v.id=t.revision AND v.service=t.service WHERE t.service=p_service;
 IF NOT FOUND THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF v_current<>p_revision THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 IF v_old=p_amount THEN v_new:=v_current;
 ELSE
  INSERT INTO public.artist_service_tariff_versions(service,amount,"durationDays","staffId") VALUES(p_service,p_amount,v_days,v_staff) RETURNING id INTO v_new;
  UPDATE public.artist_service_tariffs SET revision=v_new WHERE service=p_service;
 END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('service',p_service,'amount',p_amount,'days',v_days,'revision',v_new);
END;
$tariff$;
ALTER FUNCTION kodoro_staff.update_service_tariff(text,text,integer,uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.update_service_tariff(text,text,integer,uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.update_service_tariff(text,text,integer,uuid) TO kodoro_app;
CREATE OR REPLACE FUNCTION kodoro_auth.artist_promotion_project(p_session_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $promotion$
DECLARE
  v_user uuid; v_release uuid; v_title text; v_action text; v_service text; v_request uuid;
  v_amount integer; v_days integer; v_revision uuid; v_requested_revision uuid; v_items jsonb; v_sponsor text; v_official text;
  id_pattern constant text:='^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>2048
    OR jsonb_typeof(p_input->'releaseId') IS DISTINCT FROM 'string' OR (p_input->>'releaseId') !~ id_pattern
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;

  v_release:=(p_input->>'releaseId')::uuid;
  SELECT p.title INTO v_title FROM public.artist_release_plans p WHERE p.id=v_release AND p."userId"=v_user FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  v_action:=p_input->>'action';
  IF v_action='READ' AND NOT EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','releaseId')) THEN NULL;
  ELSIF v_action='REQUEST' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','releaseId','service','tariffRevision'))
      OR jsonb_typeof(p_input->'service') IS DISTINCT FROM 'string'
      OR jsonb_typeof(p_input->'tariffRevision') IS DISTINCT FROM 'string' OR (p_input->>'tariffRevision') !~ id_pattern
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_service:=p_input->>'service';
    IF v_service NOT IN ('ASSISTED_PUBLICATION','BOOST_7D','CAMPAIGN_30D') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_requested_revision:=(p_input->>'tariffRevision')::uuid;
    PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:promotion-tariff:'||v_service,0));
    SELECT r."tariffRevision" INTO v_revision FROM public.artist_promotion_requests r
    WHERE r."releaseId"=v_release AND r."userId"=v_user AND r.service=v_service AND r.status='REQUESTED';
    IF FOUND THEN
      IF v_revision<>v_requested_revision THEN RETURN QUERY SELECT 'PRICE_CHANGED'::text,NULL::jsonb; RETURN; END IF;
    ELSE
      SELECT v.amount,v."durationDays",t.revision INTO v_amount,v_days,v_revision FROM public.artist_service_tariffs t
      JOIN public.artist_service_tariff_versions v ON v.id=t.revision AND v.service=t.service WHERE t.service=v_service;
      IF NOT FOUND OR v_revision<>v_requested_revision THEN RETURN QUERY SELECT 'PRICE_CHANGED'::text,NULL::jsonb; RETURN; END IF;
      IF (SELECT count(*) FROM public.artist_promotion_requests r WHERE r."userId"=v_user)>=300
      THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;
      INSERT INTO public.artist_promotion_requests("releaseId","userId",service,amount,"durationDays","tariffRevision")
      VALUES(v_release,v_user,v_service,v_amount,v_days,v_revision);
    END IF;
  ELSIF v_action='CANCEL' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','releaseId','requestId'))
       OR jsonb_typeof(p_input->'requestId') IS DISTINCT FROM 'string' OR (p_input->>'requestId') !~ id_pattern
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_request:=(p_input->>'requestId')::uuid;
    IF NOT EXISTS(SELECT 1 FROM public.artist_promotion_requests r WHERE r.id=v_request AND r."userId"=v_user AND r."releaseId"=v_release)
    THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
    UPDATE public.artist_promotion_requests r SET status='CANCELLED',"cancelledAt"=clock_timestamp()
      WHERE r.id=v_request AND r."userId"=v_user AND r."releaseId"=v_release AND r.status='REQUESTED';
  ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;
  SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'service',p.service,'amount',coalesce(r.amount,v.amount),'currentAmount',v.amount,'tariffRevision',p.revision,'requestTariffRevision',r."tariffRevision",'durationDays',v."durationDays",'requestId',r.id,
    'reviewState',CASE WHEN r.id IS NULL THEN 'NONE' ELSE coalesce(d.decision,'PENDING') END,
    'reviewNote',d.note
  ) ORDER BY CASE p.service WHEN 'ASSISTED_PUBLICATION' THEN 1 WHEN 'BOOST_7D' THEN 2 ELSE 3 END) INTO v_items
  FROM public.artist_service_tariffs p JOIN public.artist_service_tariff_versions v ON v.id=p.revision AND v.service=p.service
  LEFT JOIN public.artist_promotion_requests r ON r."releaseId"=v_release AND r."userId"=v_user AND r.service=p.service AND r.status='REQUESTED'
  LEFT JOIN public.artist_promotion_reviews d ON d."requestId"=r.id;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM public.artist_editorial_preparations e WHERE e."releaseId"=v_release AND e.kind='SPONSOR' AND e.status='PREPARED') THEN 'PREPARED' ELSE 'NONE' END INTO v_sponsor;
  SELECT CASE WHEN e.status='PREPARED' THEN CASE WHEN EXISTS(
    SELECT 1 FROM public.artist_release_reviews review WHERE review."releaseId"=v_release AND review.status='APPROVED_METADATA'
     AND review.snapshot=e."reviewSnapshot" AND review.snapshot=kodoro_auth.artist_release_review_snapshot(v_release))
    THEN 'PREPARED' ELSE 'RECHECK_REQUIRED' END ELSE 'NONE' END INTO v_official
  FROM public.artist_editorial_preparations e WHERE e."releaseId"=v_release AND e.kind='OFFICIAL_PUBLICATION';
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object(
    'releaseId',v_release,'title',v_title,'currency','XAF','items',v_items,
    'sponsorship',v_sponsor,'officialPublication',coalesce(v_official,'NONE'),
    'publisherLabel',CASE WHEN v_official IN ('PREPARED','RECHECK_REQUIRED') THEN 'KÖDÖRÖ MUSIC OFFICIEL' ELSE NULL END,
    'paymentEnabled',false,'activationEnabled',false,'officialPublishingEnabled',false);
END;
$promotion$;
ALTER FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_promotion_project(text,jsonb) TO kodoro_app;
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
    'services',CASE WHEN v_role IN ('SUPER_ADMIN','FINANCE_MANAGER') THEN
    (SELECT jsonb_agg(jsonb_build_object('service',t.service,'amount',v.amount,'days',v."durationDays",'revision',v.id)
      ORDER BY CASE t.service WHEN 'ASSISTED_PUBLICATION' THEN 1 WHEN 'BOOST_7D' THEN 2 ELSE 3 END)
    FROM public.artist_service_tariffs t JOIN public.artist_service_tariff_versions v ON v.id=t.revision AND v.service=t.service)
    ELSE '[]'::jsonb END,
   'requests',v_requests,'drafts',v_drafts,'priceEditingEnabled',v_role='SUPER_ADMIN','audioUploadEnabled',false,'publicationEnabled',false);
END;
$dashboard$;
ALTER FUNCTION kodoro_staff.dashboard(text) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.dashboard(text) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.dashboard(text) TO kodoro_app;

COMMIT;
