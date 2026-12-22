BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.artist_staff_release_decisions (
 "submissionId" uuid PRIMARY KEY,
 "releaseId" uuid REFERENCES public.artist_release_plans(id) ON DELETE SET NULL ON UPDATE CASCADE,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "snapshotHash" char(64) NOT NULL CHECK("snapshotHash" ~ '^[a-f0-9]{64}$'),
 decision varchar(24) NOT NULL CHECK(decision IN ('APPROVED_METADATA','CHANGES_REQUIRED')),
 listened boolean NOT NULL,
 "rightsVerified" boolean NOT NULL,
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(decision<>'APPROVED_METADATA' OR (listened AND "rightsVerified"))
);
CREATE TABLE public.artist_staff_publication_audit (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "releaseId" uuid REFERENCES public.artist_release_plans(id) ON DELETE SET NULL ON UPDATE CASCADE,
 "submissionId" uuid,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 action varchar(16) NOT NULL CHECK(action IN ('PREPARE','WITHDRAW')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.artist_staff_release_decisions,public.artist_staff_publication_audit FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT,INSERT ON public.artist_staff_release_decisions TO kodoro_staff_owner;
GRANT INSERT ON public.artist_staff_publication_audit TO kodoro_staff_owner;
GRANT SELECT (kind) ON public.artist_release_plans TO kodoro_staff_owner;
GRANT SELECT ON public.artist_release_plan_tracks,public.artist_release_rights,public.artist_release_reviews TO kodoro_staff_owner;
GRANT UPDATE(status,note,"reviewedAt") ON public.artist_release_reviews TO kodoro_staff_owner;
GRANT SELECT ("assetVersion",sha256,format,"sizeBytes") ON public.artist_draft_audio_files TO kodoro_staff_owner;
GRANT SELECT ("draftId","assetVersion","fileSha256",verdict,"analyzedAt") ON public.artist_draft_audio_analyses TO kodoro_staff_owner;
GRANT SELECT ("reviewSnapshot"),INSERT("reviewSnapshot"),UPDATE("reviewSnapshot") ON public.artist_editorial_preparations TO kodoro_staff_owner;
CREATE OR REPLACE FUNCTION kodoro_auth.artist_release_review_snapshot(p_release uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $snapshot$
  SELECT jsonb_build_object('title',p.title,'kind',p.kind,'tracks',coalesce((
    SELECT jsonb_agg(jsonb_build_object(
       'id',d.id,'title',d.title,'audio',CASE WHEN f."draftId" IS NULL THEN NULL ELSE jsonb_build_object(
       'assetVersion',f."assetVersion",'sha256',f.sha256,'format',f.format,'sizeBytes',f."sizeBytes",
       'verdict',q.verdict,'analyzedAt',q."analyzedAt") END,'rights' ,CASE WHEN r."draftId" IS NULL THEN NULL ELSE
        jsonb_build_object('basis',r.basis,'streaming',r.streaming,'sale',r.sale,'reference',r.reference) END
    ) ORDER BY t.position)
    FROM public.artist_release_plan_tracks t
    JOIN public.artist_studio_drafts d ON d.id=t."draftId" AND d."userId"=p."userId"
    LEFT JOIN public.artist_release_rights r ON r."releaseId"=p.id AND r."draftId"=d.id AND r."userId"=p."userId"
    LEFT JOIN public.artist_draft_audio_files f ON f."draftId"=d.id
    LEFT JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
    WHERE t."releaseId"=p.id AND t."userId"=p."userId"
  ),'[]'::jsonb))
  FROM public.artist_release_plans p WHERE p.id=p_release
$snapshot$;
ALTER FUNCTION kodoro_auth.artist_release_review_snapshot(uuid) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_release_review_snapshot(uuid) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_release_review_snapshot(uuid) TO kodoro_dev;

CREATE OR REPLACE FUNCTION kodoro_staff.artist_release_snapshot(p_release uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $snapshot$
  SELECT jsonb_build_object('title',p.title,'kind',p.kind,'tracks',coalesce((
    SELECT jsonb_agg(jsonb_build_object(
       'id',d.id,'title',d.title,'audio',CASE WHEN f."draftId" IS NULL THEN NULL ELSE jsonb_build_object(
       'assetVersion',f."assetVersion",'sha256',f.sha256,'format',f.format,'sizeBytes',f."sizeBytes",
       'verdict',q.verdict,'analyzedAt',q."analyzedAt") END,'rights' ,CASE WHEN r."draftId" IS NULL THEN NULL ELSE
        jsonb_build_object('basis',r.basis,'streaming',r.streaming,'sale',r.sale,'reference',r.reference) END
    ) ORDER BY t.position)
    FROM public.artist_release_plan_tracks t
    JOIN public.artist_studio_drafts d ON d.id=t."draftId" AND d."userId"=p."userId"
    LEFT JOIN public.artist_release_rights r ON r."releaseId"=p.id AND r."draftId"=d.id AND r."userId"=p."userId"
    LEFT JOIN public.artist_draft_audio_files f ON f."draftId"=d.id
    LEFT JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
    WHERE t."releaseId"=p.id AND t."userId"=p."userId"
  ),'[]'::jsonb))
  FROM public.artist_release_plans p WHERE p.id=p_release
$snapshot$;
ALTER FUNCTION kodoro_staff.artist_release_snapshot(uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.artist_release_snapshot(uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner;

CREATE FUNCTION kodoro_staff.artist_release_review(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $staffreview$
DECLARE actor uuid; role_name text; act text; submission uuid; release_id uuid; owner_id uuid; v_row public.artist_release_reviews%ROWTYPE;
 doc jsonb; digest_value text; decision_name text; note_value text; reference_value text; rows jsonb; more boolean; page_offset int; search text; sponsor text; track_ready boolean; approved boolean;
BEGIN
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO role_name FROM public.staff_local_identities WHERE id=actor;
 IF role_name NOT IN ('EDITORIAL_MANAGER','SUPER_ADMIN') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>4096 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 act:=p_input->>'action';
 IF act='LIST' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR NOT p_input ?& ARRAY['action','query','offset']
   OR jsonb_typeof(p_input->'query')<>'string' OR length(p_input->>'query')>80 OR (p_input->>'query')~'[[:cntrl:]]'
   OR jsonb_typeof(p_input->'offset')<>'number' OR coalesce(p_input->>'offset','')!~'^([0-9]{1,4}|10000)$'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  page_offset:=(p_input->>'offset')::int;search:=lower(trim(p_input->>'query'));
  WITH page AS (
   SELECT r."submissionId",r."releaseId",r.status,r."submittedAt",a."stageName",p.title,p.kind,
     row_number() OVER(ORDER BY (r.status='PENDING') DESC,r."submittedAt" DESC,r."submissionId") AS rn
   FROM public.artist_release_reviews r JOIN public.artist_release_plans p ON p.id=r."releaseId"
   JOIN public.artist_access_applications a ON a."userId"=p."userId" AND a.status='APPROVED'
   JOIN public.users u ON u.id=p."userId" AND u.status='ACTIVE'
   WHERE r.status<>'WITHDRAWN' AND (search='' OR strpos(lower(p.title),search)>0 OR strpos(lower(a."stageName"),search)>0)
   ORDER BY (r.status='PENDING') DESC,r."submittedAt" DESC,r."submissionId" OFFSET page_offset LIMIT 51
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('submissionId',"submissionId",'releaseId',"releaseId",'artist',"stageName",'title',title,'kind',kind,'status',status) ORDER BY rn) FILTER(WHERE rn<=page_offset+50),'[]'::jsonb),count(*)>50 INTO rows,more FROM page;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('kind','LIST','offset',page_offset,'hasMore',more,'items',rows,'publicationEnabled',false);RETURN;
 END IF;
 IF act IS NULL OR act NOT IN ('DETAIL','DECIDE','PREPARE_OFFICIAL','WITHDRAW_OFFICIAL') OR coalesce(p_input->>'submissionId','')!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 submission:=(p_input->>'submissionId')::uuid;
 SELECT p.id,p."userId" INTO release_id,owner_id FROM public.artist_release_reviews r JOIN public.artist_release_plans p ON p.id=r."releaseId" WHERE r."submissionId"=submission;
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 PERFORM 1 FROM public.users u WHERE u.id=owner_id AND u.status='ACTIVE' FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=owner_id AND a.status='APPROVED') THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 SELECT * INTO v_row FROM public.artist_release_reviews r WHERE r."submissionId"=submission AND r."releaseId"=release_id;
 IF NOT FOUND OR v_row.status='WITHDRAWN' THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 doc:=kodoro_staff.artist_release_snapshot(release_id);
 digest_value:=encode(sha256(convert_to(doc::text,'UTF8')),'hex');
 track_ready:=jsonb_array_length(doc->'tracks')>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'tracks') t WHERE t->'rights' IS NULL OR jsonb_typeof(t->'rights')<>'object' OR coalesce(t->'audio'->>'verdict','')<>'TECHNICAL_PASSED')
 AND coalesce((SELECT bool_and((t->'rights'->>'streaming')::boolean) OR bool_and((t->'rights'->>'sale')::boolean) FROM jsonb_array_elements(doc->'tracks') t),false);
 approved:=v_row.status='APPROVED_METADATA' AND doc=v_row.snapshot AND track_ready AND EXISTS(SELECT 1 FROM public.artist_staff_release_decisions d WHERE d."submissionId"=submission AND d.decision='APPROVED_METADATA' AND d."snapshotHash"=digest_value);
 IF act='DETAIL' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>2 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 ELSE
  IF doc IS DISTINCT FROM v_row.snapshot AND act<>'WITHDRAW_OFFICIAL' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  IF act='DECIDE' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>7 OR NOT p_input ?& ARRAY['action','submissionId','revision','decision','note','listened','rightsVerified']
    OR coalesce(p_input->>'revision','')!~'^[0-9a-f]{64}$' OR jsonb_typeof(p_input->'listened')<>'boolean' OR jsonb_typeof(p_input->'rightsVerified')<>'boolean'
    OR jsonb_typeof(p_input->'note') NOT IN ('string','null') OR coalesce(p_input->>'decision','') NOT IN ('APPROVED_METADATA','CHANGES_REQUIRED')
   THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF p_input->>'revision'<>digest_value OR v_row.status<>'PENDING' OR EXISTS(SELECT 1 FROM public.artist_staff_release_decisions WHERE "submissionId"=submission) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   decision_name:=p_input->>'decision';note_value:=nullif(btrim(coalesce(p_input->>'note','')),'');
   IF length(coalesce(note_value,''))>500 OR coalesce(note_value,'')~'[[:cntrl:]]' OR (decision_name='CHANGES_REQUIRED' AND length(coalesce(note_value,''))<3)
    OR (decision_name='APPROVED_METADATA' AND (p_input->'listened'<>'true'::jsonb OR p_input->'rightsVerified'<>'true'::jsonb OR NOT track_ready))
   THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   INSERT INTO public.artist_staff_release_decisions("submissionId","releaseId","staffId","snapshotHash",decision,listened,"rightsVerified")
    VALUES(submission,release_id,actor,digest_value,decision_name,(p_input->>'listened')::boolean,(p_input->>'rightsVerified')::boolean);
   UPDATE public.artist_release_reviews SET status=decision_name,note=note_value,"reviewedAt"=clock_timestamp() WHERE "submissionId"=submission;
  ELSIF act='PREPARE_OFFICIAL' THEN
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>4 OR NOT p_input ?& ARRAY['action','submissionId','revision','reference']
      OR p_input->>'revision' IS DISTINCT FROM digest_value OR NOT approved
      OR jsonb_typeof(p_input->'reference') IS DISTINCT FROM 'string' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   reference_value:=btrim(p_input->>'reference');
   IF length(reference_value) NOT BETWEEN 3 AND 160 OR reference_value~'[[:cntrl:]]' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   IF EXISTS(SELECT 1 FROM public.artist_editorial_preparations e WHERE e."releaseId"=release_id AND e.kind='OFFICIAL_PUBLICATION' AND e.status='PREPARED' AND e."reviewSnapshot"=doc)
   THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   INSERT INTO public.artist_editorial_preparations AS e("releaseId",kind,status,"authorizationRef","reviewSnapshot") VALUES(release_id,'OFFICIAL_PUBLICATION','PREPARED',reference_value,doc)
   ON CONFLICT("releaseId",kind) DO UPDATE SET status='PREPARED',"authorizationRef"=EXCLUDED."authorizationRef","reviewSnapshot"=EXCLUDED."reviewSnapshot","preparedAt"=clock_timestamp(),"withdrawnAt"=NULL;
   INSERT INTO public.artist_staff_publication_audit("releaseId","submissionId","staffId",action) VALUES(release_id,submission,actor,'PREPARE');
  ELSE
   IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>2 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.artist_editorial_preparations SET status='WITHDRAWN',"withdrawnAt"=clock_timestamp() WHERE "releaseId"=release_id AND kind='OFFICIAL_PUBLICATION' AND status='PREPARED';
   IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   INSERT INTO public.artist_staff_publication_audit("releaseId","submissionId","staffId",action) VALUES(release_id,submission,actor,'WITHDRAW');
  END IF;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('action',act,'submissionId',submission,'done',true,'publicationEnabled',false);RETURN;
 END IF;
 SELECT CASE WHEN e.status='PREPARED' THEN CASE WHEN approved AND e."reviewSnapshot"=doc THEN 'PREPARED' ELSE 'RECHECK_REQUIRED' END ELSE 'NONE' END INTO sponsor
 FROM public.artist_editorial_preparations e WHERE e."releaseId"=release_id AND e.kind='OFFICIAL_PUBLICATION';
 -- Only the status/format/size of audio is returned. Hashes stay in SQL.
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',i->'id','title',i->'title','rights',i->'rights',
  'audioStatus',CASE WHEN i->'audio'='null'::jsonb THEN 'MISSING' ELSE coalesce(i->'audio'->>'verdict','PENDING') END,
  'previewAvailable',coalesce(i->'audio'->>'verdict'='TECHNICAL_PASSED' AND doc=v_row.snapshot,false))),'[]'::jsonb)
 INTO rows FROM jsonb_array_elements(doc->'tracks') i;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('kind','DETAIL','submissionId',submission,'releaseId',release_id,'revision',digest_value,
   'title',doc->'title','releaseKind',doc->'kind','status',CASE WHEN doc=v_row.snapshot THEN v_row.status ELSE 'STALE' END,
   'tracks',rows,'ready',coalesce(track_ready,false) AND doc=v_row.snapshot,'staffApproved',coalesce(approved,false),
   'official',coalesce(sponsor,'NONE'),'note',v_row.note,'publicationEnabled',false);
