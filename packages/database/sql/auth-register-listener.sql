BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
  IF current_database() <> 'kodoro_music_dev'
     OR current_user <> 'kodoro_dev' THEN
    RAISE EXCEPTION 'Unexpected database environment';
  END IF;
END;
$$;

CREATE ROLE kodoro_registration_owner
NOLOGIN
NOSUPERUSER
NOCREATEDB
NOCREATEROLE
NOINHERIT
NOREPLICATION
NOBYPASSRLS;

CREATE SCHEMA kodoro_auth
AUTHORIZATION kodoro_registration_owner;

REVOKE ALL ON SCHEMA kodoro_auth FROM PUBLIC;

GRANT USAGE ON SCHEMA public
TO kodoro_registration_owner;

GRANT INSERT ON TABLE
  public.users,
  public.auth_credentials,
  public.user_roles,
  public.listener_profiles,
  public.auth_tokens,
  public.audit_logs
TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.register_listener(
  p_email text,
  p_username text,
  p_display_name text,
  p_country_code text,
  p_password_hash text,
  p_token_hash text,
  p_terms_version text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_user_id uuid := gen_random_uuid();
  v_now timestamptz := clock_timestamp();
BEGIN

  IF p_email IS NULL
     OR char_length(p_email) NOT BETWEEN 3 AND 320
     OR p_email <> lower(btrim(p_email))
     OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  THEN
    RAISE EXCEPTION 'Invalid email'
      USING ERRCODE = '22023';
  END IF;

  IF p_username IS NULL
     OR p_username !~ '^[a-z0-9_.-]{3,50}$'
  THEN
    RAISE EXCEPTION 'Invalid username'
      USING ERRCODE = '22023';
  END IF;

  IF p_display_name IS NULL
     OR char_length(btrim(p_display_name))
        NOT BETWEEN 1 AND 120
  THEN
    RAISE EXCEPTION 'Invalid display name'
      USING ERRCODE = '22023';
  END IF;

  IF p_country_code IS NULL
     OR p_country_code !~ '^[A-Z]{2}$'
  THEN
    RAISE EXCEPTION 'Invalid country code'
      USING ERRCODE = '22023';
  END IF;

  IF p_password_hash IS NULL
     OR p_password_hash NOT LIKE '$argon2id$%'
     OR char_length(p_password_hash)
        NOT BETWEEN 60 AND 512
  THEN
    RAISE EXCEPTION 'Invalid password hash'
      USING ERRCODE = '22023';
  END IF;

  IF p_token_hash IS NULL
     OR p_token_hash !~ '^[a-f0-9]{64}$'
  THEN
    RAISE EXCEPTION 'Invalid verification token hash'
      USING ERRCODE = '22023';
  END IF;

  IF p_terms_version IS NULL
     OR char_length(btrim(p_terms_version))
        NOT BETWEEN 1 AND 80
  THEN
    RAISE EXCEPTION 'Invalid terms version'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.users (
    id,
    email,
    username,
    "displayName",
    "countryCode",
    status,
    "createdAt",
    "updatedAt"
  )
  VALUES (
    v_user_id,
    p_email,
    p_username,
    btrim(p_display_name),
    p_country_code,
    'ACTIVE',
    v_now,
    v_now
  );

  INSERT INTO public.auth_credentials (
    "userId",
    "passwordHash",
    "passwordChangedAt",
    "createdAt",
    "updatedAt"
  )
  VALUES (
    v_user_id,
    p_password_hash,
    v_now,
    v_now,
    v_now
  );

  INSERT INTO public.user_roles (
    "userId",
    role,
    "createdAt"
  )
  VALUES (
    v_user_id,
    'FAN',
    v_now
  );

  INSERT INTO public.listener_profiles (
    "userId",
    "preferredLanguage",
    "isPublic",
    "createdAt",
    "updatedAt"
  )
  VALUES (
    v_user_id,
    'fr',
    false,
    v_now,
    v_now
  );

  INSERT INTO public.auth_tokens (
    id,
    "userId",
    "tokenHash",
    purpose,
    "expiresAt",
    "createdAt"
  )
  VALUES (
    gen_random_uuid(),
    v_user_id,
    p_token_hash,
    'EMAIL_VERIFICATION',
    v_now + interval '24 hours',
    v_now
  );

  INSERT INTO public.audit_logs (
    id,
    "actorId",
    action,
    "resourceType",
    "resourceId",
    metadata,
    "createdAt"
  )
  VALUES (
    gen_random_uuid(),
    v_user_id,
    'AUTH_REGISTERED',
    'USER',
    v_user_id::text,
    jsonb_build_object(
      'accountType', 'FAN',
      'termsVersion', p_terms_version,
      'termsAcceptedAt', v_now,
      'emailVerificationPending', true
    ),
    v_now
  );

  RETURN v_user_id;
END;
$$;

ALTER FUNCTION kodoro_auth.register_listener(
  text, text, text, text, text, text, text
)
OWNER TO kodoro_registration_owner;

REVOKE ALL ON FUNCTION kodoro_auth.register_listener(
  text, text, text, text, text, text, text
)
FROM PUBLIC;

GRANT USAGE ON SCHEMA kodoro_auth TO kodoro_app;

GRANT EXECUTE ON FUNCTION kodoro_auth.register_listener(
  text, text, text, text, text, text, text
)
TO kodoro_app;

COMMIT;
