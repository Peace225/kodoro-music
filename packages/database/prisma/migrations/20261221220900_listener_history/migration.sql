BEGIN;

DO $history_guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_attribute child ON child.attrelid=c.conrelid AND c.conkey=ARRAY[child.attnum]
    JOIN pg_catalog.pg_attribute parent ON parent.attrelid=c.confrelid AND c.confkey=ARRAY[parent.attnum]
    WHERE c.contype='f' AND c.confdeltype='c' AND c.convalidated
      AND c.conrelid='public.listener_profiles'::pg_catalog.regclass
      AND c.confrelid='public.users'::pg_catalog.regclass
      AND child.attname='userId' AND parent.attname='id'
  ) THEN RAISE EXCEPTION 'Listening history requires the existing listener-profile delete cascade';
  END IF;
  IF NOT pg_catalog.has_function_privilege('kodoro_registration_owner','kodoro_auth.lock_listener_account(text)','EXECUTE') THEN
    RAISE EXCEPTION 'Listening history requires the listener session lock';
  END IF;
END
$history_guard$;

CREATE TABLE public.listener_history_preferences (
  "userId" UUID NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  revision UUID NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  CONSTRAINT listener_history_preferences_pkey PRIMARY KEY ("userId"),
  CONSTRAINT "listener_history_preferences_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE public.listener_history_entries (
  "userId" UUID NOT NULL,
  "recordingId" UUID NOT NULL,
  "playedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT listener_history_entries_pkey PRIMARY KEY ("userId", "recordingId"),
  CONSTRAINT "listener_history_entries_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public.listener_history_preferences("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "listener_history_entries_recordingId_fkey" FOREIGN KEY ("recordingId")
    REFERENCES public.recordings(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "listener_history_entries_userId_playedAt_recordingId_idx"
ON public.listener_history_entries ("userId", "playedAt" DESC, "recordingId" DESC);
CREATE INDEX "listener_history_entries_recordingId_idx"
ON public.listener_history_entries ("recordingId");

REVOKE ALL ON TABLE public.listener_history_preferences, public.listener_history_entries
FROM PUBLIC, kodoro_app;
GRANT SELECT, INSERT, UPDATE ON TABLE public.listener_history_preferences TO kodoro_registration_owner;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.listener_history_entries TO kodoro_registration_owner;

-- Return only a private account view and metadata that is still public.
-- The revision invalidates delayed events on opt-out, re-opt-in, and clearing.
CREATE FUNCTION kodoro_auth.listener_history(
  p_session_hash text,
  p_action text,
  p_enabled boolean DEFAULT NULL,
  p_recording uuid DEFAULT NULL,
  p_revision uuid DEFAULT NULL
)
RETURNS TABLE(state text, payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $history$
DECLARE v_user uuid; v_allowed boolean; v_revision uuid;
BEGIN
  v_user := kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('READ','PREFERENCE','CLEAR','RECORD')
     OR ((p_action='PREFERENCE') <> (p_enabled IS NOT NULL))
     OR ((p_action='RECORD') <> (p_recording IS NOT NULL))
     OR ((p_action='RECORD') <> (p_revision IS NOT NULL))
  THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT p.enabled,p.revision INTO v_allowed,v_revision
  FROM public.listener_history_preferences p WHERE p."userId"=v_user;

  IF p_action='PREFERENCE' THEN
    IF COALESCE(v_allowed,false) IS DISTINCT FROM p_enabled THEN
      INSERT INTO public.listener_history_preferences AS target ("userId",enabled)
      VALUES (v_user,p_enabled)
      ON CONFLICT ("userId") DO UPDATE
      SET enabled=EXCLUDED.enabled,revision=pg_catalog.gen_random_uuid();
      v_allowed:=p_enabled;
    END IF;
    IF NOT p_enabled THEN
      DELETE FROM public.listener_history_entries e WHERE e."userId"=v_user;
    END IF;
  ELSIF p_action='CLEAR' THEN
    DELETE FROM public.listener_history_entries e WHERE e."userId"=v_user;
    UPDATE public.listener_history_preferences p
    SET revision=pg_catalog.gen_random_uuid() WHERE p."userId"=v_user;
  ELSIF p_action='RECORD' THEN
    IF v_allowed IS DISTINCT FROM true THEN
      RETURN QUERY SELECT 'DISABLED'::text,NULL::jsonb;
      RETURN;
    END IF;
    IF p_revision IS DISTINCT FROM v_revision THEN
      RETURN QUERY SELECT 'STALE'::text,NULL::jsonb;
      RETURN;
    END IF;
    INSERT INTO public.listener_history_entries ("userId","recordingId","playedAt")
    SELECT v_user,r.id,pg_catalog.clock_timestamp()
    FROM kodoro_catalog.public_recordings r WHERE r.id=p_recording
    ON CONFLICT ("userId","recordingId") DO UPDATE SET "playedAt"=EXCLUDED."playedAt";
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb;
      RETURN;
    END IF;
    DELETE FROM public.listener_history_entries e
    USING (
      SELECT prior."recordingId"
      FROM public.listener_history_entries prior WHERE prior."userId"=v_user
      ORDER BY prior."playedAt" DESC,prior."recordingId" DESC
      OFFSET 50
    ) extra
    WHERE e."userId"=v_user AND e."recordingId"=extra."recordingId";
    RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('recorded',true);
    RETURN;
  END IF;

  SELECT p.enabled,p.revision INTO v_allowed,v_revision
  FROM public.listener_history_preferences p WHERE p."userId"=v_user;

  IF v_allowed IS DISTINCT FROM true THEN
    RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('enabled',false,'revision',NULL,'items','[]'::jsonb);
    RETURN;
  END IF;
  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object(
    'enabled',true,'revision',v_revision,'items',COALESCE(
      pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id',r.id,'title',r.title,'playedAt',e."playedAt"
      ) ORDER BY e."playedAt" DESC,e."recordingId" DESC),'[]'::jsonb
    ))
  FROM public.listener_history_entries e
  JOIN kodoro_catalog.public_recordings r ON r.id=e."recordingId"
  WHERE e."userId"=v_user;
END
$history$;

ALTER FUNCTION kodoro_auth.listener_history(text,text,boolean,uuid,uuid)
OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.listener_history(text,text,boolean,uuid,uuid)
FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.listener_history(text,text,boolean,uuid,uuid)
TO kodoro_app;

COMMIT;
