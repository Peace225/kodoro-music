
-- KODORO AUDIO QUALITY INTEGRITY V1

ALTER TABLE public.audio_assets
ADD CONSTRAINT audio_assets_version_check
CHECK (version >= 1),
ADD CONSTRAINT audio_assets_size_check
CHECK ("sizeBytes" BETWEEN 1 AND 500000000),
ADD CONSTRAINT audio_assets_sha256_check
CHECK (sha256 ~ '^[a-f0-9]{64}$'),
ADD CONSTRAINT audio_assets_storage_check
CHECK (
  length(btrim("storageKey")) > 0
  AND length(btrim("originalName")) > 0
);

ALTER TABLE public.audio_quality_policies
ADD CONSTRAINT audio_policy_version_check
CHECK (version >= 1),
ADD CONSTRAINT audio_policy_formats_check
CHECK (
  "allowedFormats" IS NOT NULL
  AND cardinality("allowedFormats") > 0
  AND array_position("allowedFormats", NULL) IS NULL
  AND "allowedFormats" <@ ARRAY['wav', 'flac', 'mp3']::text[]
),
ADD CONSTRAINT audio_policy_sample_rate_check
CHECK ("minSampleRate" BETWEEN 8000 AND 192000),
ADD CONSTRAINT audio_policy_bit_depth_check
CHECK ("minBitDepth" BETWEEN 8 AND 32),
ADD CONSTRAINT audio_policy_bitrate_check
CHECK ("minMp3Bitrate" BETWEEN 8000 AND 320000),
ADD CONSTRAINT audio_policy_size_check
CHECK ("maxSizeBytes" BETWEEN 1 AND 500000000),
ADD CONSTRAINT audio_policy_duration_check
CHECK ("maxDurationSeconds" BETWEEN 1 AND 3600),
ADD CONSTRAINT audio_policy_lufs_check
CHECK ("targetLufs" BETWEEN -70 AND 0),
ADD CONSTRAINT audio_policy_peak_check
CHECK ("maxTruePeakDbtp" BETWEEN -20 AND 0),
ADD CONSTRAINT audio_policy_silence_check
CHECK (
  "silenceThresholdDb" BETWEEN -100 AND 0
  AND "silenceDurationSec" BETWEEN 0.1 AND 300
),
ADD CONSTRAINT audio_policy_manual_review_check
CHECK ("requiresManualReview" = true);

CREATE UNIQUE INDEX audio_policy_active_category_unique
ON public.audio_quality_policies (category)
WHERE "isActive" = true;

ALTER TABLE public.audio_analysis_jobs
ADD CONSTRAINT audio_jobs_attempt_check
CHECK (attempt >= 1),
ADD CONSTRAINT audio_jobs_dates_check
CHECK (
  ("startedAt" IS NULL OR "startedAt" >= "createdAt")
  AND
  ("completedAt" IS NULL OR
    "completedAt" >= COALESCE("startedAt", "createdAt"))
),
ADD CONSTRAINT audio_jobs_state_check
CHECK (
  (status <> 'RUNNING' OR
    ("startedAt" IS NOT NULL AND "completedAt" IS NULL))
  AND
  (status <> 'COMPLETED' OR
    ("startedAt" IS NOT NULL AND "completedAt" IS NOT NULL))
  AND
  (status <> 'FAILED' OR
    ("completedAt" IS NOT NULL AND "errorCode" IS NOT NULL))
  AND
  (status <> 'CANCELLED' OR "completedAt" IS NOT NULL)
);

