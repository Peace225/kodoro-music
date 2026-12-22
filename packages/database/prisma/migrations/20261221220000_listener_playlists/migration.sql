BEGIN;

-- The profile link makes account deletion cascade through the existing
-- listener profile, without changing the user-deletion allowlist.
DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_attribute child
      ON child.attrelid = c.conrelid AND c.conkey = ARRAY[child.attnum]
    JOIN pg_catalog.pg_attribute parent
      ON parent.attrelid = c.confrelid AND c.confkey = ARRAY[parent.attnum]
    WHERE c.contype = 'f' AND c.confdeltype = 'c' AND c.convalidated
      AND c.conrelid = 'public.listener_profiles'::pg_catalog.regclass
      AND c.confrelid = 'public.users'::pg_catalog.regclass
      AND child.attname = 'userId' AND parent.attname = 'id'
  ) THEN
    RAISE EXCEPTION 'Playlists require the existing listener-profile delete cascade';
  END IF;
  IF NOT pg_catalog.has_function_privilege('kodoro_registration_owner', 'kodoro_auth.lock_listener_account(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Playlists require the listener session lock';
  END IF;
END
$guard$;

CREATE TABLE public.listener_playlists (
  id UUID NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  "userId" UUID NOT NULL,
  name VARCHAR(100) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT listener_playlists_pkey PRIMARY KEY (id),
  CONSTRAINT "listener_playlists_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES public.listener_profiles("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT listener_playlists_name_check CHECK (
    pg_catalog.char_length(name) BETWEEN 1 AND 100
    AND name !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'
  )
);

CREATE INDEX "listener_playlists_userId_updatedAt_id_idx"
ON public.listener_playlists ("userId", "updatedAt" DESC, id DESC);

CREATE TABLE public.listener_playlist_tracks (
  "playlistId" UUID NOT NULL,
  "recordingId" UUID NOT NULL,
  position INTEGER NOT NULL,
  "addedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT listener_playlist_tracks_pkey PRIMARY KEY ("playlistId", "recordingId"),
  CONSTRAINT "listener_playlist_tracks_playlistId_fkey" FOREIGN KEY ("playlistId")
    REFERENCES public.listener_playlists(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "listener_playlist_tracks_recordingId_fkey" FOREIGN KEY ("recordingId")
    REFERENCES public.recordings(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT listener_playlist_tracks_position_check CHECK (position > 0),
  CONSTRAINT "listener_playlist_tracks_playlistId_position_key" UNIQUE ("playlistId", position)
    DEFERRABLE INITIALLY IMMEDIATE
);
CREATE INDEX "listener_playlist_tracks_recordingId_idx"
ON public.listener_playlist_tracks ("recordingId");

REVOKE ALL ON TABLE public.listener_playlists, public.listener_playlist_tracks
FROM PUBLIC, kodoro_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.listener_playlists, public.listener_playlist_tracks
TO kodoro_registration_owner;

-- Put all authorization behind the authenticated listener lock, which also
-- serializes writes to prevent concurrent duplicate additions and quota races.
-- JSON output contains only the requested user's playlist and public metadata.
CREATE FUNCTION kodoro_auth.listener_playlist(
  p_session_hash text,
  p_action text,
  p_playlist uuid DEFAULT NULL,
  p_recording uuid DEFAULT NULL,
  p_name text DEFAULT NULL,
  p_position integer DEFAULT NULL
)
RETURNS TABLE(state text, payload jsonb)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $playlist$
DECLARE
  v_user uuid;
  v_name text;
  v_playlist public.listener_playlists%ROWTYPE;
  v_position integer;
  v_next integer;
  v_count integer;
BEGIN
  v_user := kodoro_auth.lock_listener_account(p_session_hash);
  IF v_user IS NULL THEN
    RETURN QUERY SELECT 'UNAUTHORIZED'::text, NULL::jsonb;
    RETURN;
  END IF;

  IF p_action IS NULL OR p_action NOT IN ('LIST','GET','CREATE','RENAME','DELETE','ADD','REMOVE','MOVE')
    OR ((p_action IN ('LIST','CREATE')) <> (p_playlist IS NULL))
    OR ((p_action IN ('ADD','REMOVE','MOVE')) <> (p_recording IS NOT NULL))
    OR ((p_action IN ('CREATE','RENAME')) <> (p_name IS NOT NULL))
    OR ((p_action = 'MOVE') <> (p_position IS NOT NULL))
  THEN
    RETURN QUERY SELECT 'INVALID'::text, NULL::jsonb;
    RETURN;
  END IF;

  IF p_name IS NOT NULL THEN
    v_name := pg_catalog.regexp_replace(p_name, '^[[:space:]]+|[[:space:]]+$', '', 'g');
    IF pg_catalog.char_length(v_name) NOT BETWEEN 1 AND 100
      OR v_name ~ '[[:cntrl:]]' THEN
      RETURN QUERY SELECT 'INVALID'::text, NULL::jsonb;
      RETURN;
    END IF;
  END IF;

  IF p_action = 'LIST' THEN
    RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object('items', COALESCE(
      pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', p.id, 'name', p.name, 'updatedAt', p."updatedAt",
        'trackCount', (SELECT count(*) FROM public.listener_playlist_tracks t
          JOIN kodoro_catalog.public_recordings r ON r.id = t."recordingId"
          WHERE t."playlistId" = p.id)
      ) ORDER BY p."updatedAt" DESC, p.id DESC), '[]'::jsonb
    )) FROM public.listener_playlists p WHERE p."userId" = v_user;
    RETURN;
  END IF;

  IF p_action = 'CREATE' THEN
    IF (SELECT count(*) FROM public.listener_playlists p WHERE p."userId" = v_user) >= 50 THEN
      RETURN QUERY SELECT 'LIMIT'::text, NULL::jsonb;
      RETURN;
    END IF;
    INSERT INTO public.listener_playlists ("userId", name) VALUES (v_user, v_name)
    RETURNING * INTO v_playlist;
    RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object('id', v_playlist.id);
    RETURN;
  END IF;

  SELECT p.* INTO v_playlist
  FROM public.listener_playlists p
  WHERE p.id = p_playlist AND p."userId" = v_user;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::jsonb;
    RETURN;
  END IF;

  IF p_action = 'GET' THEN
    RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object(
      'id', v_playlist.id, 'name', v_playlist.name, 'updatedAt', v_playlist."updatedAt",
      'tracks', COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', r.id, 'title', r.title, 'durationSeconds', r.duration_seconds,
        'genreName', r.genre_name
      ) ORDER BY t.position), '[]'::jsonb))
    FROM public.listener_playlist_tracks t
    JOIN kodoro_catalog.public_recordings r ON r.id = t."recordingId"
    WHERE t."playlistId" = v_playlist.id;
    RETURN;
  END IF;

  IF p_action = 'DELETE' THEN
    DELETE FROM public.listener_playlists p WHERE p.id = v_playlist.id AND p."userId" = v_user;
    RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object('id', v_playlist.id);
    RETURN;
  END IF;

  IF p_action IN ('ADD','MOVE') AND NOT EXISTS (
    SELECT 1 FROM kodoro_catalog.public_recordings r WHERE r.id = p_recording
  ) THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::jsonb;
    RETURN;
  END IF;

  IF p_action = 'RENAME' THEN
    UPDATE public.listener_playlists p SET name = v_name, "updatedAt" = pg_catalog.clock_timestamp()
    WHERE p.id = v_playlist.id AND p."userId" = v_user AND p.name IS DISTINCT FROM v_name;

  ELSIF p_action = 'ADD' THEN
    IF EXISTS (
      SELECT 1 FROM public.listener_playlist_tracks t
      WHERE t."playlistId" = v_playlist.id AND t."recordingId" = p_recording
    ) THEN
      RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object('id', v_playlist.id);
      RETURN;
    END IF;

    SELECT count(*), COALESCE(max(t.position), 0) + 1 INTO v_count, v_next
    FROM public.listener_playlist_tracks t WHERE t."playlistId" = v_playlist.id;

    IF v_count >= 250 THEN
      RETURN QUERY SELECT 'LIMIT'::text, NULL::jsonb;
      RETURN;
    END IF;

    INSERT INTO public.listener_playlist_tracks ("playlistId", "recordingId", position)
    SELECT v_playlist.id, r.id, v_next FROM kodoro_catalog.public_recordings r
    WHERE r.id = p_recording;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::jsonb;
      RETURN;
    END IF;

    UPDATE public.listener_playlists p SET "updatedAt" = pg_catalog.clock_timestamp()
    WHERE p.id = v_playlist.id AND p."userId" = v_user;

  ELSIF p_action = 'REMOVE' THEN
    DELETE FROM public.listener_playlist_tracks t
    WHERE t."playlistId" = v_playlist.id AND t."recordingId" = p_recording;
    IF FOUND THEN
      UPDATE public.listener_playlists p SET "updatedAt" = pg_catalog.clock_timestamp()
      WHERE p.id = v_playlist.id AND p."userId" = v_user;
    END IF;

  ELSE
    -- Reorder only currently visible items, preserving hidden rows in place.
    -- A single UPDATE keeps the position constraint valid at statement end.
    SELECT t.position INTO v_position FROM public.listener_playlist_tracks t
    WHERE t."playlistId" = v_playlist.id AND t."recordingId" = p_recording;
    IF NOT FOUND THEN
      RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::jsonb;
      RETURN;
    END IF;

    SELECT t.position INTO v_next FROM public.listener_playlist_tracks t
    JOIN kodoro_catalog.public_recordings r ON r.id = t."recordingId"
    WHERE t."playlistId" = v_playlist.id AND
      (SELECT count(*) FROM public.listener_playlist_tracks prev
       JOIN kodoro_catalog.public_recordings visible ON visible.id = prev."recordingId"
       WHERE prev."playlistId" = t."playlistId" AND prev.position <= t.position) = p_position;

    IF v_next IS NULL THEN
      RETURN QUERY SELECT 'INVALID'::text, NULL::jsonb;
      RETURN;
    END IF;

    IF v_position <> v_next THEN
      WITH visible AS (
        SELECT t."recordingId", t.position,
          lag(t.position) OVER (ORDER BY t.position) AS previous,
          lead(t.position) OVER (ORDER BY t.position) AS following
        FROM public.listener_playlist_tracks t
        JOIN kodoro_catalog.public_recordings r ON r.id = t."recordingId"
        WHERE t."playlistId" = v_playlist.id
          AND t.position BETWEEN LEAST(v_position, v_next) AND GREATEST(v_position, v_next)
      )
      UPDATE public.listener_playlist_tracks t
      SET position = CASE WHEN v."recordingId" = p_recording THEN v_next
                          WHEN v_next > v_position THEN v.previous
                          ELSE v.following END
      FROM visible v
      WHERE t."playlistId" = v_playlist.id AND t."recordingId" = v."recordingId";

      UPDATE public.listener_playlists p SET "updatedAt" = pg_catalog.clock_timestamp()
      WHERE p.id = v_playlist.id AND p."userId" = v_user;
    END IF;
  END IF;

  RETURN QUERY SELECT 'OK'::text, pg_catalog.jsonb_build_object('id', v_playlist.id);
END;
$playlist$;

ALTER FUNCTION kodoro_auth.listener_playlist(text,text,uuid,uuid,text,integer)
OWNER TO kodoro_registration_owner;
REVOKE ALL ON FUNCTION kodoro_auth.listener_playlist(text,text,uuid,uuid,text,integer)
FROM PUBLIC, kodoro_app;
GRANT EXECUTE ON FUNCTION kodoro_auth.listener_playlist(text,text,uuid,uuid,text,integer)
TO kodoro_app;

COMMIT;
