BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.official_catalog_tracks ADD COLUMN "discardedAt" timestamptz(3),
 ADD CONSTRAINT official_catalog_discarded_check CHECK("discardedAt" IS NULL OR (status='DRAFT' AND NOT featured AND "submissionVersion" IS NULL));
GRANT UPDATE ("discardedAt") ON public.official_catalog_tracks TO kodoro_staff_owner;
ALTER TABLE public.official_catalog_audit DROP CONSTRAINT official_catalog_audit_action_check;
ALTER TABLE public.official_catalog_audit ADD CONSTRAINT official_catalog_audit_action_check CHECK(action IN ('CREATE','FEATURE','ATTACH','REMOVE_AUDIO','SUBMIT','REOPEN','DISCARD'));
CREATE OR REPLACE FUNCTION kodoro_staff.official_catalog(p_hash text,p_input jsonb,p_content bytea DEFAULT NULL)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $official$
DECLARE v_staff uuid; v_role text; v_action text; v_id uuid; v_track public.official_catalog_tracks%ROWTYPE;
 v_result jsonb; v_review record; v_size int; v_format text; v_count int; v_total bigint;
BEGIN
 v_staff:=kodoro_staff.read_session(p_hash);
 IF v_staff IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO v_role FROM public.staff_local_identities WHERE id=v_staff;
 IF v_role NOT IN ('SUPER_ADMIN','EDITORIAL_MANAGER','AUDIO_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_action:=p_input->>'action';
 IF v_action IS NULL OR v_action NOT IN ('LIST','CREATE','FEATURE','ATTACH','UPLOAD_CHECK','REMOVE_AUDIO','SUBMIT','REOPEN','REVIEW','DISCARD')
   OR ((v_action='ATTACH')<>(p_content IS NOT NULL)) THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF v_action='DISCARD' AND (v_role<>'SUPER_ADMIN' OR current_database()<>'kodoro_music_dev') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('CREATE','FEATURE','SUBMIT','REOPEN','REVIEW') AND v_role NOT IN ('SUPER_ADMIN','EDITORIAL_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('ATTACH','UPLOAD_CHECK','REMOVE_AUDIO') AND v_role NOT IN ('SUPER_ADMIN','AUDIO_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF v_action='LIST' THEN
  IF p_input<>jsonb_build_object('action','LIST') THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 ELSIF v_action='CREATE' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>6 OR NOT p_input ?& ARRAY['action','title','artistCredit','rightsHolder','authorizationRef','rightsAttested']
   OR jsonb_typeof(p_input->'title')<>'string' OR jsonb_typeof(p_input->'artistCredit')<>'string' OR jsonb_typeof(p_input->'rightsHolder')<>'string' OR jsonb_typeof(p_input->'authorizationRef')<>'string'
   OR p_input->'rightsAttested'<>'true'::jsonb
   OR length(p_input->>'title') NOT BETWEEN 2 AND 160 OR length(p_input->>'artistCredit') NOT BETWEEN 2 AND 120
   OR length(p_input->>'rightsHolder') NOT BETWEEN 2 AND 160 OR length(p_input->>'authorizationRef') NOT BETWEEN 3 AND 160
   OR (p_input->>'title')<>trim(p_input->>'title') OR (p_input->>'artistCredit')<>trim(p_input->>'artistCredit')
   OR (p_input->>'rightsHolder')<>trim(p_input->>'rightsHolder') OR (p_input->>'authorizationRef')<>trim(p_input->>'authorizationRef')
   OR concat(p_input->>'title',p_input->>'artistCredit',p_input->>'rightsHolder',p_input->>'authorizationRef') ~ '[[:cntrl:]]'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(8548321);
  IF (SELECT count(*) FROM public.official_catalog_tracks WHERE "discardedAt" IS NULL)>=100 THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.official_catalog_tracks(title,"artistCredit","rightsHolder","authorizationRef","createdByStaffId")
  VALUES(p_input->>'title',p_input->>'artistCredit',p_input->>'rightsHolder',p_input->>'authorizationRef',v_staff) RETURNING id INTO v_id;
 ELSE
  IF coalesce(p_input->>'trackId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
     OR NOT p_input ?& ARRAY['action','trackId']
     OR (v_action='FEATURE' AND ((SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR NOT p_input ? 'featured' OR jsonb_typeof(p_input->'featured')<>'boolean'))
     OR (v_action='REVIEW' AND ((SELECT count(*) FROM jsonb_object_keys(p_input))<>7
       OR NOT p_input ?& ARRAY['submissionVersion','decision','reason','listened','rightsVerified']
       OR coalesce(p_input->>'submissionVersion','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       OR jsonb_typeof(p_input->'listened')<>'boolean' OR jsonb_typeof(p_input->'rightsVerified')<>'boolean'
       OR coalesce(p_input->>'decision','') NOT IN ('APPROVED','REJECTED')
       OR (p_input->>'decision'='APPROVED' AND (p_input->>'reason' IS DISTINCT FROM 'RIGHTS_AND_SOUND_VERIFIED' OR p_input->'listened'<>'true'::jsonb OR p_input->'rightsVerified'<>'true'::jsonb))
       OR (p_input->>'decision'='REJECTED' AND coalesce(p_input->>'reason','') NOT IN ('SOUND_ISSUE','RIGHTS_UNCONFIRMED','METADATA_ISSUE'))))
     OR (v_action='DISCARD' AND ((SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR p_input->>'confirm' IS DISTINCT FROM 'SUPPRIMER-BROUILLON'))
     OR (v_action NOT IN ('FEATURE','REVIEW','DISCARD') AND (SELECT count(*) FROM jsonb_object_keys(p_input))<>2)
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_id:=(p_input->>'trackId')::uuid;
  IF v_action='DISCARD' THEN PERFORM pg_catalog.pg_advisory_xact_lock(975412); END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(8548321);
  SELECT * INTO v_track FROM public.official_catalog_tracks WHERE id=v_id AND "discardedAt" IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  IF v_action='DISCARD' THEN
   IF v_track.status<>'DRAFT' OR EXISTS(SELECT 1 FROM public.local_catalog_publications WHERE "sourceKind"='OFFICIAL_TRACK' AND "sourceId"=v_id)
     OR EXISTS(SELECT 1 FROM public.official_catalog_reviews WHERE "trackId"=v_id AND decision='APPROVED')
   THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   DELETE FROM public.official_catalog_audio WHERE "trackId"=v_id;
   UPDATE public.official_catalog_tracks SET "discardedAt"=clock_timestamp(),featured=false,"updatedAt"=clock_timestamp() WHERE id=v_id;
  ELSIF v_action='FEATURE' THEN UPDATE public.official_catalog_tracks SET featured=(p_input->>'featured')::boolean,"updatedAt"=clock_timestamp() WHERE id=v_id;
  ELSIF v_action='REOPEN' THEN
   IF v_track.status<>'SUBMITTED' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.official_catalog_tracks SET status='DRAFT',"submissionVersion"=NULL,"updatedAt"=clock_timestamp() WHERE id=v_id;
  ELSIF v_action='REVIEW' THEN
   IF v_track.status<>'SUBMITTED' OR v_track."submissionVersion" IS DISTINCT FROM (p_input->>'submissionVersion')::uuid
      OR EXISTS(SELECT 1 FROM public.official_catalog_reviews WHERE "trackId"=v_id AND "submissionVersion"=v_track."submissionVersion")
   THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   SELECT f."assetVersion",f.sha256,q."analyzedAt" INTO v_review FROM public.official_catalog_audio f
    JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED'
    WHERE f."trackId"=v_id;
   IF NOT FOUND THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   INSERT INTO public.official_catalog_reviews("trackId","submissionVersion","assetVersion","fileSha256","analysisAt","reviewerStaffId",decision,reason,listened,"rightsVerified")
    VALUES(v_id,v_track."submissionVersion",v_review."assetVersion",v_review.sha256,v_review."analyzedAt",v_staff,p_input->>'decision',p_input->>'reason',(p_input->>'listened')::boolean,(p_input->>'rightsVerified')::boolean);
  ELSIF v_track.status<>'DRAFT' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN;
  ELSIF v_action='SUBMIT' THEN
   IF NOT EXISTS(SELECT 1 FROM public.official_catalog_audio f
    JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED'
    WHERE f."trackId"=v_id) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.official_catalog_tracks SET status='SUBMITTED',"submissionVersion"=pg_catalog.gen_random_uuid(),"updatedAt"=clock_timestamp() WHERE id=v_id;
  ELSIF v_action IN ('ATTACH','UPLOAD_CHECK') THEN
   IF EXISTS(SELECT 1 FROM public.official_catalog_audio WHERE "trackId"=v_id) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   SELECT count("trackId"),COALESCE(sum("sizeBytes"),0) INTO v_count,v_total FROM public.official_catalog_audio;
   IF v_count>=20 OR v_total>=251658240 THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;
   IF v_action='UPLOAD_CHECK' THEN RETURN QUERY SELECT 'OK'::text,jsonb_build_object('uploadAllowed',true,'trackId',v_id); RETURN; END IF;
   v_size:=octet_length(p_content);
   IF v_size>25165824 THEN RETURN QUERY SELECT 'TOO_LARGE'::text,NULL::jsonb; RETURN; END IF;
   IF v_total+v_size>251658240 THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;
   v_format:=kodoro_staff.detect_official_audio_header(p_content);
   IF v_format IS NULL THEN RETURN QUERY SELECT 'UNSUPPORTED'::text,NULL::jsonb; RETURN; END IF;
   INSERT INTO public.official_catalog_audio("trackId","uploadedByStaffId",format,"sizeBytes",sha256,content)
   VALUES(v_id,v_staff,v_format,v_size,encode(sha256(p_content),'hex'),p_content);
  ELSIF v_action='REMOVE_AUDIO' THEN
   DELETE FROM public.official_catalog_audio WHERE "trackId"=v_id;
   IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  END IF;
 END IF;
 IF v_action NOT IN ('LIST','REVIEW') THEN INSERT INTO public.official_catalog_audit("trackId","staffId",action) VALUES(v_id,v_staff,v_action); END IF;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'artistCredit',t."artistCredit",'rightsHolder',t."rightsHolder",'authorizationRef',t."authorizationRef",
  'status',t.status,'featured',t.featured,'submissionVersion',t."submissionVersion",'review',CASE WHEN rv."trackId" IS NULL THEN NULL ELSE jsonb_build_object('decision',rv.decision,'reason',rv.reason,'listened',rv.listened,'rightsVerified',rv."rightsVerified",'reviewedAt',rv."reviewedAt") END,'audio',CASE WHEN f."trackId" IS NULL THEN NULL ELSE jsonb_build_object('format',f.format,'sizeBytes',f."sizeBytes",'quality',
   CASE WHEN q."trackId" IS NULL THEN NULL ELSE jsonb_build_object('verdict',q.verdict,'analyzedAt',q."analyzedAt",'issues',q.report->'issues','technical',q.report->'technical','acoustic',q.report->'acoustic') END) END) ORDER BY t."createdAt" DESC,t.id),'[]'::jsonb)
 INTO v_result FROM public.official_catalog_tracks t LEFT JOIN public.official_catalog_audio f ON f."trackId"=t.id
 LEFT JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
 LEFT JOIN public.official_catalog_reviews rv ON rv."trackId"=t.id AND rv."submissionVersion"=t."submissionVersion" AND rv."assetVersion"=f."assetVersion" AND rv."fileSha256"=f.sha256 AND rv."analysisAt"=q."analyzedAt"
 WHERE t."discardedAt" IS NULL;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('publisher','KÖDÖRÖ MUSIC OFFICIEL','publicationEnabled',false,'tracks',v_result);
END;
$official$;
ALTER FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) TO kodoro_app;
COMMIT;
