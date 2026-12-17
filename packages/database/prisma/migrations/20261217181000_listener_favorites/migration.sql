BEGIN;

CREATE TABLE public.release_favorites (
    "userId" UUID NOT NULL,
    "releaseId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "release_favorites_pkey"
      PRIMARY KEY ("userId", "releaseId"),

    CONSTRAINT "release_favorites_userId_fkey"
      FOREIGN KEY ("userId")
      REFERENCES public.users("id")
      ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT "release_favorites_releaseId_fkey"
      FOREIGN KEY ("releaseId")
      REFERENCES public.releases("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "release_favorites_releaseId_idx"
ON public.release_favorites("releaseId");

CREATE INDEX "release_favorites_userId_createdAt_releaseId_idx"
ON public.release_favorites(
    "userId", "createdAt", "releaseId"
);

-- The application cannot access either private table directly.

REVOKE ALL ON TABLE
    public.favorites,
    public.release_favorites
FROM PUBLIC, kodoro_app;

-- The trusted listener function owner receives only the
-- privileges needed to manage authenticated favorites.

GRANT SELECT, INSERT, DELETE ON TABLE
    public.favorites,
    public.release_favorites
TO kodoro_registration_owner;

GRANT USAGE ON SCHEMA kodoro_catalog
TO kodoro_registration_owner;

GRANT SELECT ON
    kodoro_catalog.public_releases,
    kodoro_catalog.public_recordings
TO kodoro_registration_owner;


CREATE OR REPLACE FUNCTION kodoro_auth.listener_deletion_eligible(p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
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
        'public.user_roles'::regclass,'public.artist_members'::regclass,'public.favorites'::regclass,'public.release_favorites'::regclass,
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

-- List the authenticated listener's visible favorites.
-- No user ID is accepted from the caller.

CREATE FUNCTION kodoro_auth.list_listener_favorites(
    p_session_hash text,
    p_kind text,
    p_page integer,
    p_limit integer
)
RETURNS TABLE(
    state text,
    items jsonb,
    has_more boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $favorites$
DECLARE
    v_user uuid;
BEGIN
    v_user := kodoro_auth.lock_listener_account(
        p_session_hash
    );

    IF v_user IS NULL THEN
        RETURN QUERY SELECT
            'UNAUTHORIZED'::text,
            NULL::jsonb,
            NULL::boolean;
        RETURN;
    END IF;

    IF p_kind IS NULL
        OR p_kind NOT IN ('RELEASE', 'RECORDING')
        OR p_page IS NULL
        OR p_page NOT BETWEEN 1 AND 1000
        OR p_limit IS NULL
        OR p_limit NOT BETWEEN 1 AND 50
    THEN
        RETURN QUERY SELECT
            'INVALID'::text,
            NULL::jsonb,
            NULL::boolean;
        RETURN;
    END IF;

    IF p_kind = 'RELEASE' THEN
        RETURN QUERY
        WITH selected AS (
            SELECT
                r.id AS target_id,
                r.slug,
                r.title,
                r.type::text AS release_type,
                f."createdAt" AS saved_at
            FROM public.release_favorites f
            JOIN kodoro_catalog.public_releases r
              ON r.id = f."releaseId"
            WHERE f."userId" = v_user
            ORDER BY f."createdAt" DESC, r.id DESC
            LIMIT (p_limit + 1)
            OFFSET ((p_page - 1) * p_limit)
        ),
        numbered AS (
            SELECT *,
                row_number() OVER (
                    ORDER BY saved_at DESC, target_id DESC
                ) AS rn
            FROM selected
        )
        SELECT
            'OK'::text,
            COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id', target_id,
                        'slug', slug,
                        'title', title,
                        'type', release_type,
                        'favorited_at', saved_at
                    )
                    ORDER BY saved_at DESC, target_id DESC
                ) FILTER (WHERE rn <= p_limit),
                '[]'::jsonb
            ),
            count(*) > p_limit
        FROM numbered;

    ELSE
        RETURN QUERY
        WITH selected AS (
            SELECT
                r.id AS target_id,
                r.title,
                r.duration_seconds,
                r.genre_name,
                f."createdAt" AS saved_at
            FROM public.favorites f
            JOIN kodoro_catalog.public_recordings r
              ON r.id = f."recordingId"
            WHERE f."userId" = v_user
            ORDER BY f."createdAt" DESC, r.id DESC
            LIMIT (p_limit + 1)
            OFFSET ((p_page - 1) * p_limit)
        ),
        numbered AS (
            SELECT *,
                row_number() OVER (
                    ORDER BY saved_at DESC, target_id DESC
                ) AS rn
            FROM selected
        )
        SELECT
            'OK'::text,
            COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id', target_id,
                        'title', title,
                        'duration_seconds', duration_seconds,
                        'genre_name', genre_name,
                        'favorited_at', saved_at
                    )
                    ORDER BY saved_at DESC, target_id DESC
                ) FILTER (WHERE rn <= p_limit),
                '[]'::jsonb
            ),
            count(*) > p_limit
        FROM numbered;
    END IF;
END;
$favorites$;

-- Read favorite status for a visible catalog item.

