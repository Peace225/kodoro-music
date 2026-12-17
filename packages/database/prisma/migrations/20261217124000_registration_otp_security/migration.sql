BEGIN;

DO $check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'kodoro_registration_owner'
      AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreaterole
      AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls
  ) THEN
    RAISE EXCEPTION 'Dedicated registration owner is absent or privileged unexpectedly';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner
    WHERE p.oid = 'kodoro_auth.register_listener(text,text,text,text,text,text,text)'::regprocedure
      AND r.rolname = 'kodoro_registration_owner' AND p.prosecdef
  ) THEN
    RAISE EXCEPTION 'Unexpected email function owner';
  END IF;
END;
$check$;

-- Only the existing dedicated owner receives permissions on the new tables.
GRANT USAGE ON SCHEMA public, kodoro_auth TO kodoro_registration_owner;
GRANT SELECT, INSERT ON public.auth_otp_challenges, public.auth_registration_grants,
  public.auth_rate_limits TO kodoro_registration_owner;
GRANT UPDATE (status, attempts, "providerReference", "sentAt", "verifiedAt", "consumedAt")
  ON public.auth_otp_challenges TO kodoro_registration_owner;
GRANT UPDATE ("consumedAt") ON public.auth_registration_grants TO kodoro_registration_owner;
GRANT UPDATE ("requestCount", "updatedAt") ON public.auth_rate_limits TO kodoro_registration_owner;
GRANT SELECT ON public.auth_legal_documents TO kodoro_registration_owner;
-- FOR SHARE in the existing registration function requires an UPDATE privilege
-- on at least one column. No exposed function changes legal documents.
GRANT UPDATE (id) ON public.auth_legal_documents TO kodoro_registration_owner;
GRANT INSERT ON public.auth_phone_identities, public.auth_consents TO kodoro_registration_owner;

-- Internal fixed-window atomic rate counter. Not accessible to kodoro_app.
CREATE FUNCTION kodoro_auth.consume_registration_rate(
  p_scope text, p_subject_hash text, p_limit integer,
  p_window_minutes integer, p_now timestamptz
) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_window interval := make_interval(mins => p_window_minutes);
  v_start timestamptz := date_bin(v_window, p_now, '2000-01-01 00:00:00+00'::timestamptz);
  v_count integer;
BEGIN
  INSERT INTO public.auth_rate_limits AS limits
    (id, scope, "subjectHash", "windowStart", "windowEnd", "requestCount", "createdAt", "updatedAt")
  VALUES (gen_random_uuid(), p_scope, p_subject_hash, v_start, v_start + v_window, 1, p_now, p_now)
  ON CONFLICT (scope, "subjectHash", "windowStart") DO UPDATE
  SET "requestCount" = least(limits."requestCount" + 1, p_limit + 1),
      "updatedAt" = p_now
  RETURNING "requestCount" INTO v_count;
  RETURN v_count <= p_limit;
END;
$function$;

