BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.official_catalog_audio ADD COLUMN "assetVersion" uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
 ADD CONSTRAINT official_audio_track_version_key UNIQUE ("trackId","assetVersion");
-- Existing private submissions must be rechecked under the quality policy.
UPDATE public.official_catalog_tracks SET status='DRAFT',"updatedAt"=clock_timestamp() WHERE status='SUBMITTED';
CREATE TABLE public.official_audio_quality (
 "trackId" uuid PRIMARY KEY,
 "assetVersion" uuid NOT NULL,
 "fileSha256" char(64) NOT NULL CHECK("fileSha256" ~ '^[0-9a-f]{64}$'),
 "policyVersion" varchar(40) NOT NULL CHECK("policyVersion"='official-sound-v1'),
 verdict varchar(24) NOT NULL CHECK(verdict IN ('TECHNICAL_PASSED','TECHNICAL_FAILED','CORRECTION_REQUIRED','MANUAL_REVIEW')),
 report jsonb NOT NULL CHECK(jsonb_typeof(report)='object' AND pg_column_size(report)<=16384 AND jsonb_typeof(report->'issues')='array' AND jsonb_typeof(report->'technical')='object' AND jsonb_typeof(report->'acoustic')='object'),
 "analyzedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT official_audio_quality_track_version_key UNIQUE ("trackId","assetVersion"),
 CONSTRAINT official_audio_quality_version_fk FOREIGN KEY ("trackId","assetVersion") REFERENCES public.official_catalog_audio("trackId","assetVersion") ON DELETE CASCADE ON UPDATE CASCADE
);
REVOKE ALL ON public.official_audio_quality FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT ON public.official_audio_quality TO kodoro_staff_owner;
GRANT SELECT ("assetVersion",sha256) ON public.official_catalog_audio TO kodoro_staff_owner;

