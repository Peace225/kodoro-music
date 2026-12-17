BEGIN;

DO $check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname='kodoro_registration_owner'
      AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreaterole
      AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls
  ) THEN RAISE EXCEPTION 'Unexpected registration owner'; END IF;
  IF has_table_privilege('kodoro_app','public.auth_sessions','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
     OR has_any_column_privilege('kodoro_app','public.auth_sessions','SELECT,INSERT,UPDATE')
  THEN RAISE EXCEPTION 'Unexpected direct access to sessions'; END IF;
END;
$check$;

-- No new table, no mandatory profile fields, no anonymous database writes.
GRANT SELECT (id, username, email, status) ON public.users TO kodoro_registration_owner;
GRANT SELECT ("userId", role) ON public.user_roles TO kodoro_registration_owner;
GRANT SELECT ("userId", "phoneE164", "verifiedAt") ON public.auth_phone_identities TO kodoro_registration_owner;
GRANT SELECT ("userId") ON public.auth_credentials, public.auth_mfa_factors, public.auth_recovery_codes TO kodoro_registration_owner;
GRANT SELECT ("userId", "documentId") ON public.auth_consents TO kodoro_registration_owner;
GRANT INSERT, SELECT (id, "userId", "refreshTokenHash", "expiresAt", "revokedAt")
  ON public.auth_sessions TO kodoro_registration_owner;
GRANT UPDATE ("revokedAt") ON public.auth_sessions TO kodoro_registration_owner;

-- Internal eligibility check. Existing password, MFA, email, suspended and
-- multi-role accounts cannot use this deliberately limited FAN-only pathway.
CREATE FUNCTION kodoro_auth.is_express_listener(p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    JOIN public.auth_phone_identities pi ON pi."userId"=u.id
    WHERE u.id=p_user_id AND u.status='ACTIVE' AND u.email IS NULL
      AND pi."verifiedAt" <= clock_timestamp()
      AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r."userId"=u.id AND r.role='FAN')
      AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r."userId"=u.id AND r.role<>'FAN')
      AND NOT EXISTS (SELECT 1 FROM public.auth_credentials c WHERE c."userId"=u.id)
      AND NOT EXISTS (SELECT 1 FROM public.auth_mfa_factors m WHERE m."userId"=u.id)
      AND NOT EXISTS (SELECT 1 FROM public.auth_recovery_codes c WHERE c."userId"=u.id)
  );
$function$;

