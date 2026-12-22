BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.staff_listener_suspensions (
 "userId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 reason varchar(24) NOT NULL CHECK(reason IN ('SECURITY_CONCERN','POLICY_VIOLATION','OTHER_REVIEW')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE public.staff_account_audit (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 "userId" uuid REFERENCES public.users(id) ON DELETE SET NULL ON UPDATE CASCADE,
 "staffId" uuid NOT NULL REFERENCES public.staff_local_identities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 action varchar(24) NOT NULL CHECK(action IN ('APPROVE_ARTIST','REJECT_ARTIST','SUSPEND_USER','REACTIVATE_USER')),
 reason varchar(24) NOT NULL CHECK(reason IN ('APPLICATION_ACCEPTED','INCOMPLETE_APPLICATION','RIGHTS_REVIEW','SECURITY_CONCERN','POLICY_VIOLATION','OTHER_REVIEW','RESOLVED')),
 "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.staff_listener_suspensions,public.staff_account_audit FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT SELECT,INSERT,DELETE ON public.staff_listener_suspensions TO kodoro_staff_owner;
GRANT INSERT ON public.staff_account_audit TO kodoro_staff_owner;
GRANT SELECT (id,username,email,"displayName","countryCode",status,"createdAt"), UPDATE(status,"updatedAt") ON public.users TO kodoro_staff_owner;
GRANT SELECT ("userId") ON public.listener_profiles,public.auth_credentials,public.auth_mfa_factors,public.auth_recovery_codes TO kodoro_staff_owner;
GRANT SELECT ("userId","verifiedAt") ON public.auth_phone_identities TO kodoro_staff_owner;
GRANT SELECT ("userId",role) ON public.user_roles TO kodoro_staff_owner;
GRANT SELECT ("userId","revokedAt"),UPDATE("revokedAt") ON public.auth_sessions TO kodoro_staff_owner;
GRANT SELECT ("requestId","countryCode","submittedAt","reviewedAt"),UPDATE(status,"reviewedAt") ON public.artist_access_applications TO kodoro_staff_owner;

-- Internal scope: manage only the current phone-only FAN path, not privileged,
-- password or MFA identities. Never read phone numbers, secrets or balances.
CREATE FUNCTION kodoro_staff.is_moderatable_listener(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $eligible$
 SELECT EXISTS(SELECT 1 FROM public.users u
 JOIN public.listener_profiles l ON l."userId"=u.id
 JOIN public.auth_phone_identities p ON p."userId"=u.id
 WHERE u.id=p_user AND u.email IS NULL AND p."verifiedAt"<=clock_timestamp()
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r."userId"=u.id AND r.role='FAN')
 AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r."userId"=u.id AND r.role<>'FAN')
 AND NOT EXISTS(SELECT 1 FROM public.auth_credentials c WHERE c."userId"=u.id)
 AND NOT EXISTS(SELECT 1 FROM public.auth_mfa_factors m WHERE m."userId"=u.id)
 AND NOT EXISTS(SELECT 1 FROM public.auth_recovery_codes c WHERE c."userId"=u.id))
$eligible$;
ALTER FUNCTION kodoro_staff.is_moderatable_listener(uuid) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.is_moderatable_listener(uuid) FROM PUBLIC,kodoro_app,kodoro_registration_owner;

