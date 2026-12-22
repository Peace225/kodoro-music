BEGIN;

ALTER TABLE public.artist_draft_audio_files
  ADD COLUMN "assetVersion" UUID NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  ADD CONSTRAINT "artist_draft_audio_files_draftId_assetVersion_key" UNIQUE ("draftId","assetVersion");

CREATE TABLE public.artist_draft_audio_analyses (
  "draftId" UUID NOT NULL,
  "assetVersion" UUID NOT NULL,
  "fileSha256" CHAR(64) NOT NULL,
  "policyVersion" VARCHAR(40) NOT NULL,
  verdict VARCHAR(24) NOT NULL,
  report JSONB NOT NULL,
  "analyzedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT artist_draft_audio_analyses_pkey PRIMARY KEY ("draftId"),
  CONSTRAINT "artist_draft_audio_analyses_draftId_assetVersion_key" UNIQUE ("draftId","assetVersion"),
  CONSTRAINT "artist_draft_audio_analyses_draftId_assetVersion_fkey" FOREIGN KEY ("draftId","assetVersion")
    REFERENCES public.artist_draft_audio_files("draftId","assetVersion") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT artist_draft_audio_analysis_sha_check CHECK ("fileSha256" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT artist_draft_audio_analysis_policy_check CHECK ("policyVersion"='studio-v1-draft'),
  CONSTRAINT artist_draft_audio_analysis_verdict_check CHECK (verdict IN ('TECHNICAL_PASSED','TECHNICAL_FAILED','CORRECTION_REQUIRED','MANUAL_REVIEW')),
  CONSTRAINT artist_draft_audio_analysis_report_check CHECK (
    jsonb_typeof(report)='object' AND pg_column_size(report)<=16384
    AND report ? 'issues' AND jsonb_typeof(report->'issues')='array'
    AND report ? 'technical' AND report ? 'acoustic'
  )
);

REVOKE ALL ON TABLE public.artist_draft_audio_analyses FROM PUBLIC,kodoro_app;
GRANT SELECT ON TABLE public.artist_draft_audio_analyses TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.save_artist_audio_analysis_local(
  p_draft uuid,p_version uuid,p_checksum text,p_policy text,p_verdict text,p_report jsonb
)
RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $review$
BEGIN
  IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN RETURN 'UNAUTHORIZED'; END IF;
  IF p_draft IS NULL OR p_version IS NULL OR p_checksum IS NULL OR p_checksum !~ '^[0-9a-f]{64}$'
    OR p_policy IS DISTINCT FROM 'studio-v1-draft' OR p_verdict IS NULL
    OR p_verdict NOT IN ('TECHNICAL_PASSED','TECHNICAL_FAILED','CORRECTION_REQUIRED','MANUAL_REVIEW')
    OR p_report IS NULL OR pg_catalog.jsonb_typeof(p_report)<>'object' OR pg_catalog.pg_column_size(p_report)>16384
    OR pg_catalog.jsonb_typeof(p_report->'issues') IS DISTINCT FROM 'array'
  THEN RETURN 'INVALID'; END IF;

  -- Lock the exact version. A removed or replaced source cannot inherit a report.
  PERFORM 1 FROM public.artist_draft_audio_files f
  JOIN public.artist_studio_drafts d ON d.id=f."draftId"
  JOIN public.artist_access_applications a ON a."userId"=d."userId" AND a.status='APPROVED'
  WHERE f."draftId"=p_draft AND f."assetVersion"=p_version AND f.sha256=p_checksum
  FOR UPDATE OF f;
  IF NOT FOUND THEN RETURN 'STALE'; END IF;

  INSERT INTO public.artist_draft_audio_analyses AS prior ("draftId","assetVersion","fileSha256","policyVersion",verdict,report)
  VALUES(p_draft,p_version,p_checksum,p_policy,p_verdict,p_report)
  ON CONFLICT ("draftId") DO UPDATE SET
    report=EXCLUDED.report,verdict=EXCLUDED.verdict,"policyVersion"=EXCLUDED."policyVersion",
    "analyzedAt"=pg_catalog.clock_timestamp()
  WHERE prior."assetVersion"=EXCLUDED."assetVersion";
  IF NOT FOUND THEN RETURN 'STALE'; END IF;
  RETURN 'OK';
END
$review$;
REVOKE ALL ON FUNCTION kodoro_auth.save_artist_audio_analysis_local(uuid,uuid,text,text,text,jsonb)
FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.save_artist_audio_analysis_local(uuid,uuid,text,text,text,jsonb) TO kodoro_dev;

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
    'uploadedAt',f."uploadedAt",'rightsAttestedAt',f."rightsAttestedAt",'analysis',
    CASE WHEN q."draftId" IS NULL THEN NULL ELSE pg_catalog.jsonb_build_object(
      'verdict',q.verdict,'analyzedAt',q."analyzedAt",'issues',q.report->'issues'
    ) END)
  INTO v_meta FROM public.artist_draft_audio_files f
  LEFT JOIN public.artist_draft_audio_analyses q
    ON q."draftId"=f."draftId" AND q."assetVersion"=f."assetVersion" AND q."fileSha256"=f.sha256
  WHERE f."draftId"=p_draft;
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('draftId',p_draft,'audio',v_meta);
END
$audio$;
COMMIT;
