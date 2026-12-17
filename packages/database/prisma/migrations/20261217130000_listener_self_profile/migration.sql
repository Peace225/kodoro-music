BEGIN;

DO $check$
DECLARE t text;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='kodoro_registration_owner'
    AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb
    AND NOT rolreplication AND NOT rolbypassrls) THEN
    RAISE EXCEPTION 'Unexpected function owner';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner
    WHERE p.oid='kodoro_auth.read_listener_express_session(text)'::regprocedure
      AND p.prosecdef AND r.rolname='kodoro_registration_owner')
  THEN RAISE EXCEPTION 'Unexpected session function'; END IF;
  FOREACH t IN ARRAY ARRAY['users','listener_profiles','auth_sessions','auth_phone_identities']
  LOOP
    IF has_table_privilege('kodoro_app','public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
       OR has_any_column_privilege('kodoro_app','public.'||t,'SELECT,INSERT,UPDATE')
    THEN RAISE EXCEPTION 'Unexpected direct app privileges on %',t; END IF;
  END LOOP;
END;
$check$;

-- Only the existing non-login owner receives the required column privileges.
GRANT SELECT ("displayName","countryCode") ON public.users TO kodoro_registration_owner;
GRANT UPDATE (username,"displayName","countryCode","updatedAt") ON public.users TO kodoro_registration_owner;
GRANT SELECT ("userId","avatarKey",biography,"preferredLanguage","isPublic")
  ON public.listener_profiles TO kodoro_registration_owner;
GRANT UPDATE (biography,"avatarKey","updatedAt") ON public.listener_profiles TO kodoro_registration_owner;

-- Serialize writes against session revocation; never accept a caller-supplied
-- user id. The subject is obtained solely from the scoped session digest.
CREATE FUNCTION kodoro_auth.lock_listener_self_session(p_session_hash text)
RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid;
BEGIN
  IF p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$'
  THEN RETURN NULL; END IF;
  SELECT s."userId" INTO v_user FROM public.auth_sessions s
  WHERE s."refreshTokenHash"=encode(sha256(convert_to('phone_otp:v1:'||p_session_hash,'UTF8')),'hex')
    AND s."revokedAt" IS NULL AND s."expiresAt">clock_timestamp()
  FOR UPDATE OF s;
  IF NOT FOUND OR NOT kodoro_auth.is_express_listener(v_user) THEN RETURN NULL; END IF;
  RETURN v_user;
END;
$function$;

CREATE FUNCTION kodoro_auth.read_listener_self_profile(p_session_hash text)
RETURNS TABLE(user_id uuid, username text, display_name text, country_code text,
  biography text, avatar_key text, phone_e164 text, preferred_language text, is_public boolean)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
  SELECT u.id,u.username::text,u."displayName"::text,u."countryCode"::text,
    l.biography,l."avatarKey"::text,p."phoneE164"::text,l."preferredLanguage"::text,l."isPublic"
  FROM kodoro_auth.read_listener_express_session(p_session_hash) s
  JOIN public.users u ON u.id=s.user_id
  JOIN public.listener_profiles l ON l."userId"=u.id
  JOIN public.auth_phone_identities p ON p."userId"=u.id;
$function$;

CREATE FUNCTION kodoro_auth.update_listener_self_profile(
  p_session_hash text,p_username text,p_display_name text,p_country_code text,p_biography text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid; v_now timestamptz;
BEGIN
  v_user:=kodoro_auth.lock_listener_self_session(p_session_hash);
  IF v_user IS NULL THEN RETURN false; END IF;
  IF p_username IS NULL OR p_username !~ '^[a-z0-9_.-]{3,50}$'
    OR (p_display_name IS NOT NULL AND char_length(btrim(p_display_name)) NOT BETWEEN 1 AND 120)
    OR (p_country_code IS NOT NULL AND p_country_code !~ '^[A-Z]{2}$')
    OR (p_biography IS NOT NULL AND char_length(p_biography)>500)
  THEN RAISE EXCEPTION 'Invalid profile data' USING ERRCODE='22023'; END IF;
  v_now:=clock_timestamp();
  UPDATE public.users SET username=p_username,"displayName"=p_display_name,
    "countryCode"=p_country_code,"updatedAt"=v_now WHERE id=v_user;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.listener_profiles SET biography=p_biography,"updatedAt"=v_now WHERE "userId"=v_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile unavailable' USING ERRCODE='22023'; END IF;
  RETURN true;
END;
$function$;

-- An avatar is an opaque server-generated object key, not a user path or URL.
-- Text updates and avatar changes are deliberately independent operations.
CREATE FUNCTION kodoro_auth.set_listener_self_avatar(p_session_hash text,p_avatar_key text)
RETURNS TABLE(old_avatar_key text,new_avatar_key text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $function$
DECLARE v_user uuid; v_previous text;
BEGIN
  v_user:=kodoro_auth.lock_listener_self_session(p_session_hash);
  IF v_user IS NULL THEN RETURN; END IF;
  IF p_avatar_key IS NOT NULL AND (
    p_avatar_key !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}[.]webp$'
    OR split_part(p_avatar_key,'/',1)<>v_user::text
  ) THEN RAISE EXCEPTION 'Invalid avatar object key' USING ERRCODE='22023'; END IF;
  SELECT l."avatarKey" INTO v_previous FROM public.listener_profiles l
  WHERE l."userId"=v_user FOR UPDATE OF l;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.listener_profiles SET "avatarKey"=p_avatar_key,"updatedAt"=clock_timestamp()
    WHERE "userId"=v_user;
  RETURN QUERY SELECT v_previous,p_avatar_key;
END;
$function$;

ALTER FUNCTION kodoro_auth.lock_listener_self_session(text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.read_listener_self_profile(text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.update_listener_self_profile(text,text,text,text,text) OWNER TO kodoro_registration_owner;
ALTER FUNCTION kodoro_auth.set_listener_self_avatar(text,text) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.lock_listener_self_session(text) FROM PUBLIC,kodoro_app;
REVOKE ALL ON FUNCTION kodoro_auth.read_listener_self_profile(text),
  kodoro_auth.update_listener_self_profile(text,text,text,text,text),
  kodoro_auth.set_listener_self_avatar(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION kodoro_auth.read_listener_self_profile(text),
  kodoro_auth.update_listener_self_profile(text,text,text,text,text),
  kodoro_auth.set_listener_self_avatar(text,text) TO kodoro_app;

COMMIT;