CREATE FUNCTION kodoro_staff.accounts(p_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $accounts$
DECLARE v_actor uuid; v_role text; v_action text; v_id uuid; v_user uuid; v_reason text; v_status text;
 v_query text; v_offset int; v_items jsonb; v_more boolean; v_changed uuid;
BEGIN
 v_actor:=kodoro_staff.read_session(p_hash);
 IF v_actor IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
 SELECT role INTO v_role FROM public.staff_local_identities WHERE id=v_actor;
 IF v_role NOT IN ('SUPER_ADMIN','ARTIST_MANAGER') THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_action:=p_input->>'action';
 IF v_action IS NULL OR v_action NOT IN ('LIST_USERS','LIST_ARTISTS','APPROVE_ARTIST','REJECT_ARTIST','SUSPEND_USER','REACTIVATE_USER')
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('LIST_USERS','SUSPEND_USER','REACTIVATE_USER') AND v_role<>'SUPER_ADMIN'
 THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('LIST_USERS','LIST_ARTISTS') THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR NOT p_input ?& ARRAY['action','query','offset']
     OR jsonb_typeof(p_input->'query')<>'string' OR length(p_input->>'query')>80 OR (p_input->>'query')~'[[:cntrl:]]'
     OR jsonb_typeof(p_input->'offset')<>'number' OR coalesce(p_input->>'offset','') !~ '^([0-9]{1,4}|10000)$'
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_query:=lower(trim(p_input->>'query'));v_offset:=(p_input->>'offset')::int;
  IF v_action='LIST_USERS' THEN
   WITH page AS (
    SELECT u.id,u.username,u."displayName",u."countryCode",u.status::text AS status,u."createdAt",s.reason,
     row_number() OVER(ORDER BY u."createdAt" DESC,u.id) AS rn
    FROM public.users u LEFT JOIN public.staff_listener_suspensions s ON s."userId"=u.id
    WHERE kodoro_staff.is_moderatable_listener(u.id) AND (v_query='' OR strpos(lower(u.username),v_query)>0 OR strpos(lower(coalesce(u."displayName",'')),v_query)>0)
    ORDER BY u."createdAt" DESC,u.id OFFSET v_offset LIMIT 51
   )
   SELECT coalesce(jsonb_agg(jsonb_build_object('userId',id,'username',username,'displayName',"displayName",'countryCode',"countryCode",'status',status,'createdAt',"createdAt",'suspensionReason',reason) ORDER BY rn) FILTER(WHERE rn<=v_offset+50),'[]'::jsonb),count(*)>50
   INTO v_items,v_more FROM page;
  ELSE
   WITH page AS (
    SELECT a."requestId",a."stageName",a."countryCode",a.status,a."submittedAt",a."reviewedAt",u.status::text AS "accountStatus",
     row_number() OVER(ORDER BY (a.status='PENDING') DESC,a."submittedAt" DESC,a."requestId") AS rn
    FROM public.artist_access_applications a JOIN public.users u ON u.id=a."userId"
    WHERE kodoro_staff.is_moderatable_listener(u.id) AND (v_query='' OR strpos(lower(a."stageName"),v_query)>0)
    ORDER BY (a.status='PENDING') DESC,a."submittedAt" DESC,a."requestId" OFFSET v_offset LIMIT 51
   )
   SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',"requestId",'stageName',"stageName",'countryCode',"countryCode",'status',status,'submittedAt',"submittedAt",'reviewedAt',"reviewedAt",'accountStatus',"accountStatus") ORDER BY rn) FILTER(WHERE rn<=v_offset+50),'[]'::jsonb),count(*)>50
   INTO v_items,v_more FROM page;
  END IF;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object('kind',v_action,'items',v_items,'offset',v_offset,'hasMore',v_more); RETURN;
 END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_input))<>3 OR NOT p_input ? 'reason' OR jsonb_typeof(p_input->'reason')<>'string'
 THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
 v_reason:=p_input->>'reason';
 IF v_action IN ('APPROVE_ARTIST','REJECT_ARTIST') THEN
  IF NOT p_input ? 'requestId' OR coalesce(p_input->>'requestId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
   OR (v_action='APPROVE_ARTIST' AND v_reason<>'APPLICATION_ACCEPTED')
   OR (v_action='REJECT_ARTIST' AND v_reason NOT IN ('INCOMPLETE_APPLICATION','RIGHTS_REVIEW','OTHER_REVIEW'))
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_id:=(p_input->>'requestId')::uuid;
  SELECT a."userId" INTO v_user FROM public.artist_access_applications a WHERE a."requestId"=v_id;
  IF NOT FOUND THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 ELSE
  IF NOT p_input ? 'userId' OR coalesce(p_input->>'userId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
   OR (v_action='SUSPEND_USER' AND v_reason NOT IN ('SECURITY_CONCERN','POLICY_VIOLATION','OTHER_REVIEW'))
   OR (v_action='REACTIVATE_USER' AND v_reason<>'RESOLVED')
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
  v_id:=(p_input->>'userId')::uuid;v_user:=v_id;
 END IF;
 -- Synchronize with registration, account deletion, artist withdrawal and private actions.
 SELECT u.status::text INTO v_status FROM public.users u WHERE u.id=v_user FOR UPDATE;
 IF NOT FOUND OR NOT kodoro_staff.is_moderatable_listener(v_user) THEN RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN; END IF;
 IF v_action IN ('APPROVE_ARTIST','REJECT_ARTIST') THEN
  IF v_status<>'ACTIVE' THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  UPDATE public.artist_access_applications SET status=CASE v_action WHEN 'APPROVE_ARTIST' THEN 'APPROVED' ELSE 'REJECTED' END,"reviewedAt"=clock_timestamp()
  WHERE "requestId"=v_id AND "userId"=v_user AND status='PENDING' RETURNING "requestId" INTO v_changed;
  IF v_changed IS NULL THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
 ELSIF v_action='SUSPEND_USER' THEN
  IF v_status<>'ACTIVE' OR EXISTS(SELECT 1 FROM public.staff_listener_suspensions WHERE "userId"=v_user) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  INSERT INTO public.staff_listener_suspensions("userId","staffId",reason) VALUES(v_user,v_actor,v_reason);
  UPDATE public.users SET status='SUSPENDED',"updatedAt"=clock_timestamp() WHERE id=v_user;
  UPDATE public.auth_sessions SET "revokedAt"=clock_timestamp() WHERE "userId"=v_user AND "revokedAt" IS NULL;
 ELSE
  IF v_status<>'SUSPENDED' OR NOT EXISTS(SELECT 1 FROM public.staff_listener_suspensions WHERE "userId"=v_user) THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
  UPDATE public.users SET status='ACTIVE',"updatedAt"=clock_timestamp() WHERE id=v_user;
  DELETE FROM public.staff_listener_suspensions WHERE "userId"=v_user;
 END IF;
 INSERT INTO public.staff_account_audit("userId","staffId",action,reason) VALUES(v_user,v_actor,v_action,v_reason);
 RETURN QUERY SELECT 'OK'::text,jsonb_build_object('action',v_action,'id',v_id,'done',true);
END;
$accounts$;
ALTER FUNCTION kodoro_staff.accounts(text,jsonb) OWNER TO kodoro_staff_owner;
REVOKE ALL ON FUNCTION kodoro_staff.accounts(text,jsonb) FROM PUBLIC,kodoro_registration_owner,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_staff.accounts(text,jsonb) TO kodoro_app;

CREATE OR REPLACE FUNCTION kodoro_auth.complete_listener_express(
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
    PERFORM 1 FROM public.users u WHERE u.id=v_user FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Express authentication unavailable' USING ERRCODE='22023'; END IF;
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

COMMIT;
