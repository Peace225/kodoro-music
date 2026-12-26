BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local development database only'; END IF;
 IF NOT has_function_privilege('kodoro_registration_owner','kodoro_auth.lock_listener_account(text)','EXECUTE') THEN RAISE EXCEPTION 'Listener lock missing'; END IF;
END $$;
CREATE TABLE public.organization_workspace_requests (
 "userId" uuid PRIMARY KEY REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
 "requestId" uuid NOT NULL UNIQUE DEFAULT pg_catalog.gen_random_uuid(),
 name varchar(120) NOT NULL CHECK(char_length(name) BETWEEN 2 AND 120 AND name !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
 "countryCode" char(2) NOT NULL CHECK("countryCode" ~ '^[A-Z]{2}$'),
 category varchar(24) NOT NULL CHECK(category IN ('RECORD_LABEL','RECORDING_STUDIO','MUSIC_PUBLISHER','DISTRIBUTION_COMPANY','ARTIST_AGENCY','EVENT_COMPANY','MEDIA_COMPANY','TRAINING_INSTITUTION','CULTURAL_INSTITUTION','RIGHTS_ORGANIZATION','ASSOCIATION','OTHER')),
 "authorityConfirmed" boolean NOT NULL CHECK("authorityConfirmed" IS TRUE),
 biography varchar(500) NOT NULL DEFAULT '' CHECK(biography !~ '[[:cntrl:]]'),
 "serviceSummary" varchar(500) NOT NULL DEFAULT '' CHECK("serviceSummary" !~ '[[:cntrl:]]'),
 status varchar(16) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED')),
 "reviewReason" varchar(24) CHECK("reviewReason" IN ('APPLICATION_ACCEPTED','INCOMPLETE_APPLICATION','OTHER_REVIEW')),
 "reviewedAt" timestamptz(3),
 "submittedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK((status='PENDING' AND "reviewReason" IS NULL AND "reviewedAt" IS NULL) OR
 (status='APPROVED' AND "reviewReason" IS NOT NULL AND "reviewReason"='APPLICATION_ACCEPTED' AND "reviewedAt" IS NOT NULL) OR
 (status='REJECTED' AND "reviewReason" IS NOT NULL AND "reviewReason" IN ('INCOMPLETE_APPLICATION','OTHER_REVIEW') AND "reviewedAt" IS NOT NULL))
);
CREATE INDEX "organization_workspace_requests_status_submittedAt_idx" ON public.organization_workspace_requests(status,"submittedAt");
CREATE TABLE public.organization_workspace_review_audit (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "requestId" uuid NOT NULL,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 decision varchar(16) NOT NULL CHECK(decision IN ('APPROVED','REJECTED')),
 reason varchar(24) NOT NULL CHECK(reason IN ('APPLICATION_ACCEPTED','INCOMPLETE_APPLICATION','OTHER_REVIEW')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.organization_workspace_requests,public.organization_workspace_review_audit FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT SELECT,INSERT("userId",name,"countryCode",category,"authorityConfirmed",biography,"serviceSummary"),UPDATE(biography,"serviceSummary"),DELETE ON public.organization_workspace_requests TO kodoro_registration_owner;
GRANT SELECT,UPDATE(status,"reviewReason","reviewedAt") ON public.organization_workspace_requests TO kodoro_staff_owner;
GRANT INSERT ON public.organization_workspace_review_audit TO kodoro_staff_owner;

CREATE FUNCTION kodoro_auth.organization_workspace(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $body$
DECLARE v_user uuid; v_action text; v_row public.organization_workspace_requests%ROWTYPE;
 v_name text; v_country text; v_category text; v_bio text; v_summary text;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 v_user:=kodoro_auth.lock_listener_account(p_hash);
 IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_action:=p_input->>'action';
 IF v_action IS NULL OR v_action NOT IN ('READ','SUBMIT','PROFILE','WITHDRAW') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('READ','WITHDRAW') THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>1 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 ELSE
  IF jsonb_typeof(p_input->'biography') IS DISTINCT FROM 'string' OR jsonb_typeof(p_input->'serviceSummary') IS DISTINCT FROM 'string'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_bio:=p_input->>'biography'; v_summary:=p_input->>'serviceSummary';
  IF char_length(v_bio)>500 OR char_length(v_summary)>500 OR v_bio~'[[:cntrl:]]' OR v_summary~'[[:cntrl:]]'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 END IF;
 IF v_action='SUBMIT' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>7 OR NOT p_input ?& ARRAY['action','name','countryCode','category','authorityConfirmed','biography','serviceSummary'] OR (p_input->'authorityConfirmed') IS DISTINCT FROM 'true'::jsonb
     OR jsonb_typeof(p_input->'name') IS DISTINCT FROM 'string' OR jsonb_typeof(p_input->'countryCode') IS DISTINCT FROM 'string'
     OR jsonb_typeof(p_input->'category') IS DISTINCT FROM 'string'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_name:=p_input->>'name'; v_country:=p_input->>'countryCode'; v_category:=p_input->>'category';
  IF char_length(v_name) NOT BETWEEN 2 AND 120 OR v_name~'^[[:space:]]|[[:space:]]$|[[:cntrl:]]' OR v_country!~'^[A-Z]{2}$'
   OR v_category NOT IN ('RECORD_LABEL','RECORDING_STUDIO','MUSIC_PUBLISHER','DISTRIBUTION_COMPANY','ARTIST_AGENCY','EVENT_COMPANY','MEDIA_COMPANY','TRAINING_INSTITUTION','CULTURAL_INSTITUTION','RIGHTS_ORGANIZATION','ASSOCIATION','OTHER')
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  IF EXISTS(SELECT 1 FROM public.organization_workspace_requests a WHERE a."userId"=v_user AND a.status<>'REJECTED')
  THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  DELETE FROM public.organization_workspace_requests a WHERE a."userId"=v_user AND a.status='REJECTED';
  INSERT INTO public.organization_workspace_requests("userId",name,"countryCode",category,"authorityConfirmed",biography,"serviceSummary")
  VALUES(v_user,v_name,v_country,v_category,true,v_bio,v_summary);
 ELSIF v_action='PROFILE' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  UPDATE public.organization_workspace_requests a SET biography=v_bio,"serviceSummary"=v_summary WHERE a."userId"=v_user AND a.status='APPROVED';
  IF NOT FOUND THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 ELSIF v_action='WITHDRAW' THEN
  IF EXISTS(SELECT 1 FROM public.organization_workspace_requests a WHERE a."userId"=v_user AND a.status='APPROVED') THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  DELETE FROM public.organization_workspace_requests a WHERE a."userId"=v_user AND a.status IN ('PENDING','REJECTED');
 END IF;
 SELECT a.* INTO v_row FROM public.organization_workspace_requests a WHERE a."userId"=v_user;
 IF NOT FOUND THEN RETURN QUERY SELECT 'OK'::text,jsonb_build_object('application',NULL); RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('application',jsonb_build_object(
 'requestId',v_row."requestId",'name',v_row.name,'countryCode',v_row."countryCode",'category',v_row.category,'authorityConfirmed',v_row."authorityConfirmed",'biography',v_row.biography,
 'serviceSummary',v_row."serviceSummary",'status',v_row.status,'reviewReason',v_row."reviewReason",'reviewedAt',v_row."reviewedAt",'submittedAt',v_row."submittedAt"));
END;
$body$;
ALTER FUNCTION kodoro_auth.organization_workspace(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.organization_workspace(text,jsonb) FROM PUBLIC,kodoro_app,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.organization_workspace(text,jsonb) TO kodoro_app;

CREATE FUNCTION kodoro_staff.organization_workspace(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $staff$
DECLARE v_actor uuid; v_role text; v_action text; v_id uuid; v_user uuid; v_reason text; v_status text; v_offset int; v_query text; v_items jsonb; v_more boolean;
BEGIN
 IF current_database()<>'kodoro_music_dev' THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 v_actor:=kodoro_staff.read_session(p_hash);
 IF v_actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO v_role FROM public.staff_local_identities WHERE id=v_actor;
 IF v_role IS NULL OR v_role NOT IN ('SUPER_ADMIN','ARTIST_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_action:=p_input->>'action';
 IF v_action='LIST' THEN
  IF NOT p_input ?& ARRAY['action','query','offset'] OR jsonb_typeof(p_input->'query') IS DISTINCT FROM 'string' OR char_length(p_input->>'query')>80 OR p_input->>'query'~'[[:cntrl:]]'
     OR jsonb_typeof(p_input->'offset') IS DISTINCT FROM 'number' OR coalesce(p_input->>'offset','')!~'^([0-9]{1,4}|10000)$'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_query:=lower(trim(p_input->>'query')); v_offset:=(p_input->>'offset')::int;
  WITH page AS (
   SELECT a.*,u.status::text AS "accountStatus",row_number() OVER (ORDER BY (a.status='PENDING') DESC,a."submittedAt" DESC,a."requestId") rn
   FROM public.organization_workspace_requests a JOIN public.users u ON u.id=a."userId"
   WHERE kodoro_staff.is_moderatable_listener(u.id) AND (v_query='' OR strpos(lower(a.name),v_query)>0 OR strpos(lower(a.category),v_query)>0)
   ORDER BY (a.status='PENDING') DESC,a."submittedAt" DESC,a."requestId" OFFSET v_offset LIMIT 51
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',"requestId",'name',name,'countryCode',"countryCode",'category',category,'authorityConfirmed',"authorityConfirmed",'biography',biography,
   'serviceSummary',"serviceSummary",'status',status,'reviewReason',"reviewReason",'reviewedAt',"reviewedAt",'submittedAt',"submittedAt",'accountStatus',"accountStatus") ORDER BY rn)
   FILTER(WHERE rn<=v_offset+50),'[]'::jsonb),count(*)>50 INTO v_items,v_more FROM page;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('items',v_items,'offset',v_offset,'hasMore',v_more); RETURN;
 END IF;
 IF v_action IS NULL OR v_action NOT IN ('APPROVE','REJECT') OR NOT p_input ?& ARRAY['action','requestId','reason'] OR
  coalesce(p_input->>'requestId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' OR jsonb_typeof(p_input->'reason') IS DISTINCT FROM 'string'
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_reason:=p_input->>'reason'; v_id:=(p_input->>'requestId')::uuid;
 IF (v_action='APPROVE' AND v_reason<>'APPLICATION_ACCEPTED') OR (v_action='REJECT' AND v_reason NOT IN ('INCOMPLETE_APPLICATION','OTHER_REVIEW'))
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 SELECT "userId" INTO v_user FROM public.organization_workspace_requests WHERE "requestId"=v_id;
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 SELECT status::text INTO v_status FROM public.users WHERE id=v_user FOR UPDATE;
 IF NOT FOUND OR NOT kodoro_staff.is_moderatable_listener(v_user) THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 IF v_status<>'ACTIVE' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 UPDATE public.organization_workspace_requests SET status=CASE WHEN v_action='APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,
 "reviewReason"=v_reason,"reviewedAt"=clock_timestamp() WHERE "requestId"=v_id AND "userId"=v_user AND status='PENDING';
 IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 INSERT INTO public.organization_workspace_review_audit("requestId","staffId",decision,reason) VALUES(v_id,v_actor,CASE WHEN v_action='APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,v_reason);
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('action',v_action,'requestId',v_id,'done',true);
END;
$staff$;
ALTER FUNCTION kodoro_staff.organization_workspace(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.organization_workspace(text,jsonb) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.organization_workspace(text,jsonb) TO kodoro_app;
COMMIT;
