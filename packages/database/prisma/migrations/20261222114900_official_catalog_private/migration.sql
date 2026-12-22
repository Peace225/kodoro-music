BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.official_catalog_tracks (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 title varchar(160) NOT NULL CHECK(char_length(title) BETWEEN 2 AND 160 AND title=trim(title) AND title !~ '[[:cntrl:]]'),
 "artistCredit" varchar(120) NOT NULL CHECK(char_length("artistCredit") BETWEEN 2 AND 120 AND "artistCredit"=trim("artistCredit") AND "artistCredit" !~ '[[:cntrl:]]'),
 "rightsHolder" varchar(160) NOT NULL CHECK(char_length("rightsHolder") BETWEEN 2 AND 160 AND "rightsHolder"=trim("rightsHolder") AND "rightsHolder" !~ '[[:cntrl:]]'),
 "authorizationRef" varchar(160) NOT NULL CHECK(char_length("authorizationRef") BETWEEN 3 AND 160 AND "authorizationRef"=trim("authorizationRef") AND "authorizationRef" !~ '[[:cntrl:]]'),
 "createdByStaffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 status varchar(20) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','SUBMITTED')),
 featured boolean NOT NULL DEFAULT false,
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.official_catalog_audio (
 "trackId" uuid PRIMARY KEY REFERENCES public.official_catalog_tracks(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "uploadedByStaffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 format varchar(4) NOT NULL CHECK(format IN ('MP3','WAV','FLAC')),
 "sizeBytes" int NOT NULL CHECK("sizeBytes" BETWEEN 256 AND 25165824),
 sha256 char(64) NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 content bytea NOT NULL CHECK(octet_length(content)="sizeBytes"),
 "uploadedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(sha256=pg_catalog.encode(pg_catalog.sha256(content),'hex'))
);
CREATE TABLE public.official_catalog_audit (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "trackId" uuid NOT NULL REFERENCES public.official_catalog_tracks(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 action varchar(20) NOT NULL CHECK(action IN ('CREATE','FEATURE','ATTACH','REMOVE_AUDIO','SUBMIT','REOPEN')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.official_catalog_tracks,public.official_catalog_audio,public.official_catalog_audit FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT,INSERT,UPDATE(featured,status,"updatedAt") ON public.official_catalog_tracks TO kodoro_staff_owner;
GRANT SELECT ("trackId",format,"sizeBytes","uploadedAt"), INSERT,DELETE ON public.official_catalog_audio TO kodoro_staff_owner;
GRANT INSERT ON public.official_catalog_audit TO kodoro_staff_owner;
CREATE FUNCTION kodoro_staff.detect_official_audio_header(p_content bytea)
RETURNS text LANGUAGE plpgsql IMMUTABLE STRICT SECURITY INVOKER
SET search_path=pg_catalog,pg_temp
AS $detect$
DECLARE n integer:=pg_catalog.octet_length(p_content); off integer:=0;
        h1 integer; h2 integer;
BEGIN
  IF n NOT BETWEEN 256 AND 25165824 THEN RETURN NULL; END IF;
  IF substring(p_content,1,4)=pg_catalog.decode('52494646','hex')
     AND substring(p_content,9,4)=pg_catalog.decode('57415645','hex')
     AND pg_catalog.get_byte(p_content,4)::bigint+pg_catalog.get_byte(p_content,5)::bigint*256
       +pg_catalog.get_byte(p_content,6)::bigint*65536+pg_catalog.get_byte(p_content,7)::bigint*16777216 = n-8
  THEN RETURN 'WAV'; END IF;
  IF substring(p_content,1,4)=pg_catalog.decode('664c6143','hex')
     AND (pg_catalog.get_byte(p_content,4) & 127)=0
     AND substring(p_content,6,3)=pg_catalog.decode('000022','hex')
  THEN RETURN 'FLAC'; END IF;

  IF substring(p_content,1,3)=pg_catalog.decode('494433','hex') THEN
    IF pg_catalog.get_byte(p_content,3) NOT IN (2,3,4)
       OR pg_catalog.get_byte(p_content,6)>127 OR pg_catalog.get_byte(p_content,7)>127
       OR pg_catalog.get_byte(p_content,8)>127 OR pg_catalog.get_byte(p_content,9)>127 THEN RETURN NULL; END IF;
    off:=10+pg_catalog.get_byte(p_content,6)*2097152+pg_catalog.get_byte(p_content,7)*16384
           +pg_catalog.get_byte(p_content,8)*128+pg_catalog.get_byte(p_content,9);
    IF pg_catalog.get_byte(p_content,3)=4 AND (pg_catalog.get_byte(p_content,5)&16)=16 THEN off:=off+10; END IF;
  END IF;
  IF off+3>=n THEN RETURN NULL; END IF;
  h1:=pg_catalog.get_byte(p_content,off+1);
  h2:=pg_catalog.get_byte(p_content,off+2);
  IF pg_catalog.get_byte(p_content,off)=255 AND (h1&224)=224 AND (h1&24)<>8
     AND (h1&6)=2 AND (h2&240) NOT IN (0,240) AND (h2&12)<>12 THEN RETURN 'MP3'; END IF;
  RETURN NULL;
END
$detect$;
ALTER FUNCTION kodoro_staff.detect_official_audio_header(bytea) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.detect_official_audio_header(bytea) FROM PUBLIC,kodoro_app;


CREATE FUNCTION kodoro_staff.official_catalog(p_hash text,p_input jsonb,p_content bytea DEFAULT NULL)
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
   IF NOT EXISTS(SELECT 1 FROM public.official_catalog_audio WHERE "trackId"=v_id) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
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
  'status',t.status,'featured',t.featured,'audio',CASE WHEN f."trackId" IS NULL THEN NULL ELSE jsonb_build_object('format',f.format,'sizeBytes',f."sizeBytes") END) ORDER BY t."createdAt" DESC,t.id),'[]'::jsonb)
 INTO v_result FROM public.official_catalog_tracks t LEFT JOIN public.official_catalog_audio f ON f."trackId"=t.id;
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('publisher','KÖDÖRÖ MUSIC OFFICIEL','publicationEnabled',false,'tracks',v_result);
END;
$official$;
ALTER FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.official_catalog(text,jsonb,bytea) TO kodoro_app;
COMMIT;