CREATE FUNCTION kodoro_auth.request_registration_otp(
  p_challenge_id uuid, p_phone text, p_code_hash text,
  p_key_version integer, p_ip_hash text, p_device_hash text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_now timestamptz;
  v_phone_hash text;
  v_global boolean;
  v_ip boolean;
  v_phone boolean;
  v_device boolean := true;
BEGIN
  IF p_challenge_id IS NULL OR p_phone IS NULL OR p_phone !~ '^[+][1-9][0-9]{1,14}$'
     OR p_code_hash IS NULL OR p_code_hash !~ '^[a-f0-9]{64}$'
     OR p_key_version IS NULL OR p_key_version < 1
     OR p_ip_hash IS NULL OR p_ip_hash !~ '^[a-f0-9]{64}$'
     OR (p_device_hash IS NOT NULL AND p_device_hash !~ '^[a-f0-9]{64}$')
  THEN
    RAISE EXCEPTION 'Invalid OTP request' USING ERRCODE = '22023';
  END IF;

  -- Serialize issuances for the same phone, including when no row exists yet.
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:registration:' || p_phone, 0));
  v_now := clock_timestamp();
  v_phone_hash := encode(sha256(convert_to(p_phone, 'UTF8')), 'hex');

  -- Reject abusive callers before charging the shared SMS budget.
  v_ip := kodoro_auth.consume_registration_rate('reg_request_ip', p_ip_hash, 20, 15, v_now);
  IF NOT v_ip THEN RETURN 'THROTTLED'; END IF;

  IF p_device_hash IS NOT NULL THEN
    v_device := kodoro_auth.consume_registration_rate('reg_request_device', p_device_hash, 10, 15, v_now);
    IF NOT v_device THEN RETURN 'THROTTLED'; END IF;
  END IF;

  v_now := clock_timestamp();

  IF EXISTS (
    SELECT 1 FROM public.auth_otp_challenges
    WHERE "phoneE164" = p_phone AND purpose = 'REGISTRATION'
      AND "resendAfter" > v_now
  ) THEN
    RETURN 'THROTTLED';
  END IF;

  v_phone := kodoro_auth.consume_registration_rate('reg_request_phone', v_phone_hash, 5, 60, v_now);
  IF NOT v_phone THEN RETURN 'THROTTLED'; END IF;

  v_global := kodoro_auth.consume_registration_rate('reg_request_global', repeat('0',64), 120, 15, v_now);
  IF NOT v_global THEN RETURN 'THROTTLED'; END IF;
  v_now := clock_timestamp();

  -- A resend invalidates previous undispatched or unverified codes.
  UPDATE public.auth_otp_challenges SET status = 'SUPERSEDED'
  WHERE "phoneE164" = p_phone AND purpose = 'REGISTRATION'
    AND status IN ('PENDING','SENT');

  INSERT INTO public.auth_otp_challenges
    (id, "phoneE164", purpose, status, "codeHash", "keyVersion", attempts,
     "maxAttempts", "ipHash", "deviceHash", "createdAt", "expiresAt", "resendAfter")
  VALUES (
    p_challenge_id, p_phone, 'REGISTRATION', 'PENDING', p_code_hash, p_key_version, 0,
    5, p_ip_hash, p_device_hash, v_now, v_now + interval '5 minutes', v_now + interval '60 seconds'
  );

  RETURN 'PENDING';
END;
$function$;

CREATE FUNCTION kodoro_auth.mark_registration_otp_delivery(
  p_challenge_id uuid, p_delivered boolean, p_provider_reference text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_challenge record;
  v_now timestamptz;
BEGIN
  IF p_challenge_id IS NULL OR p_delivered IS NULL
     OR char_length(p_provider_reference) > 200
  THEN
    RAISE EXCEPTION 'Invalid OTP delivery data' USING ERRCODE = '22023';
  END IF;
  SELECT id, status::text AS state, "expiresAt" AS expires_at
  INTO v_challenge FROM public.auth_otp_challenges
  WHERE id = p_challenge_id AND purpose = 'REGISTRATION'
  FOR UPDATE;
  IF NOT FOUND THEN RETURN 'INVALID'; END IF;
  IF v_challenge.state <> 'PENDING' THEN RETURN v_challenge.state; END IF;
  v_now := clock_timestamp();

  IF v_challenge.expires_at <= v_now THEN
    UPDATE public.auth_otp_challenges SET status = 'EXPIRED' WHERE id = p_challenge_id;
    RETURN 'EXPIRED';
  END IF;

  IF NOT p_delivered THEN
    UPDATE public.auth_otp_challenges SET status = 'DELIVERY_FAILED' WHERE id = p_challenge_id;
    RETURN 'DELIVERY_FAILED';
  END IF;

  UPDATE public.auth_otp_challenges
  SET status = 'SENT', "sentAt" = v_now, "providerReference" = p_provider_reference
  WHERE id = p_challenge_id;
  RETURN 'SENT';
END;
$function$;

CREATE FUNCTION kodoro_auth.verify_registration_otp(
  p_challenge_id uuid, p_candidate_hash text,
  p_key_version integer, p_grant_hash text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_challenge record;
  v_now timestamptz;
  v_phone_hash text;
  v_attempts integer;
  v_match integer := 0;
  i integer;
BEGIN
  IF p_challenge_id IS NULL
     OR p_candidate_hash IS NULL OR p_candidate_hash !~ '^[a-f0-9]{64}$'
     OR p_key_version IS NULL OR p_key_version < 1
     OR p_grant_hash IS NULL OR p_grant_hash !~ '^[a-f0-9]{64}$'
  THEN
    RAISE EXCEPTION 'Invalid OTP verification data' USING ERRCODE = '22023';
  END IF;

  SELECT id, "phoneE164" AS phone, status::text AS state, "codeHash" AS code_hash,
    "keyVersion" AS key_version, attempts, "maxAttempts" AS max_attempts,
    "expiresAt" AS expires_at, "sentAt" AS sent_at
  INTO v_challenge FROM public.auth_otp_challenges
  WHERE id = p_challenge_id AND purpose = 'REGISTRATION'
  FOR UPDATE;

  IF NOT FOUND THEN RETURN 'INVALID'; END IF;
  IF v_challenge.state = 'LOCKED' THEN RETURN 'LOCKED'; END IF;
  IF v_challenge.state = 'EXPIRED' THEN RETURN 'EXPIRED'; END IF;
  IF v_challenge.state <> 'SENT' OR v_challenge.sent_at IS NULL THEN RETURN 'INVALID'; END IF;

  v_now := clock_timestamp();

  IF v_challenge.expires_at <= v_now THEN
    UPDATE public.auth_otp_challenges SET status = 'EXPIRED' WHERE id = p_challenge_id;
    RETURN 'EXPIRED';
  END IF;

  v_phone_hash := encode(sha256(convert_to(v_challenge.phone, 'UTF8')), 'hex');

  IF v_challenge.attempts >= v_challenge.max_attempts
     OR NOT kodoro_auth.consume_registration_rate('reg_verify_phone', v_phone_hash, 15, 60, v_now)
  THEN
    UPDATE public.auth_otp_challenges SET status = 'LOCKED' WHERE id = p_challenge_id;
    RETURN 'LOCKED';
  END IF;

  v_now := clock_timestamp();
  IF v_challenge.expires_at <= v_now THEN
    UPDATE public.auth_otp_challenges SET status = 'EXPIRED' WHERE id = p_challenge_id;
    RETURN 'EXPIRED';
  END IF;

  -- Examine all 64 characters, without an early exit on mismatch.
  -- The application must calculate both hashes using a keyed HMAC, never a bare OTP hash.
  IF char_length(v_challenge.code_hash) = 64 THEN
    FOR i IN 1..64 LOOP
      v_match := v_match | (ascii(substr(v_challenge.code_hash,i,1)) # ascii(substr(p_candidate_hash,i,1)));
    END LOOP;
  ELSE
    v_match := 1;
  END IF;

  IF v_challenge.key_version <> p_key_version OR v_match <> 0 THEN
    v_attempts := v_challenge.attempts + 1;
    UPDATE public.auth_otp_challenges
    SET attempts = v_attempts,
        status = CASE WHEN v_attempts >= v_challenge.max_attempts
                      THEN 'LOCKED'::public."AuthOtpStatus"
                      ELSE 'SENT'::public."AuthOtpStatus" END
    WHERE id = p_challenge_id;
    IF v_attempts >= v_challenge.max_attempts THEN RETURN 'LOCKED'; END IF;
    RETURN 'INVALID';
  END IF;

  UPDATE public.auth_otp_challenges
  SET status = 'VERIFIED', "verifiedAt" = v_now WHERE id = p_challenge_id;

  INSERT INTO public.auth_registration_grants
    (id, "challengeId", "tokenHash", "createdAt", "expiresAt")
  VALUES (gen_random_uuid(), p_challenge_id, p_grant_hash, v_now, v_now + interval '10 minutes');

  RETURN 'VERIFIED';
END;
$function$;

-- Transfer all new functions to the existing non-login registration role,
-- and open only the four intended entry points to the trusted backend role.
ALTER FUNCTION kodoro_auth.consume_registration_rate(text,text,integer,integer,timestamptz)
  OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.request_registration_otp(uuid,text,text,integer,text,text)
  OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.mark_registration_otp_delivery(uuid,boolean,text)
  OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.verify_registration_otp(uuid,text,integer,text)
  OWNER TO kodoro_registration_owner;

ALTER FUNCTION kodoro_auth.register_listener_by_phone(text,text,text,text,text,uuid,uuid) SECURITY DEFINER;
ALTER FUNCTION kodoro_auth.register_listener_by_phone(text,text,text,text,text,uuid,uuid) OWNER TO kodoro_registration_owner;

REVOKE ALL ON FUNCTION kodoro_auth.consume_registration_rate(text,text,integer,integer,timestamptz) FROM PUBLIC, kodoro_app;
REVOKE ALL ON FUNCTION
  kodoro_auth.request_registration_otp(uuid,text,text,integer,text,text),
  kodoro_auth.mark_registration_otp_delivery(uuid,boolean,text),
  kodoro_auth.verify_registration_otp(uuid,text,integer,text),
  kodoro_auth.register_listener_by_phone(text,text,text,text,text,uuid,uuid)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  kodoro_auth.request_registration_otp(uuid,text,text,integer,text,text),
  kodoro_auth.mark_registration_otp_delivery(uuid,boolean,text),
  kodoro_auth.verify_registration_otp(uuid,text,integer,text),
  kodoro_auth.register_listener_by_phone(text,text,text,text,text,uuid,uuid)
TO kodoro_app;

COMMIT;