CREATE FUNCTION kodoro_staff.save_official_quality_local(p_track uuid,p_version uuid,p_sha text,p_verdict text,p_report jsonb)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $quality$
DECLARE v_expected text; v_format text;
BEGIN
 IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'UNAUTHORIZED'; END IF;
 IF p_track IS NULL OR p_version IS NULL OR p_sha IS NULL OR p_sha !~ '^[0-9a-f]{64}$' OR p_verdict IS NULL
   OR p_verdict NOT IN ('TECHNICAL_PASSED','TECHNICAL_FAILED','CORRECTION_REQUIRED','MANUAL_REVIEW')
   OR p_report IS NULL OR jsonb_typeof(p_report)<>'object' OR pg_column_size(p_report)>16384
   OR jsonb_typeof(p_report->'issues') IS DISTINCT FROM 'array'
   OR jsonb_typeof(p_report->'technical') IS DISTINCT FROM 'object'
   OR jsonb_typeof(p_report->'acoustic') IS DISTINCT FROM 'object'
 THEN RETURN 'INVALID'; END IF;
 IF jsonb_array_length(p_report->'issues')>24 OR EXISTS(
   SELECT 1 FROM jsonb_array_elements(p_report->'issues') i WHERE jsonb_typeof(i)<>'object' OR coalesce(i->>'code','') !~ '^[A-Z][A-Z0-9_]{0,63}$'
   OR coalesce(i->>'severity','') NOT IN ('INFO','WARNING','CORRECTION','BLOCKING'))
 THEN RETURN 'INVALID'; END IF;
 SELECT CASE WHEN bool_or(i->>'severity'='BLOCKING') THEN 'TECHNICAL_FAILED'
             WHEN bool_or(i->>'severity'='CORRECTION') THEN 'CORRECTION_REQUIRED'
             WHEN bool_or(i->>'severity'='WARNING') THEN 'MANUAL_REVIEW' ELSE 'TECHNICAL_PASSED' END
 INTO v_expected FROM jsonb_array_elements(p_report->'issues') i;
 IF p_verdict<>v_expected THEN RETURN 'INVALID'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(8548321);
 SELECT f.format INTO v_format FROM public.official_catalog_audio f JOIN public.official_catalog_tracks t ON t.id=f."trackId"
 WHERE t.status='DRAFT' AND f."trackId"=p_track AND f."assetVersion"=p_version AND f.sha256=p_sha FOR UPDATE OF f;
 IF NOT FOUND THEN RETURN 'STALE'; END IF;
 IF p_verdict='TECHNICAL_PASSED' THEN
  IF jsonb_typeof(p_report#>'{technical,sampleRate}') IS DISTINCT FROM 'number'
     OR jsonb_typeof(p_report#>'{technical,channels}') IS DISTINCT FROM 'number'
     OR jsonb_typeof(p_report#>'{technical,durationSeconds}') IS DISTINCT FROM 'number'
     OR jsonb_typeof(p_report#>'{acoustic,integratedLufs}') IS DISTINCT FROM 'number'
     OR jsonb_typeof(p_report#>'{acoustic,truePeakDbtp}') IS DISTINCT FROM 'number'
     OR jsonb_typeof(p_report#>'{acoustic,longSilenceSeconds}') IS DISTINCT FROM 'number'
  THEN RETURN 'INVALID'; END IF;
  IF (p_report#>>'{technical,sampleRate}')::numeric NOT BETWEEN 44100 AND 768000
     OR (p_report#>>'{technical,channels}')::numeric<>2
     OR (p_report#>>'{technical,durationSeconds}')::numeric NOT BETWEEN 0.001 AND 3600
     OR (p_report#>>'{acoustic,integratedLufs}')::numeric NOT BETWEEN -24 AND -8
     OR (p_report#>>'{acoustic,truePeakDbtp}')::numeric NOT BETWEEN -200 AND -1
     OR (p_report#>>'{acoustic,longSilenceSeconds}')::numeric<>0
  THEN RETURN 'INVALID'; END IF;
  IF v_format='MP3' THEN
   IF jsonb_typeof(p_report#>'{technical,bitrate}') IS DISTINCT FROM 'number' THEN RETURN 'INVALID'; END IF;
   IF (p_report#>>'{technical,bitrate}')::numeric<320000 THEN RETURN 'INVALID'; END IF;
  ELSE
   IF jsonb_typeof(p_report#>'{technical,bitDepth}') IS DISTINCT FROM 'number' THEN RETURN 'INVALID'; END IF;
   IF (p_report#>>'{technical,bitDepth}')::numeric<16 THEN RETURN 'INVALID'; END IF;
  END IF;
 END IF;
 INSERT INTO public.official_audio_quality AS prior("trackId","assetVersion","fileSha256","policyVersion",verdict,report)
 VALUES(p_track,p_version,p_sha,'official-sound-v1',p_verdict,p_report)
 ON CONFLICT ("trackId") DO UPDATE SET verdict=EXCLUDED.verdict,report=EXCLUDED.report,"analyzedAt"=clock_timestamp()
 WHERE prior."assetVersion"=EXCLUDED."assetVersion" AND prior."fileSha256"=EXCLUDED."fileSha256";
 IF NOT FOUND THEN RETURN 'STALE'; END IF;
 RETURN 'OK';
END;
$quality$;
REVOKE ALL ON FUNCTION kodoro_staff.save_official_quality_local(uuid,uuid,text,text,jsonb) FROM PUBLIC,kodoro_app,kodoro_registration_owner,kodoro_staff_owner;
GRANT EXECUTE ON FUNCTION kodoro_staff.save_official_quality_local(uuid,uuid,text,text,jsonb) TO kodoro_dev;
CREATE OR REPLACE FUNCTION kodoro_staff.official_catalog(p_hash text,p_input jsonb,p_content bytea DEFAULT NULL)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $official$
DECLARE v_staff uuid; v_role text; v_action text; v_id uuid; v_track public.official_catalog_tracks%ROWTYPE;
 v_result jsonb; v_size int; v_format text; v_count int; v_total bigint;
BEGIN
 v_staff:=kodoro_staff.read_session(p_hash);
 IF v_staff IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO v_role FROM public.staff_local_identities WHERE id=v_staff;
 IF v_role NOT IN ('SUPER_ADMIN','EDITORIAL_MANAGER','AUDIO_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_action:=p_input->>'action';
 IF v_action IS NULL OR v_action NOT IN ('LIST','CREATE','FEATURE','ATTACH','UPLOAD_CHECK','REMOVE_AUDIO','SUBMIT','REOPEN')
   OR ((v_action='ATTACH')<>(p_content IS NOT NULL)) THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('CREATE','FEATURE','SUBMIT','REOPEN') AND v_role NOT IN ('SUPER_ADMIN','EDITORIAL_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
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
  IF (SELECT count(*) FROM public.official_catalog_tracks)>=100 THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.official_catalog_tracks(title,"artistCredit","rightsHolder","authorizationRef","createdByStaffId")
  VALUES(p_input->>'title',p_input->>'artistCredit',p_input->>'rightsHolder',p_input->>'authorizationRef',v_staff) RETURNING id INTO v_id;
 ELSE
  IF coalesce(p_input->>'trackId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
     OR NOT p_input ?& ARRAY['action','trackId']
     OR (v_action='FEATURE' AND ((SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR NOT p_input ? 'featured' OR jsonb_typeof(p_input->'featured')<>'boolean'))
     OR (v_action<>'FEATURE' AND (SELECT count(*) FROM jsonb_object_keys(p_input))<>2)
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_id:=(p_input->>'trackId')::uuid;
  PERFORM pg_catalog.pg_advisory_xact_lock(8548321);
  SELECT * INTO v_track FROM public.official_catalog_tracks WHERE id=v_id FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
  IF v_action='FEATURE' THEN UPDATE public.official_catalog_tracks SET featured=(p_input->>'featured')::boolean,"updatedAt"=clock_timestamp() WHERE id=v_id;
  ELSIF v_action='REOPEN' THEN
   IF v_track.status<>'SUBMITTED' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.official_catalog_tracks SET status='DRAFT',"updatedAt"=clock_timestamp() WHERE id=v_id;
  ELSIF v_track.status<>'DRAFT' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN;
  ELSIF v_action='SUBMIT' THEN
   IF NOT EXISTS(SELECT 1 FROM public.official_catalog_audio f
    JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED'
    WHERE f."trackId"=v_id) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
   UPDATE public.official_catalog_tracks SET status='SUBMITTED',"updatedAt"=clock_timestamp() WHERE id=v_id;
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
 IF v_action<>'LIST' THEN INSERT INTO public.official_catalog_audit("trackId","staffId",action) VALUES(v_id,v_staff,v_action); END IF;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'artistCredit',t."artistCredit",'rightsHolder',t."rightsHolder",'authorizationRef',t."authorizationRef",
  'status',t.status,'featured',t.featured,'audio',CASE WHEN f."trackId" IS NULL THEN NULL ELSE jsonb_build_object('format',f.format,'sizeBytes',f."sizeBytes",'quality',
   CASE WHEN q."trackId" IS NULL THEN NULL ELSE jsonb_build_object('verdict',q.verdict,'analyzedAt',q."analyzedAt",'issues',q.report->'issues','technical',q.report->'technical','acoustic',q.report->'acoustic') END) END) ORDER BY t."createdAt" DESC,t.id),'[]'::jsonb)
 INTO v_result FROM public.official_catalog_tracks t LEFT JOIN public.official_catalog_audio f ON f."trackId"=t.id
 LEFT JOIN public.official_audio_quality q ON q."trackId"=f."trackId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('publisher','KÖDÖRÖ MUSIC OFFICIEL','publicationEnabled',false,'tracks',v_result);
END;
$official$;
ALTER FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) TO kodoro_app;
COMMIT;