CREATE FUNCTION kodoro_auth.get_listener_favorite_status(
    p_session_hash text,
    p_kind text,
    p_target_id uuid
)
RETURNS TABLE(
    state text,
    is_favorite boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $favorites$
DECLARE
    v_user uuid;
BEGIN
    v_user := kodoro_auth.lock_listener_account(
        p_session_hash
    );

    IF v_user IS NULL THEN
        RETURN QUERY SELECT
            'UNAUTHORIZED'::text, NULL::boolean;
        RETURN;
    END IF;

    IF p_kind IS NULL
        OR p_kind NOT IN ('RELEASE', 'RECORDING')
        OR p_target_id IS NULL
    THEN
        RETURN QUERY SELECT
            'INVALID'::text, NULL::boolean;
        RETURN;
    END IF;

    IF p_kind = 'RELEASE' THEN
        IF NOT EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_releases r
            WHERE r.id = p_target_id
        ) THEN
            RETURN QUERY SELECT
                'NOT_FOUND'::text, NULL::boolean;
            RETURN;
        END IF;

        RETURN QUERY SELECT
            'OK'::text,
            EXISTS (
                SELECT 1
                FROM public.release_favorites f
                WHERE f."userId" = v_user
                AND f."releaseId" = p_target_id
            );
    ELSE
        IF NOT EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_recordings r
            WHERE r.id = p_target_id
        ) THEN
            RETURN QUERY SELECT
                'NOT_FOUND'::text, NULL::boolean;
            RETURN;
        END IF;

        RETURN QUERY SELECT
            'OK'::text,
            EXISTS (
                SELECT 1
                FROM public.favorites f
                WHERE f."userId" = v_user
                AND f."recordingId" = p_target_id
            );
    END IF;
END;
$favorites$;

-- Idempotent add/remove operation.
-- Only published catalog items may be added.

CREATE FUNCTION kodoro_auth.set_listener_favorite(
    p_session_hash text,
    p_kind text,
    p_target_id uuid,
    p_enabled boolean
)
RETURNS TABLE(
    state text,
    is_favorite boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $favorites$
DECLARE
    v_user uuid;
BEGIN
    v_user := kodoro_auth.lock_listener_account(
        p_session_hash
    );

    IF v_user IS NULL THEN
        RETURN QUERY SELECT
            'UNAUTHORIZED'::text, NULL::boolean;
        RETURN;
    END IF;

    IF p_kind IS NULL
        OR p_kind NOT IN ('RELEASE', 'RECORDING')
        OR p_target_id IS NULL
        OR p_enabled IS NULL
    THEN
        RETURN QUERY SELECT
            'INVALID'::text, NULL::boolean;
        RETURN;
    END IF;

    IF NOT p_enabled THEN
        IF p_kind = 'RELEASE' THEN
            DELETE FROM public.release_favorites f
            WHERE f."userId" = v_user
            AND f."releaseId" = p_target_id;
        ELSE
            DELETE FROM public.favorites f
            WHERE f."userId" = v_user
            AND f."recordingId" = p_target_id;
        END IF;

        RETURN QUERY SELECT 'OK'::text, false;
        RETURN;
    END IF;

    IF p_kind = 'RELEASE' THEN

        INSERT INTO public.release_favorites (
            "userId", "releaseId"
        )
        SELECT v_user, r.id
        FROM kodoro_catalog.public_releases r
        WHERE r.id = p_target_id
        ON CONFLICT ("userId", "releaseId")
        DO NOTHING;

        IF NOT FOUND AND NOT EXISTS (
            SELECT 1
            FROM public.release_favorites f
            JOIN kodoro_catalog.public_releases r
              ON r.id = f."releaseId"
            WHERE f."userId" = v_user
            AND f."releaseId" = p_target_id
        ) THEN
            RETURN QUERY SELECT
                'NOT_FOUND'::text, NULL::boolean;
            RETURN;
        END IF;

    ELSE

        INSERT INTO public.favorites (
            "userId", "recordingId"
        )
        SELECT v_user, r.id
        FROM kodoro_catalog.public_recordings r
        WHERE r.id = p_target_id
        ON CONFLICT ("userId", "recordingId")
        DO NOTHING;

        IF NOT FOUND AND NOT EXISTS (
            SELECT 1
            FROM public.favorites f
            JOIN kodoro_catalog.public_recordings r
              ON r.id = f."recordingId"
            WHERE f."userId" = v_user
            AND f."recordingId" = p_target_id
        ) THEN
            RETURN QUERY SELECT
                'NOT_FOUND'::text, NULL::boolean;
            RETURN;
        END IF;

    END IF;

    RETURN QUERY SELECT 'OK'::text, true;
END;
$favorites$;

-- Security-definer functions must not be owned by the
-- development superuser.

ALTER FUNCTION kodoro_auth.list_listener_favorites(
    text, text, integer, integer
) OWNER TO kodoro_registration_owner;

ALTER FUNCTION kodoro_auth.get_listener_favorite_status(
    text, text, uuid
) OWNER TO kodoro_registration_owner;

ALTER FUNCTION kodoro_auth.set_listener_favorite(
    text, text, uuid, boolean
) OWNER TO kodoro_registration_owner;

REVOKE ALL ON FUNCTION
    kodoro_auth.list_listener_favorites(
        text, text, integer, integer
    ),
    kodoro_auth.get_listener_favorite_status(
        text, text, uuid
    ),
    kodoro_auth.set_listener_favorite(
        text, text, uuid, boolean
    )
FROM PUBLIC, kodoro_app;

GRANT EXECUTE ON FUNCTION
    kodoro_auth.list_listener_favorites(
        text, text, integer, integer
    ),
    kodoro_auth.get_listener_favorite_status(
        text, text, uuid
    ),
    kodoro_auth.set_listener_favorite(
        text, text, uuid, boolean
    )
TO kodoro_app;

REVOKE ALL ON FUNCTION
    kodoro_auth.listener_deletion_eligible(uuid)
FROM PUBLIC, kodoro_app;

COMMIT;
