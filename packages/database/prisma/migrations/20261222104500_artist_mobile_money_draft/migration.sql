BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

-- A local, unverified draft destination, never a payment instruction.
CREATE TABLE public.artist_mobile_money_drafts (
  "userId" uuid PRIMARY KEY REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  version uuid NOT NULL UNIQUE DEFAULT pg_catalog.gen_random_uuid(),
  provider varchar(20) NOT NULL CHECK (provider='ORANGE_MONEY_RCA'),
  "phoneE164" varchar(12) NOT NULL CHECK ("phoneE164" ~ '^\+236[0-9]{8}$'),
  status varchar(10) NOT NULL DEFAULT 'UNVERIFIED' CHECK (status='UNVERIFIED'),
  "ownerAttestedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
REVOKE ALL ON public.artist_mobile_money_drafts FROM PUBLIC,kodoro_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.artist_mobile_money_drafts TO kodoro_registration_owner;

CREATE FUNCTION kodoro_auth.artist_mobile_money_draft(p_session_hash text,p_input jsonb)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $destination$
DECLARE
  v_user uuid; v_action text; v_phone text; v_expected uuid;
  v_row public.artist_mobile_money_drafts%ROWTYPE;
  uuid_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED')
  THEN RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN; END IF;
  IF p_input IS NULL OR jsonb_typeof(p_input)<>'object' OR pg_column_size(p_input)>2048
  THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;

  SELECT * INTO v_row FROM public.artist_mobile_money_drafts d WHERE d."userId"=v_user;
  v_action:=p_input->>'action';
  IF v_action='READ' AND NOT EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k<>'action') THEN NULL;
  ELSIF v_action IN ('SAVE','REMOVE') THEN
    IF NOT (p_input ? 'expectedVersion') OR
       (jsonb_typeof(p_input->'expectedVersion') IS DISTINCT FROM 'null' AND (
        jsonb_typeof(p_input->'expectedVersion') IS DISTINCT FROM 'string' OR (p_input->>'expectedVersion') !~ uuid_pattern))
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
    v_expected:=(p_input->>'expectedVersion')::uuid;

    IF v_action='SAVE' THEN
      IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','expectedVersion','phoneE164','provider','ownerAttested'))
        OR (p_input->>'provider') IS DISTINCT FROM 'ORANGE_MONEY_RCA'
        OR jsonb_typeof(p_input->'phoneE164') IS DISTINCT FROM 'string'
        OR (p_input->>'phoneE164') !~ '^\+236[0-9]{8}$'
        OR (p_input->'ownerAttested') IS DISTINCT FROM 'true'::jsonb
      THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
      IF v_row.version IS DISTINCT FROM v_expected THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
      v_phone:=p_input->>'phoneE164';
      INSERT INTO public.artist_mobile_money_drafts AS d("userId",provider,"phoneE164")
        VALUES(v_user,'ORANGE_MONEY_RCA',v_phone)
      ON CONFLICT("userId") DO UPDATE SET
        version=pg_catalog.gen_random_uuid(), "phoneE164"=EXCLUDED."phoneE164",
        "ownerAttestedAt"=clock_timestamp()
      WHERE d."phoneE164" IS DISTINCT FROM EXCLUDED."phoneE164";
    ELSE
      IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('action','expectedVersion'))
          OR v_expected IS NULL THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;
      IF v_row.version IS DISTINCT FROM v_expected THEN RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN; END IF;
      DELETE FROM public.artist_mobile_money_drafts d WHERE d."userId"=v_user;
    END IF;
  ELSE RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  SELECT * INTO v_row FROM public.artist_mobile_money_drafts d WHERE d."userId"=v_user;
  RETURN QUERY SELECT 'OK'::text,jsonb_build_object(
    'status',coalesce(v_row.status,'NONE'),'version',v_row.version,'provider',v_row.provider,
    'maskedPhone',CASE WHEN v_row.version IS NULL THEN NULL ELSE '+236****'||pg_catalog.right(v_row."phoneE164",4) END,
    'currency','XAF','verificationEnabled',false,'payoutEnabled',false);
END;
$destination$;
ALTER FUNCTION kodoro_auth.artist_mobile_money_draft(text,jsonb) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_mobile_money_draft(text,jsonb) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_mobile_money_draft(text,jsonb) TO kodoro_app;
COMMIT;
