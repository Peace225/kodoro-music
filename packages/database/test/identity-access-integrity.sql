\set ON_ERROR_STOP on

BEGIN;

SET LOCAL statement_timeout = '20s';
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = public, pg_catalog;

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
  staff_id UUID := gen_random_uuid();
  artist_id UUID := gen_random_uuid();
  org_id UUID := gen_random_uuid();
  permission_id UUID := gen_random_uuid();
  session_id UUID := gen_random_uuid();
  token_id UUID := gen_random_uuid();
  factor_id UUID := gen_random_uuid();
  recovery_id UUID := gen_random_uuid();

  suffix TEXT := replace(gen_random_uuid()::text, '-', '');
  violated TEXT;
  test_time TIMESTAMPTZ := now();

BEGIN

  INSERT INTO users (
    id, email, username, "updatedAt"
  )
  VALUES
    (
      uid,
      'qa-' || suffix || '@example.invalid',
      'qa-' || suffix,
      test_time
    ),
    (
      staff_id,
      'staff-' || suffix || '@example.invalid',
      'staff-' || suffix,
      test_time
    );

  RAISE NOTICE 'PASS 01 - User identities';

  INSERT INTO user_roles ("userId", role)
  VALUES
    (uid, 'FAN'),
    (uid, 'ARTIST'),
    (uid, 'PRODUCER'),
    (uid, 'SONGWRITER'),
    (staff_id, 'ADMIN');

  IF (
    SELECT count(*) FROM user_roles
    WHERE "userId" = uid
  ) <> 4 THEN
    RAISE EXCEPTION 'Multiple roles failed';
  END IF;

  RAISE NOTICE 'PASS 02 - Multiple business roles';

  INSERT INTO listener_profiles (
    "userId", "updatedAt"
  )
  VALUES (uid, test_time);

  IF NOT EXISTS (
    SELECT 1 FROM listener_profiles
    WHERE "userId" = uid
      AND "isPublic" = false
  ) THEN
    RAISE EXCEPTION 'Listener privacy default failed';
  END IF;

  RAISE NOTICE 'PASS 03 - Listener profile';

  INSERT INTO artists (
    id, slug, "stageName", "updatedAt"
  )
  VALUES (
    artist_id, 'qa-' || suffix,
    'QA Artist', test_time
  );

  INSERT INTO artist_members (
    "artistId", "userId", role
  )
  VALUES (artist_id, uid, 'OWNER');

  RAISE NOTICE 'PASS 04 - Artist ownership';

  INSERT INTO professional_profiles (
    "userId",
    "professionalName",
    "yearsOfExperience",
    "updatedAt"
  )
  VALUES (
    uid, 'QA Professional', 5, test_time
  );

  RAISE NOTICE 'PASS 05 - Professional profile';

  INSERT INTO staff_profiles (
    "userId", "employeeRef",
    department, "jobTitle", "updatedAt"
  )
  VALUES (
    staff_id, 'qa-' || suffix,
    'Administration', 'QA Admin', test_time
  );

  IF NOT EXISTS (
    SELECT 1 FROM staff_profiles
    WHERE "userId" = staff_id
      AND "isActive" = false
  ) THEN
    RAISE EXCEPTION 'Staff activation default failed';
  END IF;

  RAISE NOTICE 'PASS 06 - Staff inactive by default';

  INSERT INTO organizations (
    id, slug, "legalName", "displayName",
    type, "countryCode", "updatedAt"
  )
  VALUES (
    org_id, 'qa-' || suffix,
    'QA Record Label', 'QA Label',
    'RECORD_LABEL', 'CF', test_time
  );

  RAISE NOTICE 'PASS 07 - Music organization';

  INSERT INTO organization_members (
    "organizationId", "userId",
    role, "updatedAt"
  )
  VALUES (
    org_id, uid, 'OWNER', test_time
  );

  IF NOT EXISTS (
    SELECT 1 FROM organization_members
    WHERE "organizationId" = org_id
      AND "userId" = uid
      AND status = 'INVITED'
  ) THEN
    RAISE EXCEPTION 'Membership default failed';
  END IF;

  RAISE NOTICE 'PASS 08 - Organization membership';

  INSERT INTO permissions (
    id, code, module
  )
  VALUES (
    permission_id,
    'qa.catalog.' || suffix,
    'qa'
  );

  INSERT INTO role_permissions (
    role, "permissionId"
  )
  VALUES ('ARTIST', permission_id);

  RAISE NOTICE 'PASS 09 - Role permission';

  -- Format fixture only: not a real password hash.
  INSERT INTO auth_credentials (
    "userId", "passwordHash", "updatedAt"
  )
  VALUES (
    uid,
    '$argon2id$' || repeat('a', 80),
    test_time
  );

  RAISE NOTICE 'PASS 10 - Credential storage format';

  BEGIN
    UPDATE auth_credentials
    SET "passwordHash" = 'plaintext-test'
    WHERE "userId" = uid;

    RAISE EXCEPTION 'Plaintext password accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_credentials_password_hash_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 11 - Plaintext password refused';
  END;

  INSERT INTO auth_sessions (
    id, "userId", "refreshTokenHash",
    "familyId", "expiresAt"
  )
  VALUES (
    session_id, uid,
    repeat('a', 64),
    gen_random_uuid(),
    test_time + interval '7 days'
  );

  RAISE NOTICE 'PASS 12 - Session creation';

  BEGIN
    UPDATE auth_sessions
    SET "expiresAt" = test_time - interval '1 day'
    WHERE id = session_id;

    RAISE EXCEPTION 'Invalid session expiration accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_sessions_expiration_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 13 - Invalid session expiration refused';
  END;

  BEGIN
    UPDATE auth_sessions
    SET "refreshTokenHash" = 'invalid-token'
    WHERE id = session_id;

    RAISE EXCEPTION 'Invalid refresh hash accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_sessions_refresh_hash_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 14 - Invalid refresh hash refused';
  END;

  INSERT INTO auth_tokens (
    id, "userId", "tokenHash",
    purpose, "expiresAt"
  )
  VALUES (
    token_id, uid,
    repeat('b', 64),
    'EMAIL_VERIFICATION',
    test_time + interval '1 hour'
  );

  RAISE NOTICE 'PASS 15 - Email verification token';

  BEGIN
    UPDATE auth_tokens
    SET "consumedAt" = "expiresAt" + interval '1 second'
    WHERE id = token_id;

    RAISE EXCEPTION 'Expired token consumption accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_tokens_consumption_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 16 - Invalid token consumption refused';
  END;

  -- Structural fixture only, not actual encrypted data.
  INSERT INTO auth_mfa_factors (
    id, "userId", "secretCiphertext",
    "keyVersion"
  )
  VALUES (
    factor_id, staff_id,
    'qa-ciphertext-fixture', 1
  );

  RAISE NOTICE 'PASS 17 - MFA factor storage';

  BEGIN
    UPDATE auth_mfa_factors
    SET "keyVersion" = 0
    WHERE id = factor_id;

    RAISE EXCEPTION 'Invalid MFA key version accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_mfa_key_version_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 18 - Invalid MFA key version refused';
  END;

  BEGIN
    UPDATE auth_mfa_factors
    SET "lastUsedStep" = -1
    WHERE id = factor_id;

    RAISE EXCEPTION 'Invalid MFA step accepted';

  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_mfa_replay_step_check' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 19 - Invalid MFA step refused';
  END;

  INSERT INTO auth_recovery_codes (
    id, "userId", "codeHash"
  )
  VALUES (
    recovery_id, staff_id,
    repeat('c', 64)
  );

  RAISE NOTICE 'PASS 20 - Recovery code storage';

  BEGIN
    INSERT INTO auth_recovery_codes (
      id, "userId", "codeHash"
    )
    VALUES (
      gen_random_uuid(), staff_id,
      repeat('c', 64)
    );

    RAISE EXCEPTION 'Duplicate recovery code accepted';

  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;

    IF violated IS DISTINCT FROM
      'auth_recovery_codes_codeHash_key' THEN
      RAISE;
    END IF;

    RAISE NOTICE 'PASS 21 - Duplicate recovery code refused';
  END;

  INSERT INTO auth_login_attempts (
    id, "userId", success, "reasonCode"
  )
  VALUES (
    gen_random_uuid(), uid, false, 'QA_TEST'
  );

  RAISE NOTICE 'PASS 22 - Login attempt journal';

  INSERT INTO audit_logs (
    id, "actorId", action, "resourceType"
  )
  VALUES (
    gen_random_uuid(), staff_id,
    'qa.test', 'user'
  );

  RAISE NOTICE 'PASS 23 - Administrative audit';

  DELETE FROM users WHERE id = uid;

  IF EXISTS (
    SELECT 1 FROM auth_credentials WHERE "userId" = uid
  ) OR EXISTS (
    SELECT 1 FROM auth_sessions WHERE "userId" = uid
  ) OR EXISTS (
    SELECT 1 FROM auth_tokens WHERE "userId" = uid
  ) OR EXISTS (
    SELECT 1 FROM organization_members WHERE "userId" = uid
  ) THEN
    RAISE EXCEPTION 'User authentication cascade failed';
  END IF;

  RAISE NOTICE 'PASS 24 - Authentication cascade';

  DELETE FROM users WHERE id = staff_id;

  IF EXISTS (
    SELECT 1 FROM auth_mfa_factors
    WHERE "userId" = staff_id
  ) OR EXISTS (
    SELECT 1 FROM auth_recovery_codes
    WHERE "userId" = staff_id
  ) THEN
    RAISE EXCEPTION 'MFA cleanup failed';
  END IF;

  RAISE NOTICE 'PASS 25 - MFA cascade';

  RAISE NOTICE 'IDENTITY_ACCESS_25_TESTS_OK';

END;
$$;

ROLLBACK;