-- A verified registration grant is redeemed once, for either a new express
-- listener or a returning eligible express listener. Session creation and
-- grant consumption share the same transaction. No password is fabricated.
CREATE FUNCTION kodoro_auth.complete_listener_express(
  p_grant_hash text, p_session_hash text, p_terms_document_id uuid, p_privacy_document_id uuid
) RETURNS TABLE(user_id uuid, username text, expires_at timestamptz, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE
  v_auth record;
  v_user uuid;
  v_username text;
  v_now timestamptz;
  v_expires timestamptz;
  v_created boolean := false;
  v_session uuid := gen_random_uuid();
  v_terms_version text;
BEGIN
  IF p_grant_hash IS NULL OR p_grant_hash !~ '^[a-f0-9]{64}$'
     OR p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$'
     OR p_grant_hash=p_session_hash OR p_terms_document_id IS NULL OR p_privacy_document_id IS NULL
     OR p_terms_document_id=p_privacy_document_id
  THEN RAISE EXCEPTION 'Invalid express authorization' USING ERRCODE='22023'; END IF;

  SELECT g.id AS grant_id,g."expiresAt" AS grant_expires,g."consumedAt" AS grant_consumed,
         g."revokedAt" AS grant_revoked,g."createdAt" AS grant_created,
         c.id AS challenge_id,c."phoneE164" AS phone,c.purpose::text AS purpose,c.status::text AS status,
         c."createdAt" AS challenge_created,c."expiresAt" AS challenge_expires,
         c."verifiedAt" AS verified_at,c."consumedAt" AS challenge_consumed
  INTO v_auth FROM public.auth_registration_grants g
  JOIN public.auth_otp_challenges c ON c.id=g."challengeId"
  WHERE g."tokenHash"=p_grant_hash FOR UPDATE OF g,c;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid express authorization' USING ERRCODE='22023'; END IF;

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
  THEN RAISE EXCEPTION 'Invalid express authorization' USING ERRCODE='22023'; END IF;

  -- Serialize express account creation/login per verified phone.
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:express:'||v_auth.phone,0));
  v_now := clock_timestamp();
  SELECT d.version INTO v_terms_version FROM public.auth_legal_documents d
  WHERE d.id=p_terms_document_id AND d.type='TERMS_OF_SERVICE'
    AND d."isActive" AND d."publishedAt"<=v_now FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid consent documents' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM public.auth_legal_documents d
  WHERE d.id=p_privacy_document_id AND d.type='PRIVACY_POLICY'
    AND d."isActive" AND d."publishedAt"<=v_now FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid consent documents' USING ERRCODE='22023'; END IF;

  SELECT pi."userId" INTO v_user FROM public.auth_phone_identities pi WHERE pi."phoneE164"=v_auth.phone;
  IF NOT FOUND THEN
    v_user := gen_random_uuid();
    v_username := 'fan_'||replace(v_user::text,'-','');
    v_created := true;
    INSERT INTO public.users(id,email,username,"displayName","countryCode",status,"createdAt","updatedAt")
    VALUES(v_user,NULL,v_username,NULL,NULL,'ACTIVE',v_now,v_now);
    INSERT INTO public.user_roles("userId",role,"createdAt") VALUES(v_user,'FAN',v_now);
    INSERT INTO public.listener_profiles("userId","preferredLanguage","isPublic","createdAt","updatedAt")
    VALUES(v_user,'fr',false,v_now,v_now);
    INSERT INTO public.auth_phone_identities("userId","phoneE164","verifiedAt","createdAt","updatedAt")
    VALUES(v_user,v_auth.phone,v_auth.verified_at,v_now,v_now);
  ELSE
    IF NOT kodoro_auth.is_express_listener(v_user) THEN
      RAISE EXCEPTION 'Express authentication unavailable' USING ERRCODE='22023';
    END IF;
    SELECT u.username INTO v_username FROM public.users u WHERE u.id=v_user;
  END IF;

  v_now := clock_timestamp();
  IF v_auth.grant_expires <= v_now THEN RAISE EXCEPTION 'Invalid express authorization' USING ERRCODE='22023'; END IF;

  INSERT INTO public.auth_consents(id,"userId","documentId","acceptedAt")
  VALUES(gen_random_uuid(),v_user,p_terms_document_id,v_now),
        (gen_random_uuid(),v_user,p_privacy_document_id,v_now)
  ON CONFLICT ("userId","documentId") DO NOTHING;

  -- Domain-separated SHA-256 digest, exactly 64 hexadecimal characters:
  -- keep the existing auth_sessions_refresh_hash_check intact.
  -- This is a fixed 24-hour opaque session, not a refresh-token rotation flow.
  v_expires := v_now+interval '24 hours';
  INSERT INTO public.auth_sessions(id,"userId","refreshTokenHash","familyId","createdAt","lastUsedAt","expiresAt")
  VALUES(v_session,v_user,encode(sha256(convert_to('phone_otp:v1:'||p_session_hash,'UTF8')),'hex'),v_session,v_now,v_now,v_expires);

  UPDATE public.auth_registration_grants SET "consumedAt"=v_now WHERE id=v_auth.grant_id;
  UPDATE public.auth_otp_challenges SET "consumedAt"=v_now WHERE id=v_auth.challenge_id;
  IF v_created THEN
    INSERT INTO public.audit_logs(id,"actorId",action,"resourceType","resourceId",metadata,"createdAt")
    VALUES(gen_random_uuid(),v_user,'AUTH_REGISTERED','USER',v_user::text,
      jsonb_build_object('accountType','FAN','registrationMethod','PHONE_EXPRESS',
        'termsVersion',v_terms_version,'termsDocumentId',p_terms_document_id,
        'privacyDocumentId',p_privacy_document_id,'termsAcceptedAt',v_now),v_now);
  END IF;
  RETURN QUERY SELECT v_user,v_username,v_expires,v_created;
END;
$function$;

CREATE FUNCTION kodoro_auth.read_listener_express_session(p_session_hash text)
RETURNS TABLE(user_id uuid, username text, expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
  SELECT u.id,u.username::text,s."expiresAt" FROM public.auth_sessions s
  JOIN public.users u ON u.id=s."userId"
  WHERE p_session_hash ~ '^[a-f0-9]{64}$'
    AND s."refreshTokenHash"=encode(sha256(convert_to('phone_otp:v1:'||p_session_hash,'UTF8')),'hex')
    AND s."revokedAt" IS NULL AND s."expiresAt">clock_timestamp()
    AND kodoro_auth.is_express_listener(u.id);
$function$;

CREATE FUNCTION kodoro_auth.revoke_listener_express_session(p_session_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
BEGIN
  IF p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
  UPDATE public.auth_sessions SET "revokedAt"=clock_timestamp()
  WHERE "refreshTokenHash"=encode(sha256(convert_to('phone_otp:v1:'||p_session_hash,'UTF8')),'hex') AND "revokedAt" IS NULL;
  RETURN FOUND;
END;
$function$;

ALTER FUNCTION kodoro_auth.is_express_listener(uuid) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.complete_listener_express(text,text,uuid,uuid) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.read_listener_express_session(text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.revoke_listener_express_session(text) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.is_express_listener(uuid) FROM PUBLIC,kodoro_app;
REVOKE ALL ON FUNCTION kodoro_auth.complete_listener_express(text,text,uuid,uuid),
  kodoro_auth.read_listener_express_session(text),kodoro_auth.revoke_listener_express_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION kodoro_auth.complete_listener_express(text,text,uuid,uuid),
  kodoro_auth.read_listener_express_session(text),kodoro_auth.revoke_listener_express_session(text) TO kodoro_app;

COMMIT;