END;
$staffreview$;
ALTER FUNCTION kodoro_staff.artist_release_review(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.artist_release_review(text,jsonb) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.artist_release_review(text,jsonb) TO kodoro_app;
CREATE OR REPLACE FUNCTION kodoro_auth.artist_release_review(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $artist$
DECLARE
  v_user uuid; v_release uuid; v_draft uuid; v_action text; v_doc jsonb;
  v_basis text; v_reference text; v_streaming boolean; v_sale boolean; v_current text; v_saved public.artist_release_reviews%ROWTYPE;
  uuid_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>8192 OR
    jsonb_typeof(p_input->'releaseId') IS DISTINCT FROM 'string' OR (p_input->>'releaseId') !~* uuid_pattern
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_release:=(p_input->>'releaseId')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.artist_release_plans p WHERE p.id=v_release AND p."userId"=v_user)
  THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  v_action:=p_input->>'action';

  IF v_action='DECLARE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','releaseId','draftId','basis','reference','streaming','sale'))
      OR jsonb_typeof(p_input->'draftId') IS DISTINCT FROM 'string' OR (p_input->>'draftId') !~* uuid_pattern
      OR jsonb_typeof(p_input->'streaming') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_input->'sale') IS DISTINCT FROM 'boolean'
      OR jsonb_typeof(p_input->'reference') IS DISTINCT FROM 'string'
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_draft:=(p_input->>'draftId')::uuid;
    IF NOT EXISTS(SELECT 1 FROM public.artist_release_plan_tracks t WHERE t."releaseId"=v_release AND t."userId"=v_user AND t."draftId"=v_draft)
    THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
    v_basis:=p_input->>'basis'; v_reference:=btrim(p_input->>'reference',E' \t\r\n');
    v_streaming:=(p_input->>'streaming')::boolean; v_sale:=(p_input->>'sale')::boolean;
    IF v_basis IS NULL OR v_basis NOT IN ('ORIGINAL','LICENSE') OR char_length(v_reference)>300
       OR v_reference ~ '[[:cntrl:]]' OR (v_basis='LICENSE' AND char_length(v_reference)<3) OR NOT(v_streaming OR v_sale)
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    INSERT INTO public.artist_release_rights AS r("releaseId","draftId","userId",basis,streaming,sale,reference)
      VALUES(v_release,v_draft,v_user,v_basis,v_streaming,v_sale,v_reference)
    ON CONFLICT("releaseId","draftId") DO UPDATE SET basis=EXCLUDED.basis,streaming=EXCLUDED.streaming,
      sale=EXCLUDED.sale,reference=EXCLUDED.reference,"declaredAt"=clock_timestamp()
    WHERE (r.basis,r.streaming,r.sale,r.reference) IS DISTINCT FROM (EXCLUDED.basis,EXCLUDED.streaming,EXCLUDED.sale,EXCLUDED.reference);
  ELSIF v_action IN ('READ','SUBMIT','WITHDRAW') THEN
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) AS x(key) WHERE x.key NOT IN ('action','releaseId'))
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  v_doc:=kodoro_auth.artist_release_review_snapshot(v_release);
  IF v_action='SUBMIT' THEN
    IF jsonb_array_length(v_doc->'tracks')=0
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(v_doc->'tracks') AS t(value) WHERE jsonb_typeof(t.value->'rights') IS DISTINCT FROM 'object')
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(v_doc->'tracks') AS t(value) WHERE coalesce(t.value->'audio'->>'verdict','')<>'TECHNICAL_PASSED')
      OR NOT coalesce((SELECT bool_and((t.value->'rights'->>'streaming')::boolean) OR bool_and((t.value->'rights'->>'sale')::boolean)
         FROM jsonb_array_elements(v_doc->'tracks') AS t(value)),false)
    THEN RETURN QUERY SELECT 'INCOMPLETE'::text,NULL::jsonb; RETURN; END IF;
    IF EXISTS (
      SELECT 1 FROM public.artist_release_reviews r WHERE r."releaseId"=v_release
        AND r.status='CHANGES_REQUIRED' AND r.snapshot=v_doc
    ) THEN RETURN QUERY SELECT 'NEED_CHANGES'::text,NULL::jsonb; RETURN; END IF;
    INSERT INTO public.artist_release_reviews AS r("releaseId",snapshot,status) VALUES(v_release,v_doc,'PENDING')
    ON CONFLICT("releaseId") DO UPDATE SET "submissionId"=pg_catalog.gen_random_uuid(),snapshot=EXCLUDED.snapshot,status='PENDING',
      note=NULL,"submittedAt"=clock_timestamp(),"reviewedAt"=NULL
    WHERE r.snapshot<>EXCLUDED.snapshot OR r.status='WITHDRAWN';
  ELSIF v_action='WITHDRAW' THEN
    UPDATE public.artist_release_reviews SET status='WITHDRAWN',note=NULL,"reviewedAt"=NULL
    WHERE "releaseId"=v_release AND status<>'WITHDRAWN';
  END IF;

  SELECT r.* INTO v_saved FROM public.artist_release_reviews r WHERE r."releaseId"=v_release;
  v_current:=CASE WHEN v_saved."releaseId" IS NULL THEN 'DRAFT'
        WHEN v_saved.status='WITHDRAWN' THEN 'WITHDRAWN'
        WHEN v_saved.snapshot IS DISTINCT FROM v_doc THEN 'STALE'
        ELSE v_saved.status END;
  RETURN QUERY SELECT 'OK'::text,v_doc || jsonb_build_object('releaseId',v_release,'status',v_current,
     'note',CASE WHEN v_current IN ('APPROVED_METADATA','CHANGES_REQUIRED') THEN v_saved.note ELSE NULL END);
