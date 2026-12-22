BEGIN;

DO $studio_guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_attribute child ON child.attrelid=c.conrelid AND c.conkey=ARRAY[child.attnum]
    JOIN pg_catalog.pg_attribute parent ON parent.attrelid=c.confrelid AND c.confkey=ARRAY[parent.attnum]
    WHERE c.contype='f' AND c.confdeltype='c' AND c.convalidated
      AND c.conrelid='public.listener_profiles'::pg_catalog.regclass
      AND c.confrelid='public.users'::pg_catalog.regclass
      AND child.attname='userId' AND parent.attname='id'
  ) THEN RAISE EXCEPTION 'Artist application requires the existing listener-profile delete cascade';
  END IF;
  IF NOT pg_catalog.has_function_privilege('kodoro_registration_owner','kodoro_auth.lock_listener_account(text)','EXECUTE') THEN
    RAISE EXCEPTION 'Artist application requires the listener session lock';
  END IF;
END
$studio_guard$;

CREATE TABLE public.artist_access_applications (
  "userId" UUID NOT NULL,
  "stageName" VARCHAR(120) NOT NULL,
  "countryCode" CHAR(2) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT artist_access_applications_pkey PRIMARY KEY ("userId"),
  CONSTRAINT "artist_access_applications_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT studio_application_name_check CHECK (
    pg_catalog.char_length("stageName") BETWEEN 2 AND 120
    AND "stageName" !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
  ),
  CONSTRAINT studio_application_country_check CHECK ("countryCode" ~ '^[A-Z]{2}$'),
  CONSTRAINT studio_application_status_check CHECK (status IN ('PENDING','REJECTED','APPROVED'))
);
CREATE INDEX "artist_access_applications_status_submittedAt_idx"
ON public.artist_access_applications (status, "submittedAt");

REVOKE ALL ON TABLE public.artist_access_applications FROM PUBLIC,kodoro_app;
GRANT SELECT, INSERT, DELETE ON TABLE public.artist_access_applications TO kodoro_registration_owner;
-- The application function never writes a role or artist membership and does not
-- have an action for approval.

CREATE FUNCTION kodoro_auth.artist_access_application(
  p_session_hash text,
  p_action text,
  p_stage_name text DEFAULT NULL,
  p_country_code text DEFAULT NULL
)
RETURNS TABLE(state text, payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $studio$
DECLARE v_user uuid; v_stage_name text; v_row public.artist_access_applications%ROWTYPE;
BEGIN
  v_user := kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN;
  END IF;

  IF p_action IS NULL OR p_action NOT IN ('READ','SUBMIT','WITHDRAW')
     OR ((p_action='SUBMIT') <> (p_stage_name IS NOT NULL))
     OR ((p_action='SUBMIT') <> (p_country_code IS NOT NULL))
  THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  IF p_action='SUBMIT' THEN
    v_stage_name := pg_catalog.regexp_replace(p_stage_name,'^[[:space:]]+|[[:space:]]+$','','g');
    IF pg_catalog.char_length(v_stage_name) NOT BETWEEN 2 AND 120
       OR v_stage_name ~ '[[:cntrl:]]'
       OR p_country_code !~ '^[A-Z]{2}$'
    THEN RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN; END IF;

    DELETE FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='REJECTED';
    INSERT INTO public.artist_access_applications ("userId","stageName","countryCode")
    VALUES (v_user,v_stage_name,p_country_code)
    ON CONFLICT ("userId") DO NOTHING;
  ELSIF p_action='WITHDRAW' THEN
    IF EXISTS (SELECT 1 FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status='APPROVED') THEN
      RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN;
    END IF;
    DELETE FROM public.artist_access_applications a WHERE a."userId"=v_user AND a.status IN ('PENDING','REJECTED');
  END IF;

  SELECT a.* INTO v_row FROM public.artist_access_applications a WHERE a."userId"=v_user;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('application',NULL); RETURN;
  END IF;
  IF p_action='WITHDRAW' THEN
    RETURN QUERY SELECT 'CONFLICT'::text,NULL::jsonb; RETURN;
  END IF;
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('application',pg_catalog.jsonb_build_object(
    'stageName',v_row."stageName",'countryCode',v_row."countryCode",
    'status',v_row.status,'submittedAt',v_row."submittedAt"
  ));
END
$studio$;

ALTER FUNCTION kodoro_auth.artist_access_application(text,text,text,text) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_access_application(text,text,text,text) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_access_application(text,text,text,text) TO kodoro_app;

COMMIT;
