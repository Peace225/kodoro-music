\set ON_ERROR_STOP on

BEGIN;

SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF current_database() <> 'kodoro_music_dev'
     OR current_user <> 'kodoro_dev' THEN
    RAISE EXCEPTION 'Unexpected database target';
  END IF;
END;
$$;

DO $$
DECLARE
  uid UUID := gen_random_uuid();
  aid UUID := gen_random_uuid();
  wid UUID := gen_random_uuid();
  rid UUID := gen_random_uuid();
  gid UUID := gen_random_uuid();
  orphan UUID := gen_random_uuid();
  violated_constraint TEXT;

  suffix TEXT := replace(gen_random_uuid()::text, '-', '');
  test_email TEXT;
  test_username TEXT;

BEGIN

  test_email := 'qa-' || suffix || '@example.invalid';
  test_username := 'qa-' || suffix;

  INSERT INTO users (
    id, email, username, "countryCode", "updatedAt"
  )
  VALUES (
    uid, test_email, test_username, 'CF', now()
  );

  INSERT INTO user_roles ("userId", role)
  VALUES (uid, 'FAN'), (uid, 'ARTIST');

  IF (
    SELECT count(*) FROM user_roles
    WHERE "userId" = uid
  ) <> 2 THEN
    RAISE EXCEPTION 'Multiple roles failed';
  END IF;

  RAISE NOTICE 'PASS 01 - Multiple user roles';

  INSERT INTO artists (
    id, slug, "stageName", "countryCode", "updatedAt"
  )
  VALUES (
    aid, 'qa-' || suffix, 'QA Artist', 'CF', now()
  );

  INSERT INTO artist_members (
    "artistId", "userId", role
  )
  VALUES (aid, uid, 'OWNER');

  INSERT INTO musical_works (
    id, title, "languageCode", "updatedAt"
  )
  VALUES (wid, 'QA Musical Work', 'sg', now());

  INSERT INTO genres (id, slug, name)
  VALUES (
    gid, 'qa-' || suffix, 'QA Genre ' || suffix
  );

  INSERT INTO recordings (
    id, "workId", "genreId", title,
    "durationSeconds", "updatedAt"
  )
  VALUES (
    rid, wid, gid, 'QA Recording', 180, now()
  );

  IF NOT EXISTS (
    SELECT 1 FROM recordings
    WHERE id = rid AND status = 'DRAFT'
  ) THEN
    RAISE EXCEPTION 'Default draft status failed';
  END IF;

  RAISE NOTICE 'PASS 02 - Recording defaults to DRAFT';

  INSERT INTO recording_artists (
    "recordingId", "artistId", role, position
  )
  VALUES (rid, aid, 'PRIMARY', 0);

  INSERT INTO favorites ("userId", "recordingId")
  VALUES (uid, rid);

  RAISE NOTICE 'PASS 03 - Valid relational graph';

  BEGIN
    INSERT INTO users (
      id, email, username, "updatedAt"
    )
    VALUES (
      gen_random_uuid(),
      test_email,
      'duplicate-' || suffix,
      now()
    );

    RAISE EXCEPTION 'Duplicate email accepted';

  EXCEPTION
    WHEN unique_violation THEN
      RAISE NOTICE 'PASS 04 - Duplicate email refused';
  END;

  BEGIN
    INSERT INTO favorites ("userId", "recordingId")
    VALUES (uid, rid);

    RAISE EXCEPTION 'Duplicate favorite accepted';

  EXCEPTION
    WHEN unique_violation THEN
      RAISE NOTICE 'PASS 05 - Duplicate favorite refused';
  END;

  BEGIN
    INSERT INTO user_roles ("userId", role)
    VALUES (orphan, 'FAN');

    RAISE EXCEPTION 'Orphan role accepted';

  EXCEPTION
    WHEN foreign_key_violation THEN
      RAISE NOTICE 'PASS 06 - Orphan role refused';
  END;

  BEGIN
    UPDATE recordings
    SET "durationSeconds" = -1
    WHERE id = rid;

    RAISE EXCEPTION 'Negative duration accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 07 - Negative duration refused';
  END;

  BEGIN
    UPDATE recordings
    SET "durationSeconds" = 0
    WHERE id = rid;

    RAISE EXCEPTION 'Zero duration accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 08 - Zero duration refused';
  END;

  BEGIN
    UPDATE recordings
    SET isrc = 'INVALID'
    WHERE id = rid;

    RAISE EXCEPTION 'Invalid ISRC accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 09 - Invalid ISRC refused';
  END;

  BEGIN
    UPDATE users
    SET "countryCode" = 'cf'
    WHERE id = uid;

    RAISE EXCEPTION 'Invalid country code accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 10 - Invalid country code refused';
  END;

  BEGIN
    UPDATE users
    SET email = upper(test_email)
    WHERE id = uid;

    RAISE EXCEPTION 'Non-normalized email accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 11 - Non-normalized email refused';
  END;

  BEGIN
    UPDATE users
    SET username = upper(test_username)
    WHERE id = uid;

    RAISE EXCEPTION 'Non-normalized username accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 12 - Non-normalized username refused';
  END;

  BEGIN
    UPDATE musical_works
    SET title = '   '
    WHERE id = wid;

    RAISE EXCEPTION 'Empty title accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 13 - Empty work title refused';
  END;

  BEGIN
    UPDATE recording_artists
    SET position = -1
    WHERE "recordingId" = rid AND "artistId" = aid;

    RAISE EXCEPTION 'Negative position accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 14 - Negative position refused';
  END;

  BEGIN
    UPDATE recordings
    SET status = 'PUBLISHED'
    WHERE id = rid;

    RAISE EXCEPTION 'Unauthorized publication accepted';

  EXCEPTION
    WHEN check_violation THEN
      RAISE NOTICE 'PASS 15 - Publication lock enforced';
  END;

  BEGIN
    DELETE FROM musical_works WHERE id = wid;

    RAISE EXCEPTION 'Referenced work deleted';

  EXCEPTION
    WHEN restrict_violation OR foreign_key_violation THEN
      GET STACKED DIAGNOSTICS
        violated_constraint = CONSTRAINT_NAME;

      IF violated_constraint IS DISTINCT FROM
         'recordings_workId_fkey' THEN
        RAISE;
      END IF;

      RAISE NOTICE 'PASS 16 - Referenced work protected';
  END;

  BEGIN
    DELETE FROM artists WHERE id = aid;

    RAISE EXCEPTION 'Referenced artist deleted';

  EXCEPTION
    WHEN restrict_violation OR foreign_key_violation THEN
      GET STACKED DIAGNOSTICS
        violated_constraint = CONSTRAINT_NAME;

      IF violated_constraint IS DISTINCT FROM
         'recording_artists_artistId_fkey' THEN
        RAISE;
      END IF;

      RAISE NOTICE 'PASS 17 - Referenced artist protected';
  END;

  DELETE FROM genres WHERE id = gid;

  IF NOT EXISTS (
    SELECT 1 FROM recordings
    WHERE id = rid AND "genreId" IS NULL
  ) THEN
    RAISE EXCEPTION 'Genre SET NULL failed';
  END IF;

  RAISE NOTICE 'PASS 18 - Genre deletion SET NULL';

  DELETE FROM recordings WHERE id = rid;

  IF EXISTS (
    SELECT 1 FROM favorites WHERE "recordingId" = rid
  ) OR EXISTS (
    SELECT 1 FROM recording_artists
    WHERE "recordingId" = rid
  ) THEN
    RAISE EXCEPTION 'Recording cascade failed';
  END IF;

  RAISE NOTICE 'PASS 19 - Recording deletion cascade';

  DELETE FROM users WHERE id = uid;

  IF EXISTS (
    SELECT 1 FROM user_roles WHERE "userId" = uid
  ) OR EXISTS (
    SELECT 1 FROM artist_members WHERE "userId" = uid
  ) THEN
    RAISE EXCEPTION 'User cascade failed';
  END IF;

  RAISE NOTICE 'PASS 20 - User deletion cascade';

  RAISE NOTICE 'MUSIC_CORE_INTEGRITY_20_TESTS_OK';

END;
$$;

ROLLBACK;
