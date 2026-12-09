\set ON_ERROR_STOP on

BEGIN;

SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = public, pg_catalog;

DO $$
DECLARE
  uploader UUID := gen_random_uuid();
  reviewer UUID := gen_random_uuid();
  work_id UUID := gen_random_uuid();
  recording_id UUID := gen_random_uuid();
  asset_id UUID := gen_random_uuid();
  asset2_id UUID := gen_random_uuid();
  policy_id UUID := gen_random_uuid();
  job_id UUID := gen_random_uuid();
  job2_id UUID := gen_random_uuid();
  report_id UUID := gen_random_uuid();
  report2_id UUID := gen_random_uuid();
  review_id UUID := gen_random_uuid();

  suffix TEXT := replace(gen_random_uuid()::text, '-', '');
  hash1 TEXT := repeat('a', 64);
  hash2 TEXT := repeat('b', 64);
  violated TEXT;
  test_time TIMESTAMPTZ := now();

BEGIN

  IF current_database() <> 'kodoro_music_dev'
     OR current_user <> 'kodoro_dev' THEN
    RAISE EXCEPTION 'Unexpected database target';
  END IF;

  INSERT INTO users (
    id, email, username, "updatedAt"
  )
  VALUES
    (
      uploader,
      'audio-' || suffix || '@example.invalid',
      'audio-' || suffix,
      test_time
    ),
    (
      reviewer,
      'review-' || suffix || '@example.invalid',
      'review-' || suffix,
      test_time
    );

  INSERT INTO user_roles ("userId", role)
  VALUES
    (uploader, 'ARTIST'),
    (reviewer, 'MODERATOR');

  INSERT INTO musical_works (
    id, title, "updatedAt"
  )
  VALUES (
    work_id, 'QA Musical Work', test_time
  );

  INSERT INTO recordings (
    id, "workId", title, "updatedAt"
  )
  VALUES (
    recording_id, work_id,
    'QA Recording', test_time
  );

  -- TEST 01

  INSERT INTO audio_assets (
    id, "recordingId", "uploadedById",
    version, "originalName", "storageKey",
    sha256, "sizeBytes", "updatedAt"
  )
  VALUES (
    asset_id, recording_id, uploader,
    1, 'reference.wav',
    'qa/' || suffix || '/v1.wav',
    hash1, 8640102, test_time
  );

  RAISE NOTICE 'PASS 01 - Valid master';


  -- TEST 02

  BEGIN
    INSERT INTO audio_assets (
      id, "recordingId", "uploadedById",
      version, "originalName", "storageKey",
      sha256, "sizeBytes", "updatedAt"
    )
    VALUES (
      gen_random_uuid(), recording_id, uploader,
      2, 'invalid.wav',
      'qa/' || suffix || '/invalid.wav',
      'invalid-hash', 1000, test_time
    );

    RAISE EXCEPTION 'Invalid hash accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_assets_sha256_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 02 - Invalid SHA256 refused';
  END;


  -- TEST 03

  BEGIN
    INSERT INTO audio_assets (
      id, "recordingId", "uploadedById",
      version, "originalName", "storageKey",
      sha256, "sizeBytes", "updatedAt"
    )
    VALUES (
      gen_random_uuid(), recording_id, uploader,
      2, 'oversized.wav',
      'qa/' || suffix || '/oversized.wav',
      hash2, 500000001, test_time
    );

    RAISE EXCEPTION 'Oversized master accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_assets_size_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 03 - Oversized master refused';
  END;


  -- TEST 04

  BEGIN
    INSERT INTO audio_assets (
      id, "recordingId", "uploadedById",
      version, "originalName", "storageKey",
      sha256, "sizeBytes", "updatedAt"
    )
    VALUES (
      gen_random_uuid(), recording_id, uploader,
      0, 'invalid-version.wav',
      'qa/' || suffix || '/invalid-version.wav',
      hash2, 1000, test_time
    );

    RAISE EXCEPTION 'Invalid version accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_assets_version_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 04 - Invalid version refused';
  END;


  -- TEST 05

  BEGIN
    UPDATE audio_assets
    SET sha256 = hash2
    WHERE id = asset_id;

    RAISE EXCEPTION 'Master mutation accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_asset_immutable' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 05 - Master mutation refused';
  END;


  -- TEST 06

  INSERT INTO audio_assets (
    id, "recordingId", "uploadedById",
    version, "originalName", "storageKey",
    sha256, "sizeBytes", "updatedAt"
  )
  VALUES (
    asset2_id, recording_id, uploader,
    2, 'corrected.wav',
    'qa/' || suffix || '/v2.wav',
    hash2, 9000000, test_time
  );

  RAISE NOTICE 'PASS 06 - New master version';


  -- QA_TEMPORARY_POLICY_ISOLATION
  UPDATE public.audio_quality_policies
  SET "isActive" = false
  WHERE category = 'STUDIO'
    AND "isActive" = true;

  -- CREATE TEST POLICY

  INSERT INTO audio_quality_policies (
    id, code, version, category,
    "allowedFormats", "minSampleRate",
    "minBitDepth", "minMp3Bitrate",
    "maxSizeBytes", "maxDurationSeconds",
    "targetLufs", "maxTruePeakDbtp",
    "silenceThresholdDb", "silenceDurationSec",
    "isActive"
  )
  VALUES (
    policy_id, 'qa-' || suffix, 1, 'STUDIO',
    ARRAY['wav', 'flac', 'mp3'],
    44100, 16, 320000,
    500000000, 3600,
    -14, -1, -50, 3, true
  );


  -- TEST 07

  BEGIN
    UPDATE audio_quality_policies
    SET "minSampleRate" = 8000
    WHERE id = policy_id;

    RAISE EXCEPTION 'Policy mutation accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_policy_immutable' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 07 - Policy mutation refused';
  END;


  -- TEST 08

  BEGIN
    INSERT INTO audio_quality_policies (
      id, code, version, category,
      "allowedFormats", "minSampleRate",
      "minBitDepth", "minMp3Bitrate",
      "maxSizeBytes", "maxDurationSeconds",
      "targetLufs", "maxTruePeakDbtp",
      "silenceThresholdDb", "silenceDurationSec",
      "isActive"
    )
    SELECT
      gen_random_uuid(), code, 2, category,
      "allowedFormats", "minSampleRate",
      "minBitDepth", "minMp3Bitrate",
      "maxSizeBytes", "maxDurationSeconds",
      "targetLufs", "maxTruePeakDbtp",
      "silenceThresholdDb", "silenceDurationSec",
      true
    FROM audio_quality_policies
    WHERE id = policy_id;

    RAISE EXCEPTION 'Multiple active policies accepted';

  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_policy_active_category_unique' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 08 - Duplicate active policy refused';
  END;


  -- TEST 09

  BEGIN
    INSERT INTO audio_analysis_jobs (
      id, "audioAssetId", "policyId", status
    )
    VALUES (
      gen_random_uuid(), asset_id,
      policy_id, 'COMPLETED'
    );

    RAISE EXCEPTION 'Incomplete job accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_jobs_state_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 09 - Incomplete job refused';
  END;


  INSERT INTO audio_analysis_jobs (
    id, "audioAssetId", "policyId",
    status, "createdAt",
    "startedAt", "completedAt"
  )
  VALUES
    (
      job_id, asset_id, policy_id,
      'COMPLETED', test_time,
      test_time, test_time + interval '1 second'
    ),
    (
      job2_id, asset2_id, policy_id,
      'COMPLETED', test_time,
      test_time, test_time + interval '1 second'
    );


  -- TEST 10

  INSERT INTO audio_quality_reports (
    id, "jobId", result,
    "analyzedSha256", format, codec,
    "sampleRate", "bitDepth", channels,
    "durationSeconds", "integratedLufs",
    "truePeakDbtp", "engineVersion"
  )
  VALUES (
    report_id, job_id, 'TECHNICAL_PASSED',
    hash1, 'wav', 'pcm_s24le',
    48000, 24, 2,
    30, -21.75, -21.07, 'qa-fixture'
  );

  RAISE NOTICE 'PASS 10 - Valid technical report';


  -- TEST 11

  BEGIN
    INSERT INTO audio_quality_reports (
      id, "jobId", result,
      "analyzedSha256", "engineVersion"
    )
    VALUES (
      gen_random_uuid(), job2_id,
      'TECHNICAL_FAILED', hash1, 'qa-fixture'
    );

    RAISE EXCEPTION 'Mismatched hash accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_report_integrity' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 11 - Report hash mismatch refused';
  END;


  -- TEST 12

  BEGIN
    UPDATE audio_quality_reports
    SET result = 'TECHNICAL_FAILED'
    WHERE id = report_id;

    RAISE EXCEPTION 'Report mutation accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_append_only' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 12 - Report mutation refused';
  END;


  -- TEST 13

  BEGIN
    DELETE FROM audio_quality_reports
    WHERE id = report_id;

    RAISE EXCEPTION 'Report deletion accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_append_only' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 13 - Report deletion refused';
  END;


  -- TEST 14

  BEGIN
    INSERT INTO audio_quality_reports (
      id, "jobId", result,
      "analyzedSha256",
      "integratedLufs", "engineVersion"
    )
    VALUES (
      gen_random_uuid(), job2_id,
      'TECHNICAL_FAILED',
      hash2, 'NaN'::double precision,
      'qa-fixture'
    );

    RAISE EXCEPTION 'Invalid metric accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_reports_acoustic_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 14 - Invalid acoustic metric refused';
  END;


  INSERT INTO audio_quality_reports (
    id, "jobId", result,
    "analyzedSha256", "engineVersion"
  )
  VALUES (
    report2_id, job2_id,
    'TECHNICAL_FAILED', hash2, 'qa-fixture'
  );


  -- TEST 15

  BEGIN
    INSERT INTO audio_reviews (
      id, "reportId", "reviewerId", decision
    )
    VALUES (
      gen_random_uuid(), report_id,
      uploader, 'APPROVED'
    );

    RAISE EXCEPTION 'Self approval accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_review_self_approval' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 15 - Self approval refused';
  END;


  -- TEST 16

  BEGIN
    INSERT INTO audio_reviews (
      id, "reportId", "reviewerId", decision
    )
    VALUES (
      gen_random_uuid(), report2_id,
      reviewer, 'APPROVED'
    );

    RAISE EXCEPTION 'Technical rejection approved';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_review_technical_guard' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 16 - Technical rejection protected';
  END;


  -- TEST 17

  INSERT INTO audio_reviews (
    id, "reportId", "reviewerId",
    decision, notes
  )
  VALUES (
    review_id, report_id, reviewer,
    'APPROVED', 'QA structural review'
  );

  RAISE NOTICE 'PASS 17 - Valid audio review';


  -- TEST 18

  BEGIN
    UPDATE audio_reviews
    SET decision = 'REJECTED'
    WHERE id = review_id;

    RAISE EXCEPTION 'Review mutation accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_append_only' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 18 - Review mutation refused';
  END;


  -- TEST 19

  BEGIN
    INSERT INTO audio_transcodes (
      id, "reportId", profile,
      codec, container, status, "updatedAt"
    )
    VALUES (
      gen_random_uuid(), report_id, 'standard',
      'aac', 'm4a', 'READY', test_time
    );

    RAISE EXCEPTION 'Incomplete transcode accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'audio_transcodes_ready_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 19 - Incomplete transcode refused';
  END;


  -- TEST 20

  BEGIN
    UPDATE recordings
    SET status = 'PUBLISHED'
    WHERE id = recording_id;

    RAISE EXCEPTION 'Unauthorized publication accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'recordings_publication_lock_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 20 - Publication lock enforced';
  END;


  RAISE NOTICE 'AUDIO_INTEGRITY_20_TESTS_OK';

END;
$$;

ROLLBACK;
