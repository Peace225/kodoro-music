BEGIN;

ALTER TABLE public.artist_access_applications
  ADD COLUMN "requestId" UUID NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  ADD COLUMN "reviewedAt" TIMESTAMPTZ(3),
  ADD CONSTRAINT "artist_access_applications_requestId_key" UNIQUE ("requestId");

-- These records are private work in progress, not recordings or releases.
CREATE TABLE public.artist_studio_drafts (
  id UUID NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  "userId" UUID NOT NULL,
  title VARCHAR(160) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT artist_studio_drafts_pkey PRIMARY KEY (id),
  CONSTRAINT "artist_studio_drafts_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT artist_studio_drafts_title_check CHECK (
    pg_catalog.char_length(title) BETWEEN 2 AND 160
    AND title !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
  )
);
CREATE INDEX "artist_studio_drafts_userId_createdAt_id_idx"
ON public.artist_studio_drafts ("userId","createdAt" DESC,id DESC);
REVOKE ALL ON TABLE public.artist_studio_drafts FROM PUBLIC,kodoro_app;
GRANT SELECT, INSERT, DELETE ON TABLE public.artist_studio_drafts TO kodoro_registration_owner;

-- The local operator can approve a pending request exactly once.
-- It does not create a verified public artist, assign a role, or publish.
CREATE FUNCTION kodoro_auth.review_artist_access_local(p_request_id uuid,p_decision text)
RETURNS TABLE(state text, reviewed_at timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $review$
DECLARE v_time timestamptz;
BEGIN
  IF current_database()<>'kodoro_music_dev' OR current_user<>'kodoro_dev' THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::timestamptz; RETURN;
  END IF;
  IF p_request_id IS NULL OR p_decision IS NULL OR p_decision NOT IN ('APPROVED','REJECTED') THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::timestamptz; RETURN;
  END IF;
  PERFORM 1 FROM public.artist_access_applications a
  JOIN public.users u ON u.id=a."userId"
  WHERE a."requestId"=p_request_id FOR UPDATE OF u;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_PENDING'::text,NULL::timestamptz; RETURN;
  END IF;
  UPDATE public.artist_access_applications a
    SET status=p_decision,"reviewedAt"=pg_catalog.clock_timestamp()
    WHERE a."requestId"=p_request_id AND a.status='PENDING'
    RETURNING a."reviewedAt" INTO v_time;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_PENDING'::text,NULL::timestamptz; RETURN;
  END IF;
  RETURN QUERY SELECT p_decision,v_time;
END
$review$;
REVOKE ALL ON FUNCTION kodoro_auth.review_artist_access_local(uuid,text)
FROM PUBLIC,kodoro_app,kodoro_registration_owner;
GRANT EXECUTE ON FUNCTION kodoro_auth.review_artist_access_local(uuid,text) TO kodoro_dev;

CREATE FUNCTION kodoro_auth.artist_studio_drafts(
  p_session_hash text,p_action text,p_title text DEFAULT NULL,p_draft_id uuid DEFAULT NULL
)
RETURNS TABLE(state text,payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $draft$
DECLARE v_user uuid; v_title text; v_id uuid;
BEGIN
  v_user:=kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::text,NULL::jsonb; RETURN;
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('LIST','CREATE','DISCARD')
    OR ((p_action='CREATE') <> (p_title IS NOT NULL))
    OR ((p_action='DISCARD') <> (p_draft_id IS NOT NULL))
  THEN
    RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
  END IF;

  -- The trusted helper locks the user, the same lock used by local moderation.
  PERFORM 1 FROM public.artist_access_applications a
    WHERE a."userId"=v_user AND a.status='APPROVED';
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'FORBIDDEN'::text,NULL::jsonb; RETURN;
  END IF;

  IF p_action='CREATE' THEN
    v_title:=pg_catalog.regexp_replace(p_title,'^[[:space:]]+|[[:space:]]+$','','g');
    IF pg_catalog.char_length(v_title) NOT BETWEEN 2 AND 160 OR v_title ~ '[[:cntrl:]]' THEN
      RETURN QUERY SELECT 'INVALID'::text,NULL::jsonb; RETURN;
    END IF;
    IF (SELECT count(*) FROM public.artist_studio_drafts d WHERE d."userId"=v_user)>=30 THEN
      RETURN QUERY SELECT 'LIMIT'::text,NULL::jsonb; RETURN;
    END IF;
    INSERT INTO public.artist_studio_drafts("userId",title) VALUES(v_user,v_title) RETURNING id INTO v_id;
    RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('id',v_id); RETURN;
  ELSIF p_action='DISCARD' THEN
    DELETE FROM public.artist_studio_drafts d WHERE d.id=p_draft_id AND d."userId"=v_user;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'NOT_FOUND'::text,NULL::jsonb; RETURN;
    END IF;
    RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('id',p_draft_id); RETURN;
  END IF;

  RETURN QUERY SELECT 'OK'::text,pg_catalog.jsonb_build_object('items',COALESCE(
    pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',d.id,'title',d.title,'createdAt',d."createdAt")
    ORDER BY d."createdAt" DESC,d.id DESC),'[]'::jsonb
  )) FROM public.artist_studio_drafts d WHERE d."userId"=v_user;
END
$draft$;
ALTER FUNCTION kodoro_auth.artist_studio_drafts(text,text,text,uuid) OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.artist_studio_drafts(text,text,text,uuid) FROM PUBLIC,kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.artist_studio_drafts(text,text,text,uuid) TO kodoro_app;

COMMIT;
