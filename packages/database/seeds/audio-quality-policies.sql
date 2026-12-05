
BEGIN;

DO $$
BEGIN
  IF current_database() <> 'kodoro_music_dev'
     OR current_user <> 'kodoro_dev' THEN
    RAISE EXCEPTION 'Unexpected database target';
  END IF;
END;
$$;

INSERT INTO public.audio_quality_policies (
  id,
  code,
  version,
  category,
  "allowedFormats",
  "minSampleRate",
  "minBitDepth",
  "minMp3Bitrate",
  "maxSizeBytes",
  "maxDurationSeconds",
  "targetLufs",
  "maxTruePeakDbtp",
  "silenceThresholdDb",
  "silenceDurationSec",
  "allowMono",
  "requiresManualReview",
  "isActive"
)
VALUES
(
  gen_random_uuid(),
  'KODORO_STUDIO',
  1,
  'STUDIO',
  ARRAY['wav', 'flac', 'mp3'],
  44100,
  16,
  320000,
  500000000,
  3600,
  -14,
  -1,
  -50,
  3,
  false,
  true,
  true
),
(
  gen_random_uuid(),
  'KODORO_HERITAGE',
  1,
  'HERITAGE',
  ARRAY['wav', 'flac', 'mp3'],
  8000,
  8,
  64000,
  500000000,
  3600,
  -14,
  -1,
  -50,
  5,
  true,
  true,
  true
)
ON CONFLICT (code, version) DO NOTHING;

DO $$
BEGIN

  IF (
    SELECT count(*)
    FROM public.audio_quality_policies
    WHERE "isActive" = true
      AND "requiresManualReview" = true
      AND version = 1
      AND (
        (code = 'KODORO_STUDIO' AND category = 'STUDIO')
        OR
        (code = 'KODORO_HERITAGE' AND category = 'HERITAGE')
      )
  ) <> 2 THEN

    RAISE EXCEPTION 'Audio policy initialization failed';

  END IF;

  RAISE NOTICE 'AUDIO_QUALITY_POLICIES_INITIALIZED';

END;
$$;

COMMIT;
