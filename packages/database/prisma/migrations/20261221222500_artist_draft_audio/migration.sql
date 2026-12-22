BEGIN;

-- Local, private draft storage. No object URL or stream is exposed.
CREATE TABLE public.artist_draft_audio_files (
  "draftId" UUID NOT NULL,
  format VARCHAR(4) NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  sha256 CHAR(64) NOT NULL,
  content BYTEA NOT NULL,
  "uploadedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rightsAttestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT artist_draft_audio_files_pkey PRIMARY KEY ("draftId"),
  CONSTRAINT "artist_draft_audio_files_draftId_fkey" FOREIGN KEY ("draftId")
    REFERENCES public.artist_studio_drafts(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT artist_draft_audio_size_check CHECK ("sizeBytes" BETWEEN 256 AND 25165824 AND "sizeBytes"=pg_catalog.octet_length(content)),
  CONSTRAINT artist_draft_audio_format_check CHECK (format IN ('WAV','FLAC','MP3')),
  CONSTRAINT artist_draft_audio_sha256_check CHECK (sha256 ~ '^[0-9a-f]{64}$')
);
REVOKE ALL ON TABLE public.artist_draft_audio_files FROM PUBLIC,kodoro_app;
GRANT SELECT,INSERT,DELETE ON TABLE public.artist_draft_audio_files TO kodoro_registration_owner;

-- This is only container/frame preflight. Actual decoding and quality approval
-- are deliberately not implied by a structurally recognised header.
CREATE FUNCTION kodoro_auth.detect_draft_audio_header(p_content bytea)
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
ALTER FUNCTION kodoro_auth.detect_draft_audio_header(bytea) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.detect_draft_audio_header(bytea) FROM PUBLIC,kodoro_app;

CREATE FUNCTION kodoro_auth.artist_draft_audio(
  p_session_hash text,p_draft uuid,p_action text,p_content bytea DEFAULT NULL,p_rights boolean DEFAULT NULL
)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $audio$
DECLARE v_user uuid; v_format text; v_size integer; v_count integer; v_total bigint; v_meta jsonb;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF p_draft IS NULL OR p_action IS NULL OR p_action NOT IN ('READ','ATTACH','REMOVE')
    OR ((p_action='ATTACH') <> (p_content IS NOT NULL))
    OR ((p_action='ATTACH') <> (p_rights IS TRUE))
    OR (p_action<>'ATTACH' AND p_rights IS NOT NULL)
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_studio_drafts d WHERE d.id=p_draft AND d."userId"=v_user)
  THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;

  IF p_action='ATTACH' THEN
    v_size:=pg_catalog.octet_length(p_content);
    IF v_size>25165824 THEN RETURN QUERY SELECT 'TOO_LARGE'::text,NULL::jsonb; RETURN; END IF;
    v_format:=kodoro_auth.detect_draft_audio_header(p_content);
    IF v_format IS NULL THEN RETURN QUERY SELECT 'UNSUPPORTED'::text,NULL::jsonb; RETURN; END IF;
    IF EXISTS(SELECT 1 FROM public.artist_draft_audio_files f WHERE f."draftId"=p_draft)
    THEN RETURN QUERY SELECT 'ALREADY_ATTACHED'::text,NULL::jsonb; RETURN; END IF;

    SELECT count(*),COALESCE(sum(f."sizeBytes"),0) INTO v_count,v_total
    FROM public.artist_draft_audio_files f
    JOIN public.artist_studio_drafts d ON d.id=f."draftId"
    WHERE d."userId"=v_user;
    IF v_count>=4 OR v_total+v_size>75497472 THEN RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN; END IF;

    INSERT INTO public.artist_draft_audio_files("draftId",format,"sizeBytes",sha256,content)
    VALUES(p_draft,v_format,v_size,pg_catalog.encode(pg_catalog.sha256(p_content),'hex'),p_content);
  ELSIF p_action='REMOVE' THEN
    DELETE FROM public.artist_draft_audio_files f WHERE f."draftId"=p_draft;
  END IF;

  SELECT pg_catalog.jsonb_build_object('format',f.format,'sizeBytes',f."sizeBytes",
    'uploadedAt',f."uploadedAt",'rightsAttestedAt',f."rightsAttestedAt")
  INTO v_meta FROM public.artist_draft_audio_files f WHERE f."draftId"=p_draft;
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('draftId',p_draft,'audio',v_meta);
END
$audio$;
ALTER FUNCTION kodoro_auth.artist_draft_audio(text,uuid,text,bytea,boolean) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_draft_audio(text,uuid,text,bytea,boolean) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_draft_audio(text,uuid,text,bytea,boolean) TO kodoro_app;
COMMIT;