ALTER TABLE public.audio_quality_reports
ADD CONSTRAINT audio_reports_sha256_check
CHECK ("analyzedSha256" ~ '^[a-f0-9]{64}$'),
ADD CONSTRAINT audio_reports_technical_check
CHECK (
  ("sampleRate" IS NULL OR "sampleRate" BETWEEN 1 AND 768000)
  AND ("bitDepth" IS NULL OR "bitDepth" BETWEEN 1 AND 64)
  AND (channels IS NULL OR channels BETWEEN 1 AND 64)
  AND (bitrate IS NULL OR bitrate > 0)
  AND ("durationSeconds" IS NULL OR
    "durationSeconds" BETWEEN 0.001 AND 3600)
),
ADD CONSTRAINT audio_reports_acoustic_check
CHECK (
  ("integratedLufs" IS NULL OR
    "integratedLufs" BETWEEN -200 AND 100)
  AND ("truePeakDbtp" IS NULL OR
    "truePeakDbtp" BETWEEN -200 AND 100)
  AND ("loudnessRangeLu" IS NULL OR
    "loudnessRangeLu" BETWEEN 0 AND 200)
),
ADD CONSTRAINT audio_reports_silence_check
CHECK (
  "silentSeconds" IS NULL OR (
    "durationSeconds" IS NOT NULL
    AND "silentSeconds" BETWEEN 0 AND "durationSeconds"
  )
),
ADD CONSTRAINT audio_reports_clipping_check
CHECK ("clippedSamples" IS NULL OR "clippedSamples" >= 0),
ADD CONSTRAINT audio_reports_passed_metrics_check
CHECK (
  result <> 'TECHNICAL_PASSED'
  OR (
    format IS NOT NULL
    AND codec IS NOT NULL
    AND "sampleRate" IS NOT NULL
    AND channels IS NOT NULL
    AND "durationSeconds" IS NOT NULL
    AND "integratedLufs" IS NOT NULL
    AND "truePeakDbtp" IS NOT NULL
  )
);

ALTER TABLE public.audio_quality_issues
ADD CONSTRAINT audio_issues_interval_check
CHECK (
  ("startSecond" IS NULL AND "endSecond" IS NULL)
  OR (
    "startSecond" IS NOT NULL
    AND "endSecond" IS NOT NULL
    AND "startSecond" BETWEEN 0 AND 3600
    AND "endSecond" BETWEEN "startSecond" AND 3600
  )
),
ADD CONSTRAINT audio_issues_message_check
CHECK (
  length(btrim(code)) > 0
  AND length(btrim(message)) > 0
);

ALTER TABLE public.audio_fingerprints
ADD CONSTRAINT audio_fingerprint_duration_check
CHECK ("durationSeconds" BETWEEN 0.001 AND 3600),
ADD CONSTRAINT audio_fingerprint_content_check
CHECK (
  length(btrim(fingerprint)) > 0
  AND length(btrim(algorithm)) > 0
  AND length(btrim("algorithmVersion")) > 0
);

ALTER TABLE public.audio_transcodes
ADD CONSTRAINT audio_transcodes_metrics_check
CHECK (
  (bitrate IS NULL OR bitrate > 0)
  AND ("sampleRate" IS NULL OR "sampleRate" > 0)
  AND ("sizeBytes" IS NULL OR "sizeBytes" > 0)
),
ADD CONSTRAINT audio_transcodes_sha256_check
CHECK (sha256 IS NULL OR sha256 ~ '^[a-f0-9]{64}$'),
ADD CONSTRAINT audio_transcodes_ready_check
CHECK (
  status <> 'READY'
  OR (
    "storageKey" IS NOT NULL
    AND length(btrim("storageKey")) > 0
    AND "sizeBytes" IS NOT NULL
    AND sha256 IS NOT NULL
    AND "sampleRate" IS NOT NULL
  )
);


-- IMMUTABLE MASTER IDENTITY

CREATE FUNCTION public.kodoro_protect_audio_asset()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN

  IF (
    to_jsonb(NEW) - ARRAY['status', 'updatedAt']
  ) IS DISTINCT FROM (
    to_jsonb(OLD) - ARRAY['status', 'updatedAt']
  ) THEN

    RAISE EXCEPTION 'Audio master identity is immutable'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_asset_immutable';

  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER audio_asset_immutable_trigger
BEFORE UPDATE ON public.audio_assets
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_protect_audio_asset();


-- VERSIONED QUALITY POLICIES

CREATE FUNCTION public.kodoro_protect_audio_policy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN

  IF (to_jsonb(NEW) - 'isActive')
     IS DISTINCT FROM
     (to_jsonb(OLD) - 'isActive') THEN

    RAISE EXCEPTION 'Create a new policy version instead'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_policy_immutable';

  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER audio_policy_immutable_trigger
