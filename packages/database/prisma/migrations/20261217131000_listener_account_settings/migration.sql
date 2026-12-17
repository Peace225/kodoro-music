BEGIN;

DO $check$
BEGIN
  IF current_database()<>'kodoro_music_dev' THEN RAISE EXCEPTION 'Local development only'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='kodoro_registration_owner'
    AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb
    AND NOT rolreplication AND NOT rolbypassrls) THEN
    RAISE EXCEPTION 'Unexpected function owner';
  END IF;
END;
$check$;

-- Internal SQL-only data, outside the public Prisma schema. No direct access
-- from kodoro_app. One deletion challenge per listener, bound to one session.
CREATE TABLE kodoro_auth.listener_deletion_challenges(
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  challenge_id uuid NOT NULL UNIQUE,
  session_digest text NOT NULL CHECK (session_digest ~ '^[a-f0-9]{64}$'),
  phone_digest text NOT NULL CHECK (phone_digest ~ '^[a-f0-9]{64}$'),
  code_hash text NOT NULL CHECK (code_hash ~ '^[a-f0-9]{64}$'),
  key_version integer NOT NULL CHECK (key_version>0),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  status text NOT NULL CHECK (status IN ('PENDING','SENT','LOCKED','EXPIRED','DELIVERY_FAILED')),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at>created_at),
  resend_after timestamptz NOT NULL CHECK (resend_after>created_at)
);
ALTER TABLE kodoro_auth.listener_deletion_challenges OWNER TO kodoro_registration_owner;
REVOKE ALL ON TABLE kodoro_auth.listener_deletion_challenges FROM PUBLIC,kodoro_app;

GRANT UPDATE ("preferredLanguage") ON public.listener_profiles TO kodoro_registration_owner;
GRANT DELETE ON public.users,public.auth_consents,public.auth_login_attempts,
  public.auth_otp_challenges,public.auth_registration_grants,public.audit_logs TO kodoro_registration_owner;
GRANT SELECT ("userId") ON public.auth_login_attempts,public.artist_members,
  public.professional_profiles,public.staff_profiles,public.organization_members TO kodoro_registration_owner;
GRANT SELECT ("uploadedById") ON public.audio_assets TO kodoro_registration_owner;
GRANT SELECT ("reviewerId") ON public.audio_reviews TO kodoro_registration_owner;
GRANT SELECT ("actorId",action,"resourceType","resourceId") ON public.audit_logs TO kodoro_registration_owner;