END
$artist$;
ALTER FUNCTION kodoro_auth.artist_release_review(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_release_review(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_release_review(text,jsonb) TO kodoro_app;

CREATE FUNCTION kodoro_staff.artist_preview_asset(p_hash text,p_submission uuid,p_draft uuid)
RETURNS TABLE(state text,version uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $gate$
DECLARE actor uuid; role_name text; doc jsonb; stored jsonb; rid uuid; track jsonb;
BEGIN
 actor:=kodoro_staff.read_session(p_hash);
 IF actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::uuid; RETURN; END IF;
 SELECT role INTO role_name FROM public.staff_local_identities WHERE id=actor;
 IF role_name NOT IN ('SUPER_ADMIN','EDITORIAL_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::uuid; RETURN; END IF;
 SELECT r."releaseId",r.snapshot INTO rid,stored FROM public.artist_release_reviews r JOIN public.artist_release_plans p ON p.id=r."releaseId"
 JOIN public.artist_access_applications a ON a."userId"=p."userId" AND a.status='APPROVED' JOIN public.users u ON u.id=p."userId" AND u.status='ACTIVE'
 WHERE r."submissionId"=p_submission AND r.status IN ('PENDING','APPROVED_METADATA','CHANGES_REQUIRED');
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::uuid; RETURN; END IF;
 doc:=kodoro_staff.artist_release_snapshot(rid);
 IF doc IS DISTINCT FROM stored THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::uuid; RETURN; END IF;
 SELECT x INTO track FROM jsonb_array_elements(doc->'tracks') x WHERE x->>'id'=p_draft::text AND x->'audio'->>'verdict'='TECHNICAL_PASSED';
 IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::uuid; RETURN; END IF;
 RETURN QUERY SELECT 'OK'::text,(track->'audio'->>'assetVersion')::uuid;
END;
$gate$;
ALTER FUNCTION kodoro_staff.artist_preview_asset(text,uuid,uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.artist_preview_asset(text,uuid,uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.artist_preview_asset(text,uuid,uuid) TO kodoro_official_preview_owner;
GRANT SELECT ON public.artist_draft_audio_files TO kodoro_official_preview_owner;
GRANT SELECT ("draftId","assetVersion","fileSha256",verdict) ON public.artist_draft_audio_analyses TO kodoro_official_preview_owner;
GRANT CREATE ON SCHEMA kodoro_staff TO kodoro_official_preview_owner;
CREATE FUNCTION kodoro_staff.read_staff_artist_preview(
  p_session_hash text,p_submission uuid,p_draft uuid,p_mode text,p_from integer DEFAULT NULL,p_to integer DEFAULT NULL
)
RETURNS TABLE(state text,format text,total integer,start_at integer,end_at integer,content bytea)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $preview$
DECLARE v_access text; v_version uuid; v_audio public.artist_draft_audio_files%ROWTYPE; lo integer; hi integer;
BEGIN
  SELECT g.state,g.version INTO v_access,v_version FROM kodoro_staff.artist_preview_asset(p_session_hash,p_submission,p_draft) g;
  IF v_access<>'OK' THEN RETURN QUERY SELECT v_access::text,NULL::text,NULL::integer,NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;
  IF p_draft IS NULL OR p_mode IS NULL OR p_mode NOT IN ('FULL','HEAD','SLICE','SUFFIX')
     OR (p_mode IN ('FULL','HEAD') AND (p_from IS NOT NULL OR p_to IS NOT NULL))
     OR (p_mode IN ('SLICE','SUFFIX') AND (p_from IS NULL OR p_from<0))
     OR (p_mode='SUFFIX' AND (p_from=0 OR p_to IS NOT NULL))
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::text,NULL::integer,NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;

  SELECT f.* INTO v_audio
  FROM public.artist_draft_audio_files f JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED'
  WHERE f."draftId"=p_draft AND f."assetVersion"=v_version;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::integer,NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;

  lo:=0;hi:=v_audio."sizeBytes"-1;
  IF p_mode='SLICE' THEN lo:=p_from;hi:=LEAST(COALESCE(p_to,hi),hi);
  ELSIF p_mode='SUFFIX' THEN lo:=GREATEST(0,v_audio."sizeBytes"-p_from); END IF;
  IF lo>hi THEN RETURN QUERY SELECT 'RANGE_INVALID'::text,NULL::text,v_audio."sizeBytes",NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;

  RETURN QUERY SELECT 'OK'::text,v_audio.format::text,v_audio."sizeBytes",lo,hi,
    CASE WHEN p_mode='HEAD' THEN NULL::bytea ELSE substring(v_audio.content,lo+1,hi-lo+1) END;
END
$preview$;
ALTER FUNCTION kodoro_staff.read_staff_artist_preview(text,uuid,uuid,text,integer,integer) OWNER TO kodoro_official_preview_owner;
REVOKE ALL ON FUNCTION kodoro_staff.read_staff_artist_preview(text,uuid,uuid,text,integer,integer) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.read_staff_artist_preview(text,uuid,uuid,text,integer,integer) TO kodoro_app;
REVOKE CREATE ON SCHEMA kodoro_staff FROM kodoro_official_preview_owner;
COMMIT;