BEFORE UPDATE ON public.audio_quality_policies
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_protect_audio_policy();


-- IMMUTABLE JOB RELATIONSHIPS

CREATE FUNCTION public.kodoro_protect_audio_job()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN

  IF ROW(
    NEW.id,
    NEW."audioAssetId",
    NEW."policyId",
    NEW.attempt,
    NEW."createdAt"
  ) IS DISTINCT FROM ROW(
    OLD.id,
    OLD."audioAssetId",
    OLD."policyId",
    OLD.attempt,
    OLD."createdAt"
  ) THEN

    RAISE EXCEPTION 'Analysis job identity is immutable'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_job_immutable';

  END IF;

  IF OLD.status IN ('COMPLETED', 'FAILED', 'CANCELLED')
     AND NEW IS DISTINCT FROM OLD THEN

    RAISE EXCEPTION 'Terminal analysis job is immutable'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_job_terminal';

  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER audio_job_immutable_trigger
BEFORE UPDATE ON public.audio_analysis_jobs
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_protect_audio_job();


-- REPORT HASH MUST MATCH THE ORIGINAL MASTER

CREATE FUNCTION public.kodoro_validate_audio_report()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  expected_hash CHAR(64);
  job_status public."AudioJobStatus";
BEGIN

  SELECT a.sha256, j.status
  INTO expected_hash, job_status
  FROM public.audio_analysis_jobs j
  JOIN public.audio_assets a
    ON a.id = j."audioAssetId"
  WHERE j.id = NEW."jobId";

  IF NOT FOUND
     OR expected_hash IS DISTINCT FROM NEW."analyzedSha256"
     OR job_status <> 'COMPLETED' THEN

    RAISE EXCEPTION 'Audio report does not match completed job'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_report_integrity';

  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER audio_report_integrity_trigger
BEFORE INSERT ON public.audio_quality_reports
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_validate_audio_report();


-- APPEND ONLY REPORTS AND REVIEWS

CREATE FUNCTION public.kodoro_audio_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'Audio audit records are append only'
    USING ERRCODE = '23514',
          CONSTRAINT = 'audio_append_only';
END;
$$;

CREATE TRIGGER audio_report_append_only_trigger
BEFORE UPDATE OR DELETE ON public.audio_quality_reports
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_audio_append_only();

CREATE TRIGGER audio_review_append_only_trigger
BEFORE UPDATE OR DELETE ON public.audio_reviews
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_audio_append_only();

CREATE TRIGGER audio_issue_append_only_trigger
BEFORE UPDATE OR DELETE ON public.audio_quality_issues
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_audio_append_only();

CREATE TRIGGER audio_fingerprint_append_only_trigger
BEFORE UPDATE OR DELETE ON public.audio_fingerprints
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_audio_append_only();


-- HUMAN REVIEW GUARD

CREATE FUNCTION public.kodoro_validate_audio_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  report_result public."AudioQualityResult";
  uploader UUID;
BEGIN

  SELECT r.result, a."uploadedById"
  INTO report_result, uploader
  FROM public.audio_quality_reports r
  JOIN public.audio_analysis_jobs j
    ON j.id = r."jobId"
  JOIN public.audio_assets a
    ON a.id = j."audioAssetId"
  WHERE r.id = NEW."reportId";

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown audio report'
      USING ERRCODE = '23514';
  END IF;

  IF NEW."reviewerId" = uploader THEN
    RAISE EXCEPTION 'Uploader cannot review own submission'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_review_self_approval';
  END IF;

  IF NEW.decision = 'APPROVED'
     AND report_result NOT IN (
       'TECHNICAL_PASSED', 'MANUAL_REVIEW'
     ) THEN

    RAISE EXCEPTION 'Technical rejection cannot be approved'
      USING ERRCODE = '23514',
            CONSTRAINT = 'audio_review_technical_guard';

  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER audio_review_integrity_trigger
BEFORE INSERT ON public.audio_reviews
FOR EACH ROW
EXECUTE FUNCTION public.kodoro_validate_audio_review();
