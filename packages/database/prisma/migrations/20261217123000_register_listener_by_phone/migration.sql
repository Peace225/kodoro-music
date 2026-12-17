BEGIN;

CREATE FUNCTION kodoro_auth.register_listener_by_phone(
  p_grant_hash text,
  p_username text,
  p_display_name text,
  p_country_code text,
  p_password_hash text,
  p_terms_document_id uuid,
  p_privacy_document_id uuid
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_user_id uuid := gen_random_uuid();
  v_auth record;
  v_now timestamptz;
  v_terms_version text;
BEGIN
  IF p_grant_hash IS NULL OR p_grant_hash !~ '^[a-f0-9]{64}$'
     OR p_username IS NULL OR p_username !~ '^[a-z0-9_.-]{3,50}$'
     OR p_display_name IS NULL OR char_length(btrim(p_display_name)) NOT BETWEEN 1 AND 120
     OR p_country_code IS NULL OR p_country_code !~ '^[A-Z]{2}$'
     OR p_password_hash IS NULL OR p_password_hash NOT LIKE '$argon2id$%'
     OR char_length(p_password_hash) NOT BETWEEN 60 AND 512
  THEN
    RAISE EXCEPTION 'Invalid registration data' USING ERRCODE = '22023';
  END IF;

  SELECT g.id AS grant_id, g."expiresAt" AS grant_expires,
         g."consumedAt" AS grant_consumed, g."revokedAt" AS grant_revoked,
         g."createdAt" AS grant_created,
         c.id AS challenge_id, c."phoneE164" AS phone,
         c.purpose::text AS purpose, c.status::text AS status,
         c."createdAt" AS challenge_created, c."expiresAt" AS challenge_expires,
         c."verifiedAt" AS verified_at, c."consumedAt" AS challenge_consumed
  INTO v_auth
  FROM public.auth_registration_grants AS g
  JOIN public.auth_otp_challenges AS c ON c.id = g."challengeId"
  WHERE g."tokenHash" = p_grant_hash
  FOR UPDATE OF g, c;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid registration grant' USING ERRCODE = '22023';
  END IF;

  v_now := clock_timestamp();

  IF v_auth.grant_consumed IS NOT NULL OR v_auth.grant_revoked IS NOT NULL
     OR v_auth.grant_expires <= v_now OR v_auth.grant_created > v_now
     OR v_auth.purpose <> 'REGISTRATION' OR v_auth.status <> 'VERIFIED'
     OR v_auth.challenge_consumed IS NOT NULL
     OR v_auth.verified_at IS NULL OR v_auth.verified_at > v_now
     OR v_auth.verified_at < v_auth.challenge_created
     OR v_auth.verified_at > v_auth.challenge_expires
     OR v_auth.verified_at > v_auth.grant_created
     OR v_auth.phone !~ '^[+][1-9][0-9]{1,14}$'
  THEN
    RAISE EXCEPTION 'Invalid registration grant' USING ERRCODE = '22023';
  END IF;

  SELECT version INTO v_terms_version
  FROM public.auth_legal_documents
  WHERE id = p_terms_document_id
    AND type = 'TERMS_OF_SERVICE'
    AND "isActive" = true AND "publishedAt" <= v_now
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid legal documents' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.auth_legal_documents
  WHERE id = p_privacy_document_id
    AND type = 'PRIVACY_POLICY'
    AND "isActive" = true AND "publishedAt" <= v_now
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid legal documents' USING ERRCODE = '22023';
  END IF;

  v_now := clock_timestamp();
  IF v_auth.grant_expires <= v_now THEN
    RAISE EXCEPTION 'Invalid registration grant' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.users
    (id, email, username, "displayName", "countryCode", status, "createdAt", "updatedAt")
  VALUES
    (v_user_id, NULL, p_username, btrim(p_display_name), p_country_code, 'ACTIVE', v_now, v_now);

  INSERT INTO public.auth_credentials
    ("userId", "passwordHash", "passwordChangedAt", "createdAt", "updatedAt")
  VALUES (v_user_id, p_password_hash, v_now, v_now, v_now);

  INSERT INTO public.user_roles ("userId", role, "createdAt")
  VALUES (v_user_id, 'FAN', v_now);

  INSERT INTO public.listener_profiles
    ("userId", "preferredLanguage", "isPublic", "createdAt", "updatedAt")
  VALUES (v_user_id, 'fr', false, v_now, v_now);

  INSERT INTO public.auth_phone_identities
    ("userId", "phoneE164", "verifiedAt", "createdAt", "updatedAt")
  VALUES (v_user_id, v_auth.phone, v_auth.verified_at, v_now, v_now);

  INSERT INTO public.auth_consents (id, "userId", "documentId", "acceptedAt")
  VALUES (gen_random_uuid(), v_user_id, p_terms_document_id, v_now),
         (gen_random_uuid(), v_user_id, p_privacy_document_id, v_now);

  UPDATE public.auth_registration_grants
  SET "consumedAt" = v_now WHERE id = v_auth.grant_id;

  UPDATE public.auth_otp_challenges
  SET "consumedAt" = v_now WHERE id = v_auth.challenge_id;

  INSERT INTO public.audit_logs
    (id, "actorId", action, "resourceType", "resourceId", metadata, "createdAt")
  VALUES (
    gen_random_uuid(), v_user_id, 'AUTH_REGISTERED', 'USER', v_user_id::text,
    jsonb_build_object(
      'accountType', 'FAN',
      'registrationMethod', 'PHONE',
      'termsVersion', v_terms_version,
      'termsAcceptedAt', v_now,
      'termsDocumentId', p_terms_document_id,
      'privacyDocumentId', p_privacy_document_id,
      'emailVerificationPending', false
    ), v_now
  );

  RETURN v_user_id;
END;
$function$;

-- Preserve the existing privilege boundary until the OTP services and dedicated
-- function-owner privileges have been designed and tested.
REVOKE ALL ON FUNCTION kodoro_auth.register_listener_by_phone(text,text,text,text,text,uuid,uuid)
FROM PUBLIC, kodoro_app;

COMMIT;
