BEGIN;

-- CreateEnum
CREATE TYPE "AudioAssetStatus" AS ENUM ('UPLOADED', 'QUEUED', 'ANALYZING', 'TECHNICAL_PASSED', 'TECHNICAL_FAILED', 'MANUAL_REVIEW', 'CORRECTION_REQUIRED', 'APPROVED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AudioPolicyCategory" AS ENUM ('STUDIO', 'HERITAGE');

-- CreateEnum
CREATE TYPE "AudioJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AudioQualityResult" AS ENUM ('TECHNICAL_PASSED', 'TECHNICAL_FAILED', 'CORRECTION_REQUIRED', 'MANUAL_REVIEW');

-- CreateEnum
CREATE TYPE "AudioIssueSeverity" AS ENUM ('INFO', 'WARNING', 'CORRECTION', 'BLOCKING');

-- CreateEnum
CREATE TYPE "AudioReviewDecision" AS ENUM ('APPROVED', 'CORRECTION_REQUIRED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AudioTranscodeStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "audio_assets" (
    "id" UUID NOT NULL,
    "recordingId" UUID NOT NULL,
    "uploadedById" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "storageKey" VARCHAR(500) NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "mimeType" VARCHAR(120),
    "status" "AudioAssetStatus" NOT NULL DEFAULT 'UPLOADED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "audio_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_quality_policies" (
    "id" UUID NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "version" INTEGER NOT NULL,
    "category" "AudioPolicyCategory" NOT NULL,
    "allowedFormats" TEXT[],
    "minSampleRate" INTEGER NOT NULL,
    "minBitDepth" INTEGER NOT NULL,
    "minMp3Bitrate" INTEGER NOT NULL,
    "maxSizeBytes" BIGINT NOT NULL,
    "maxDurationSeconds" INTEGER NOT NULL,
    "targetLufs" DOUBLE PRECISION NOT NULL,
    "maxTruePeakDbtp" DOUBLE PRECISION NOT NULL,
    "silenceThresholdDb" DOUBLE PRECISION NOT NULL,
    "silenceDurationSec" DOUBLE PRECISION NOT NULL,
    "allowMono" BOOLEAN NOT NULL DEFAULT false,
    "requiresManualReview" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_quality_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_analysis_jobs" (
    "id" UUID NOT NULL,
    "audioAssetId" UUID NOT NULL,
    "policyId" UUID NOT NULL,
    "status" "AudioJobStatus" NOT NULL DEFAULT 'QUEUED',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "errorCode" VARCHAR(100),
    "workerVersion" VARCHAR(120),
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_analysis_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_quality_reports" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "result" "AudioQualityResult" NOT NULL,
    "analyzedSha256" CHAR(64) NOT NULL,
    "format" VARCHAR(80),
    "codec" VARCHAR(80),
    "sampleRate" INTEGER,
    "bitDepth" INTEGER,
    "channels" INTEGER,
    "bitrate" INTEGER,
    "durationSeconds" DOUBLE PRECISION,
    "integratedLufs" DOUBLE PRECISION,
    "truePeakDbtp" DOUBLE PRECISION,
    "loudnessRangeLu" DOUBLE PRECISION,
    "silentSeconds" DOUBLE PRECISION,
    "clippedSamples" BIGINT,
    "engineVersion" VARCHAR(120) NOT NULL,
    "rawMetrics" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_quality_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_quality_issues" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "severity" "AudioIssueSeverity" NOT NULL,
    "message" TEXT NOT NULL,
    "startSecond" DOUBLE PRECISION,
    "endSecond" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_quality_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_fingerprints" (
    "id" UUID NOT NULL,
    "audioAssetId" UUID NOT NULL,
    "algorithm" VARCHAR(80) NOT NULL,
    "algorithmVersion" VARCHAR(80) NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "durationSeconds" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_fingerprints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_reviews" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "AudioReviewDecision" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audio_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audio_transcodes" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "profile" VARCHAR(80) NOT NULL,
    "codec" VARCHAR(80) NOT NULL,
    "container" VARCHAR(80) NOT NULL,
    "bitrate" INTEGER,
    "sampleRate" INTEGER,
    "storageKey" VARCHAR(500),
    "sizeBytes" BIGINT,
    "sha256" CHAR(64),
    "status" "AudioTranscodeStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "audio_transcodes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "audio_assets_storageKey_key" ON "audio_assets"("storageKey");

-- CreateIndex
CREATE INDEX "audio_assets_sha256_idx" ON "audio_assets"("sha256");

-- CreateIndex
CREATE INDEX "audio_assets_recordingId_status_idx" ON "audio_assets"("recordingId", "status");

-- CreateIndex
CREATE INDEX "audio_assets_uploadedById_idx" ON "audio_assets"("uploadedById");

-- CreateIndex
CREATE UNIQUE INDEX "audio_assets_recordingId_version_key" ON "audio_assets"("recordingId", "version");

-- CreateIndex
CREATE INDEX "audio_quality_policies_category_isActive_idx" ON "audio_quality_policies"("category", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "audio_quality_policies_code_version_key" ON "audio_quality_policies"("code", "version");

-- CreateIndex
CREATE INDEX "audio_analysis_jobs_status_createdAt_idx" ON "audio_analysis_jobs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "audio_analysis_jobs_audioAssetId_idx" ON "audio_analysis_jobs"("audioAssetId");

-- CreateIndex
CREATE INDEX "audio_analysis_jobs_policyId_idx" ON "audio_analysis_jobs"("policyId");

-- CreateIndex
CREATE UNIQUE INDEX "audio_quality_reports_jobId_key" ON "audio_quality_reports"("jobId");

-- CreateIndex
CREATE INDEX "audio_quality_reports_result_createdAt_idx" ON "audio_quality_reports"("result", "createdAt");

-- CreateIndex
CREATE INDEX "audio_quality_issues_reportId_severity_idx" ON "audio_quality_issues"("reportId", "severity");

-- CreateIndex
CREATE INDEX "audio_quality_issues_code_idx" ON "audio_quality_issues"("code");

-- CreateIndex
CREATE UNIQUE INDEX "audio_fingerprints_audioAssetId_algorithm_algorithmVersion_key" ON "audio_fingerprints"("audioAssetId", "algorithm", "algorithmVersion");

-- CreateIndex
CREATE INDEX "audio_reviews_reportId_createdAt_idx" ON "audio_reviews"("reportId", "createdAt");

-- CreateIndex
CREATE INDEX "audio_reviews_reviewerId_idx" ON "audio_reviews"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "audio_transcodes_storageKey_key" ON "audio_transcodes"("storageKey");

-- CreateIndex
CREATE INDEX "audio_transcodes_status_idx" ON "audio_transcodes"("status");

-- CreateIndex
CREATE UNIQUE INDEX "audio_transcodes_reportId_profile_key" ON "audio_transcodes"("reportId", "profile");

-- AddForeignKey
ALTER TABLE "audio_assets" ADD CONSTRAINT "audio_assets_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_assets" ADD CONSTRAINT "audio_assets_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_analysis_jobs" ADD CONSTRAINT "audio_analysis_jobs_audioAssetId_fkey" FOREIGN KEY ("audioAssetId") REFERENCES "audio_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_analysis_jobs" ADD CONSTRAINT "audio_analysis_jobs_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "audio_quality_policies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_quality_reports" ADD CONSTRAINT "audio_quality_reports_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "audio_analysis_jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_quality_issues" ADD CONSTRAINT "audio_quality_issues_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "audio_quality_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_fingerprints" ADD CONSTRAINT "audio_fingerprints_audioAssetId_fkey" FOREIGN KEY ("audioAssetId") REFERENCES "audio_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_reviews" ADD CONSTRAINT "audio_reviews_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "audio_quality_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_reviews" ADD CONSTRAINT "audio_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audio_transcodes" ADD CONSTRAINT "audio_transcodes_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "audio_quality_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

COMMIT;