-- Serialize two settings/deletion calls for the same account even when they
-- originate from distinct sessions. Recheck eligibility after locking.
CREATE FUNCTION kodoro_auth.lock_listener_account(p_session_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid;
BEGIN
  SELECT s.user_id INTO v_user FROM kodoro_auth.read_listener_express_session(p_session_hash) s;
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM 1 FROM public.users u WHERE u.id=v_user FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF kodoro_auth.lock_listener_self_session(p_session_hash) IS DISTINCT FROM v_user THEN
    RETURN NULL;
  END IF;
  RETURN v_user;
END;
$function$;

CREATE FUNCTION kodoro_auth.update_listener_language(p_session_hash text,p_language text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN false; END IF;
  IF p_language IS NULL OR p_language NOT IN ('fr','en','sg') THEN
    RAISE EXCEPTION 'Unsupported language preference' USING ERRCODE='22023';
  END IF;
  UPDATE public.listener_profiles l SET "preferredLanguage"=p_language,"updatedAt"=clock_timestamp()
  WHERE l."userId"=v_user;
  RETURN FOUND;
END;
$function$;

CREATE FUNCTION kodoro_auth.revoke_other_listener_sessions(p_session_hash text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid; v_count integer;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN NULL; END IF;
  UPDATE public.auth_sessions s SET "revokedAt"=clock_timestamp()
  WHERE s."userId"=v_user AND s."revokedAt" IS NULL AND s."expiresAt">clock_timestamp()
    AND s."refreshTokenHash"<>encode(sha256(convert_to('phone_otp:v1:'||p_session_hash,'UTF8')),'hex');
  GET DIAGNOSTICS v_count=ROW_COUNT;
  RETURN v_count;
END;
$function$;

-- Refuse deletion of professional or staff records and unexpected user
-- relationships; never use CASCADE to erase unrelated business history.
CREATE FUNCTION kodoro_auth.listener_deletion_eligible(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $function$
 SELECT current_database()='kodoro_music_dev'
  AND kodoro_auth.is_express_listener(p_user)
  AND NOT EXISTS(SELECT 1 FROM public.artist_members WHERE "userId"=p_user)
  AND NOT EXISTS(SELECT 1 FROM public.professional_profiles WHERE "userId"=p_user)
  AND NOT EXISTS(SELECT 1 FROM public.staff_profiles WHERE "userId"=p_user)
  AND NOT EXISTS(SELECT 1 FROM public.organization_members WHERE "userId"=p_user)
  AND NOT EXISTS(SELECT 1 FROM public.audio_assets WHERE "uploadedById"=p_user)
  AND NOT EXISTS(SELECT 1 FROM public.audio_reviews WHERE "reviewerId"=p_user)
  AND NOT EXISTS(
    SELECT 1 FROM public.audit_logs a
    WHERE (a."actorId"=p_user OR (a."resourceType"='USER' AND a."resourceId"=p_user::text))
      AND NOT (a."actorId" IS NOT DISTINCT FROM p_user AND a.action='AUTH_REGISTERED'
        AND a."resourceType"='USER' AND a."resourceId" IS NOT DISTINCT FROM p_user::text)
  )
  AND NOT EXISTS(
    SELECT 1 FROM pg_constraint c
    WHERE c.contype='f' AND c.confrelid='public.users'::regclass
      AND c.conrelid NOT IN (
        'public.user_roles'::regclass,'public.artist_members'::regclass,'public.favorites'::regclass,
        'public.auth_credentials'::regclass,'public.auth_sessions'::regclass,'public.auth_tokens'::regclass,
        'public.auth_login_attempts'::regclass,'public.listener_profiles'::regclass,
        'public.professional_profiles'::regclass,'public.staff_profiles'::regclass,
        'public.organization_members'::regclass,'public.audit_logs'::regclass,
        'public.auth_mfa_factors'::regclass,'public.auth_recovery_codes'::regclass,
        'public.audio_assets'::regclass,'public.audio_reviews'::regclass,
        'public.auth_phone_identities'::regclass,'public.auth_consents'::regclass,
        'kodoro_auth.listener_deletion_challenges'::regclass
      )
  );
$function$;

-- The backend supplies an HMAC of a new, deletion-specific code. The target
-- phone is derived from the authenticated identity, never from a client body.
CREATE FUNCTION kodoro_auth.request_listener_deletion(
  p_session_hash text,p_challenge_id uuid,p_code_hash text,p_key_version integer,p_ip_hash text
) RETURNS TABLE(result text,phone_e164 text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid; v_phone text; v_phone_digest text; v_now timestamptz;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::text; RETURN; END IF;
  IF NOT kodoro_auth.listener_deletion_eligible(v_user) THEN
    RETURN QUERY SELECT 'PROTECTED'::text,NULL::text; RETURN;
  END IF;
  IF p_challenge_id IS NULL OR p_code_hash IS NULL OR p_code_hash !~ '^[a-f0-9]{64}$'
    OR p_key_version IS NULL OR p_key_version<1 OR p_ip_hash IS NULL OR p_ip_hash !~ '^[a-f0-9]{64}$'
  THEN RAISE EXCEPTION 'Invalid deletion request' USING ERRCODE='22023'; END IF;
  SELECT p."phoneE164" INTO v_phone FROM public.auth_phone_identities p WHERE p."userId"=v_user;
  IF v_phone IS NULL OR v_phone !~ '^[+]999[0-9]{1,12}$' THEN
    RETURN QUERY SELECT 'PROTECTED'::text,NULL::text; RETURN;
  END IF;
  v_phone_digest:=encode(sha256(convert_to(v_phone,'UTF8')),'hex');
  v_now:=clock_timestamp();
  IF NOT kodoro_auth.consume_registration_rate('delete_request_ip',p_ip_hash,10,15,v_now)
    OR EXISTS(SELECT 1 FROM kodoro_auth.listener_deletion_challenges d
      WHERE d.user_id=v_user AND d.resend_after>v_now)
  THEN RETURN QUERY SELECT 'THROTTLED'::text,NULL::text; RETURN; END IF;
  IF NOT kodoro_auth.consume_registration_rate('delete_request_phone',v_phone_digest,3,60,v_now)
  THEN RETURN QUERY SELECT 'THROTTLED'::text,NULL::text; RETURN; END IF;
  v_now:=clock_timestamp();
  INSERT INTO kodoro_auth.listener_deletion_challenges AS d
    (user_id,challenge_id,session_digest,phone_digest,code_hash,key_version,attempts,status,created_at,expires_at,resend_after)
    VALUES(v_user,p_challenge_id,encode(sha256(convert_to('delete:v1:'||p_session_hash,'UTF8')),'hex'),
      v_phone_digest,p_code_hash,p_key_version,0,'PENDING',v_now,v_now+interval '5 minutes',v_now+interval '60 seconds')
  ON CONFLICT(user_id) DO UPDATE SET challenge_id=EXCLUDED.challenge_id,session_digest=EXCLUDED.session_digest,
    phone_digest=EXCLUDED.phone_digest,code_hash=EXCLUDED.code_hash,key_version=EXCLUDED.key_version,
    attempts=0,status='PENDING',created_at=EXCLUDED.created_at,expires_at=EXCLUDED.expires_at,resend_after=EXCLUDED.resend_after;
  RETURN QUERY SELECT 'PENDING'::text,v_phone;
END;
$function$;

CREATE FUNCTION kodoro_auth.mark_listener_deletion_delivery(p_session_hash text,p_challenge_id uuid,p_delivered boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid; v_status text;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN 'UNAUTHORIZED'; END IF;
  IF p_delivered IS NULL THEN RETURN 'INVALID'; END IF;
  UPDATE kodoro_auth.listener_deletion_challenges d
  SET status=CASE WHEN d.expires_at<=clock_timestamp() THEN 'EXPIRED'
                  WHEN p_delivered THEN 'SENT' ELSE 'DELIVERY_FAILED' END
  WHERE d.user_id=v_user AND d.challenge_id=p_challenge_id AND d.status='PENDING'
    AND d.session_digest=encode(sha256(convert_to('delete:v1:'||p_session_hash,'UTF8')),'hex')
  RETURNING d.status INTO v_status;
  RETURN coalesce(v_status,'INVALID');
END;
$function$;

CREATE FUNCTION kodoro_auth.confirm_listener_deletion(
  p_session_hash text,p_challenge_id uuid,p_candidate_hash text,p_key_version integer
) RETURNS TABLE(result text,deleted_user_id uuid,old_avatar_key text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid; v_phone text; v_avatar text; v_challenge record;
  v_now timestamptz; v_match integer:=0; i integer;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::uuid,NULL::text; RETURN; END IF;
  IF NOT kodoro_auth.listener_deletion_eligible(v_user) THEN
    RETURN QUERY SELECT 'PROTECTED'::text,NULL::uuid,NULL::text; RETURN;
  END IF;
  IF p_challenge_id IS NULL OR p_candidate_hash IS NULL OR p_candidate_hash !~ '^[a-f0-9]{64}$'
    OR p_key_version IS NULL OR p_key_version<1 THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::uuid,NULL::text; RETURN;
  END IF;
  SELECT p."phoneE164" INTO v_phone FROM public.auth_phone_identities p WHERE p."userId"=v_user;
  IF v_phone IS NULL OR v_phone !~ '^[+]999[0-9]{1,12}$' THEN
    RETURN QUERY SELECT 'PROTECTED'::text,NULL::uuid,NULL::text; RETURN;
  END IF;
  SELECT d.* INTO v_challenge FROM kodoro_auth.listener_deletion_challenges d
  WHERE d.user_id=v_user AND d.challenge_id=p_challenge_id
    AND d.session_digest=encode(sha256(convert_to('delete:v1:'||p_session_hash,'UTF8')),'hex')
    AND d.phone_digest=encode(sha256(convert_to(v_phone,'UTF8')),'hex') FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'INVALID'::text,NULL::uuid,NULL::text; RETURN; END IF;
  IF v_challenge.status IN ('LOCKED','EXPIRED') THEN
    RETURN QUERY SELECT v_challenge.status::text,NULL::uuid,NULL::text; RETURN;
  END IF;
  IF v_challenge.status<>'SENT' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::uuid,NULL::text; RETURN; END IF;
  v_now:=clock_timestamp();
  IF v_challenge.expires_at<=v_now THEN
    UPDATE kodoro_auth.listener_deletion_challenges SET status='EXPIRED' WHERE user_id=v_user;
    RETURN QUERY SELECT 'EXPIRED'::text,NULL::uuid,NULL::text; RETURN;
  END IF;
  IF v_challenge.attempts>=5 OR NOT kodoro_auth.consume_registration_rate('delete_verify_phone',v_challenge.phone_digest,10,60,v_now) THEN
    UPDATE kodoro_auth.listener_deletion_challenges SET status='LOCKED' WHERE user_id=v_user;
    RETURN QUERY SELECT 'LOCKED'::text,NULL::uuid,NULL::text; RETURN;
  END IF;
  FOR i IN 1..64 LOOP
    v_match:=v_match | (ascii(substr(v_challenge.code_hash,i,1)) # ascii(substr(p_candidate_hash,i,1)));
  END LOOP;
  IF v_match<>0 OR v_challenge.key_version<>p_key_version THEN
    UPDATE kodoro_auth.listener_deletion_challenges d
    SET attempts=d.attempts+1,status=CASE WHEN d.attempts+1>=5 THEN 'LOCKED' ELSE 'SENT' END
    WHERE d.user_id=v_user;
    RETURN QUERY SELECT CASE WHEN v_challenge.attempts+1>=5 THEN 'LOCKED' ELSE 'INVALID' END,NULL::uuid,NULL::text;
    RETURN;
  END IF;

  -- Prevent a pre-existing registration OTP or grant from being redeemed
  -- after successful deletion. Concurrent writers either serialize or fail
  -- transactionally; the application must never report success on SQL error.
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:express:'||v_phone,0));
  PERFORM pg_advisory_xact_lock(hashtextextended('kodoro:registration:'||v_phone,0));
  IF v_challenge.expires_at<=clock_timestamp()
    OR kodoro_auth.lock_listener_self_session(p_session_hash) IS DISTINCT FROM v_user
    OR NOT kodoro_auth.listener_deletion_eligible(v_user)
  THEN RETURN QUERY SELECT 'EXPIRED'::text,NULL::uuid,NULL::text; RETURN; END IF;
  SELECT l."avatarKey" INTO v_avatar FROM public.listener_profiles l WHERE l."userId"=v_user;
  DELETE FROM public.auth_consents c WHERE c."userId"=v_user;
  DELETE FROM public.auth_login_attempts a WHERE a."userId"=v_user;
  DELETE FROM public.audit_logs a WHERE a."actorId"=v_user AND a.action='AUTH_REGISTERED'
    AND a."resourceType"='USER' AND a."resourceId"=v_user::text;
  DELETE FROM public.auth_registration_grants g USING public.auth_otp_challenges c
    WHERE g."challengeId"=c.id AND c."phoneE164"=v_phone;
  DELETE FROM public.auth_otp_challenges c WHERE c."phoneE164"=v_phone;
  DELETE FROM public.users u WHERE u.id=v_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deletion failed'; END IF;
  -- FK cascades remove all account sessions, phone, profile, favorites, roles,
  -- and the deletion challenge. API uses the returned key to remove the image.
  RETURN QUERY SELECT 'DELETED'::text,v_user,v_avatar;
END;
$function$;

ALTER FUNCTION kodoro_auth.lock_listener_account(text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.listener_deletion_eligible(uuid) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.update_listener_language(text,text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.revoke_other_listener_sessions(text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.request_listener_deletion(text,uuid,text,integer,text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.mark_listener_deletion_delivery(text,uuid,boolean) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.confirm_listener_deletion(text,uuid,text,integer) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.lock_listener_account(text),kodoro_auth.listener_deletion_eligible(uuid) FROM PUBLIC,kodoro_app;
REVOKE ALL ON FUNCTION kodoro_auth.update_listener_language(text,text),kodoro_auth.revoke_other_listener_sessions(text),
  kodoro_auth.request_listener_deletion(text,uuid,text,integer,text),
  kodoro_auth.mark_listener_deletion_delivery(text,uuid,boolean),
  kodoro_auth.confirm_listener_deletion(text,uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION kodoro_auth.update_listener_language(text,text),kodoro_auth.revoke_other_listener_sessions(text),
  kodoro_auth.request_listener_deletion(text,uuid,text,integer,text),
  kodoro_auth.mark_listener_deletion_delivery(text,uuid,boolean),
  kodoro_auth.confirm_listener_deletion(text,uuid,text,integer) TO kodoro_app;

COMMIT;
