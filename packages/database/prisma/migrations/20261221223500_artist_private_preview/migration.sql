BEGIN;

-- The preview is deliberately separate from the public catalogue.
DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid='public.recordings'::pg_catalog.regclass
      AND conname='recordings_publication_lock_check' AND convalidated
  ) THEN RAISE EXCEPTION 'The existing public recording lock must remain enabled'; END IF;
END
$guard$;

CREATE TABLE public.artist_draft_preview_approvals (
  "draftId" UUID NOT NULL,
  "assetVersion" UUID NOT NULL,
  "analysisAt" TIMESTAMPTZ(3) NOT NULL,
  "approvedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT artist_draft_preview_approvals_pkey PRIMARY KEY ("draftId"),
  CONSTRAINT "artist_draft_preview_approvals_draftId_assetVersion_key" UNIQUE ("draftId","assetVersion"),
  CONSTRAINT "artist_draft_preview_approvals_draftId_assetVersion_fkey"
    FOREIGN KEY ("draftId","assetVersion") REFERENCES public.artist_draft_audio_analyses("draftId","assetVersion")
    ON DELETE CASCADE ON UPDATE CASCADE
);
REVOKE ALL ON TABLE public.artist_draft_preview_approvals FROM PUBLIC,kodoro_app;
GRANT SELECT ON TABLE public.artist_draft_preview_approvals TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.approve_artist_preview_local(p_version uuid,p_rights_checked boolean)
RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $approve$
DECLARE v_draft uuid; v_analysis_at timestamptz;
BEGIN
  IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'UNAUTHORIZED'; END IF;
  IF p_version IS NULL OR p_rights_checked IS DISTINCT FROM true THEN RETURN 'INVALID'; END IF;
  SELECT f."draftId",q."analyzedAt" INTO v_draft,v_analysis_at
  FROM public.artist_draft_audio_files f
  JOIN public.artist_studio_drafts d ON d.id=f."draftId"
  JOIN public.artist_access_applications a ON a."userId"=d."userId" AND a.status='APPROVED'
  JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
    AND q.verdict='TECHNICAL_PASSED' AND q."policyVersion"='studio-v1-draft'
  WHERE f."assetVersion"=p_version
  FOR UPDATE OF f,q;
  IF NOT FOUND THEN RETURN 'NOT_ELIGIBLE'; END IF;

  INSERT INTO public.artist_draft_preview_approvals AS prior("draftId","assetVersion","analysisAt")
  VALUES(v_draft,p_version,v_analysis_at)
  ON CONFLICT ("draftId") DO UPDATE
  SET "analysisAt"=EXCLUDED."analysisAt","approvedAt"=pg_catalog.clock_timestamp()
  WHERE prior."assetVersion"=EXCLUDED."assetVersion";
  IF NOT FOUND THEN RETURN 'NOT_ELIGIBLE'; END IF;
  RETURN 'APPROVED_PRIVATE';
END
$approve$;
REVOKE ALL ON FUNCTION kodoro_auth.approve_artist_preview_local(uuid,boolean)
FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.approve_artist_preview_local(uuid,boolean) TO kodoro_dev;

CREATE FUNCTION kodoro_auth.read_artist_draft_preview(
  p_session_hash text,p_draft uuid,p_mode text,p_from integer DEFAULT NULL,p_to integer DEFAULT NULL
)
RETURNS TABLE(state text,format text,total integer,start_at integer,end_at integer,content bytea)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $preview$
DECLARE v_user uuid; v_audio public.artist_draft_audio_files%ROWTYPE; lo integer; hi integer;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::text,NULL::integer,NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;
  IF p_draft IS NULL OR p_mode IS NULL OR p_mode NOT IN ('FULL','HEAD','SLICE','SUFFIX')
     OR (p_mode IN ('FULL','HEAD') AND (p_from IS NOT NULL OR p_to IS NOT NULL))
     OR (p_mode IN ('SLICE','SUFFIX') AND (p_from IS NULL OR p_from<0))
     OR (p_mode='SUFFIX' AND (p_from=0 OR p_to IS NOT NULL))
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::text,NULL::integer,NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;

  SELECT f.* INTO v_audio
  FROM public.artist_studio_drafts d
  JOIN public.artist_draft_audio_files f ON f."draftId"=d.id
  JOIN public.artist_access_applications a ON a."userId"=d."userId" AND a.status='APPROVED'
  JOIN public.artist_draft_audio_analyses q ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion"
    AND q."fileSha256"=f.sha256 AND q.verdict='TECHNICAL_PASSED' AND q."policyVersion"='studio-v1-draft'
  JOIN public.artist_draft_preview_approvals p ON p."draftId"=q."draftId"
    AND p."assetVersion"=q."assetVersion" AND p."analysisAt"=q."analyzedAt"
  WHERE d.id=p_draft AND d."userId"=v_user;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::text,NULL::integer,NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;

  lo:=0;hi:=v_audio."sizeBytes"-1;
  IF p_mode='SLICE' THEN lo:=p_from;hi:=LEAST(COALESCE(p_to,hi),hi);
  ELSIF p_mode='SUFFIX' THEN lo:=GREATEST(0,v_audio."sizeBytes"-p_from); END IF;
  IF lo>hi THEN RETURN QUERY SELECT 'RANGE_INVALID'::text,NULL::text,v_audio."sizeBytes",NULL::integer,NULL::integer,NULL::bytea; RETURN; END IF;

  RETURN QUERY SELECT 'OK'::text,v_audio.format::text,v_audio."sizeBytes",lo,hi,
    CASE WHEN p_mode='HEAD' THEN NULL::bytea ELSE substring(v_audio.content,lo+1,hi-lo+1) END;
END
$preview$;
ALTER FUNCTION kodoro_auth.read_artist_draft_preview(text,uuid,text,integer,integer) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.read_artist_draft_preview(text,uuid,text,integer,integer) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.read_artist_draft_preview(text,uuid,text,integer,integer) TO kodoro_app;
CREATE OR REPLACE FUNCTION kodoro_auth.artist_draft_audio(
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
    'uploadedAt',f."uploadedAt",'rightsAttestedAt',f."rightsAttestedAt",
    'previewAvailable',COALESCE(q.verdict='TECHNICAL_PASSED' AND q."policyVersion"='studio-v1-draft'
      AND p."analysisAt"=q."analyzedAt",false),'analysis',
    CASE WHEN q."draftId" IS NULL THEN NULL ELSE pg_catalog.jsonb_build_object(
      'verdict',q.verdict,'analyzedAt',q."analyzedAt",'issues',q.report->'issues'
    ) END)
  INTO v_meta FROM public.artist_draft_audio_files f
  LEFT JOIN public.artist_draft_audio_analyses q
    ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
  LEFT JOIN public.artist_draft_preview_approvals p
    ON p."draftId"=q."draftId" AND p."assetVersion"=q."assetVersion"
  WHERE f."draftId"=p_draft;
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('draftId',p_draft,'audio',v_meta);
END
$audio$;
COMMIT;
