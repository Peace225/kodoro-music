\set ON_ERROR_STOP on

BEGIN;

SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = public, pg_catalog;

DO $$
DECLARE
  v_id uuid;
  v_total integer;
  v_hash text := current_setting('kodoro.qa_password_hash');
  v_token text := repeat('a', 64);
BEGIN

  IF current_database() <> 'kodoro_music_dev'
     OR current_user <> 'kodoro_dev' THEN
    RAISE EXCEPTION 'Unexpected test environment';
  END IF;

  -- TEST 01

  SET LOCAL ROLE kodoro_app;

  v_id := kodoro_auth.register_listener(
    'listener-qa@example.invalid',
    'listener-qa',
    'Kodoro QA Listener',
    'CF',
    v_hash,
    v_token,
    'QA-TERMS-V1'
  );

  RESET ROLE;

  IF v_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.users WHERE id = v_id
  ) THEN
    RAISE EXCEPTION 'Registration failed';
  END IF;

  RAISE NOTICE 'PASS 01 - Valid registration';

  -- TEST 02

  IF (
    SELECT count(*)
    FROM public.user_roles
    WHERE "userId" = v_id
  ) <> 1 OR NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE "userId" = v_id
      AND role = 'FAN'
  ) THEN
    RAISE EXCEPTION 'Unexpected user roles';
  END IF;

  RAISE NOTICE 'PASS 02 - FAN role only';

  -- TEST 03

  IF NOT EXISTS (
    SELECT 1 FROM public.listener_profiles
    WHERE "userId" = v_id
      AND "isPublic" = false
      AND "preferredLanguage" = 'fr'
  ) THEN
    RAISE EXCEPTION 'Listener profile missing';
  END IF;

  RAISE NOTICE 'PASS 03 - Listener profile created';

  -- TEST 04

  IF NOT EXISTS (
    SELECT 1 FROM public.auth_credentials
    WHERE "userId" = v_id
      AND "passwordHash" = v_hash
  ) THEN
    RAISE EXCEPTION 'Credential missing';
  END IF;

  RAISE NOTICE 'PASS 04 - Password hash stored';

  -- TEST 05

  IF NOT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = v_id
      AND "emailVerifiedAt" IS NULL
  ) THEN
    RAISE EXCEPTION 'Unexpected email verification';
  END IF;

  RAISE NOTICE 'PASS 05 - Email remains unverified';

  -- TEST 06

  IF NOT EXISTS (
    SELECT 1 FROM public.auth_tokens
    WHERE "userId" = v_id
      AND "tokenHash" = v_token
      AND purpose = 'EMAIL_VERIFICATION'
      AND "consumedAt" IS NULL
      AND "expiresAt" > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Verification token missing';
  END IF;

  RAISE NOTICE 'PASS 06 - Verification token created';

  -- TEST 07

  IF NOT EXISTS (
    SELECT 1 FROM public.audit_logs
    WHERE "actorId" = v_id
      AND action = 'AUTH_REGISTERED'
      AND metadata->>'termsVersion' = 'QA-TERMS-V1'
  ) THEN
    RAISE EXCEPTION 'Audit log missing';
  END IF;

  RAISE NOTICE 'PASS 07 - Audit log created';

  -- TEST 08

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'listener-qa@example.invalid',
      'duplicate-email-qa',
      'Duplicate email',
      'CF',
      v_hash,
      repeat('b', 64),
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Duplicate email accepted';

  EXCEPTION WHEN unique_violation THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 08 - Duplicate email refused';

  END;

  -- TEST 09

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'duplicate-name@example.invalid',
      'listener-qa',
      'Duplicate username',
      'CF',
      v_hash,
      repeat('b', 64),
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Duplicate username accepted';

  EXCEPTION WHEN unique_violation THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 09 - Duplicate username refused';

  END;

  -- TEST 10

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'invalid-email',
      'invalid-email-qa',
      'Invalid email',
      'CF',
      v_hash,
      repeat('c', 64),
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Invalid email accepted';

  EXCEPTION WHEN invalid_parameter_value THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 10 - Invalid email refused';

  END;

  -- TEST 11

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'invalid-name@example.invalid',
      'INVALID NAME',
      'Invalid username',
      'CF',
      v_hash,
      repeat('d', 64),
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Invalid username accepted';

  EXCEPTION WHEN invalid_parameter_value THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 11 - Invalid username refused';

  END;

  -- TEST 12

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'invalid-country@example.invalid',
      'invalid-country-qa',
      'Invalid country',
      'CENTRAL AFRICA',
      v_hash,
      repeat('e', 64),
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Malformed country accepted';

  EXCEPTION WHEN invalid_parameter_value THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 12 - Malformed country refused';

  END;

  -- TEST 13

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'invalid-password@example.invalid',
      'invalid-password-qa',
      'Invalid password hash',
      'CF',
      'plaintext-password',
      repeat('f', 64),
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Plaintext password accepted';

  EXCEPTION WHEN invalid_parameter_value THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 13 - Plaintext password refused';

  END;

  -- TEST 14

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'invalid-token@example.invalid',
      'invalid-token-qa',
      'Invalid token',
      'CF',
      v_hash,
      'not-a-valid-hash',
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Invalid token accepted';

  EXCEPTION WHEN invalid_parameter_value THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 14 - Invalid token refused';

  END;

  -- TEST 15

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'invalid-terms@example.invalid',
      'invalid-terms-qa',
      'Invalid terms',
      'CF',
      v_hash,
      repeat('1', 64),
      ''
    );

    RAISE EXCEPTION 'Empty terms version accepted';

  EXCEPTION WHEN invalid_parameter_value THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 15 - Empty terms refused';

  END;

  -- TEST 16

  IF has_table_privilege(
    'kodoro_app',
    'public.users',
    'INSERT'
  ) THEN
    RAISE EXCEPTION 'Unsafe direct insert';
  END IF;

  BEGIN

    SET LOCAL ROLE kodoro_app;

    INSERT INTO public.users (
      id, email, username, "updatedAt"
    )
    VALUES (
      gen_random_uuid(),
      'direct-insert@example.invalid',
      'direct-insert-qa',
      clock_timestamp()
    );

    RAISE EXCEPTION 'Direct insert accepted';

  EXCEPTION WHEN insufficient_privilege THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 16 - Direct insertion refused';

  END;

  -- TEST 17

  BEGIN

    SET LOCAL ROLE kodoro_app;

    INSERT INTO public.user_roles (
      "userId", role
    )
    VALUES (v_id, 'ADMIN');

    RAISE EXCEPTION 'Privilege escalation accepted';

  EXCEPTION WHEN insufficient_privilege THEN

    RESET ROLE;

    RAISE NOTICE 'PASS 17 - ADMIN escalation refused';

  END;

  -- TEST 18
  -- A duplicate token causes a late transaction failure.

  BEGIN

    SET LOCAL ROLE kodoro_app;

    PERFORM kodoro_auth.register_listener(
      'atomic-rollback@example.invalid',
      'atomic-rollback-qa',
      'Atomic rollback',
      'CF',
      v_hash,
      v_token,
      'QA-TERMS-V1'
    );

    RAISE EXCEPTION 'Duplicate token accepted';

  EXCEPTION WHEN unique_violation THEN

    RESET ROLE;

    IF EXISTS (
      SELECT 1 FROM public.users
      WHERE email = 'atomic-rollback@example.invalid'
    ) THEN
      RAISE EXCEPTION 'Partial registration detected';
    END IF;

    RAISE NOTICE 'PASS 18 - Atomic rollback confirmed';

  END;

  -- TEST 19

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL aclexplode(
      coalesce(p.proacl, acldefault('f', p.proowner))
    ) a
    WHERE n.nspname = 'kodoro_auth'
      AND p.proname = 'register_listener'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'PUBLIC execution allowed';
  END IF;

  RAISE NOTICE 'PASS 19 - PUBLIC execution denied';

  -- TEST 20

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'recordings_publication_lock_check'
      AND conrelid = 'public.recordings'::regclass
      AND convalidated
  ) THEN
    RAISE EXCEPTION 'Publication lock missing';
  END IF;

  IF has_table_privilege(
    'kodoro_app', 'public.recordings', 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'Unsafe recording update privilege';
  END IF;

  RAISE NOTICE 'PASS 20 - Publication lock preserved';

  SELECT count(*) INTO v_total FROM public.users;

  IF v_total <> 1 THEN
    RAISE EXCEPTION 'Unexpected test user count';
  END IF;

  RAISE NOTICE 'AUTH_REGISTRATION_20_TESTS_OK';

END;
$$;

ROLLBACK;
