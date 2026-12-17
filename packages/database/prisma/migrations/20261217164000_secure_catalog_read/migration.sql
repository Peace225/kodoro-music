
BEGIN;

-- KODORO_CATALOG_READ_SECURITY_V1
-- Public metadata only.
-- No streaming, purchase or publication authorization.

CREATE ROLE kodoro_catalog_owner
    NOLOGIN
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOREPLICATION
    NOBYPASSRLS
    NOINHERIT;

CREATE SCHEMA kodoro_catalog
    AUTHORIZATION kodoro_catalog_owner;

REVOKE ALL ON SCHEMA kodoro_catalog
FROM PUBLIC, kodoro_app;

GRANT USAGE ON SCHEMA public
TO kodoro_catalog_owner;

-- Column-level privileges for the view owner.
-- No private audio or storage metadata.

GRANT SELECT (
    id, slug, title, description, type,
    status, "releaseDate", "publishedAt"
)
ON public.releases
TO kodoro_catalog_owner;

GRANT SELECT (
    "releaseId", "recordingId",
    "discNumber", "trackNumber"
)
ON public.release_tracks
TO kodoro_catalog_owner;

GRANT SELECT (
    "releaseId", "artistId", role, position
)
ON public.release_artists
TO kodoro_catalog_owner;

GRANT SELECT (
    id, title, "genreId",
    "durationSeconds", status
)
ON public.recordings
TO kodoro_catalog_owner;

GRANT SELECT (
    "recordingId", "artistId", role, position
)
ON public.recording_artists
TO kodoro_catalog_owner;

GRANT SELECT (
    id, slug, "stageName",
    biography, "countryCode", status
)
ON public.artists
TO kodoro_catalog_owner;

GRANT SELECT (
    id, slug, name
)
ON public.genres
TO kodoro_catalog_owner;

-- A release is visible only when all its recordings
-- are published and its credited artists are verified.

CREATE VIEW kodoro_catalog.public_releases
WITH (security_barrier = true)
AS
SELECT
    r.id,
    r.slug,
    r.title,
    r.description,
    r.type::text AS type,
    r."releaseDate" AS release_date,
    r."publishedAt" AS published_at,
    (
        SELECT count(*)::integer
        FROM public.release_tracks rt
        WHERE rt."releaseId" = r.id
    ) AS track_count
FROM public.releases r
WHERE r.status = 'PUBLISHED'
AND r."publishedAt" IS NOT NULL
AND r."publishedAt" <= CURRENT_TIMESTAMP
AND (
    r."releaseDate" IS NULL
    OR r."releaseDate" <=
       (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
)
AND EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    WHERE rt."releaseId" = r.id
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    JOIN public.recordings rec
      ON rec.id = rt."recordingId"
    WHERE rt."releaseId" = r.id
    AND rec.status <> 'PUBLISHED'
)
AND EXISTS (
    SELECT 1
    FROM public.release_artists ra
    JOIN public.artists a
      ON a.id = ra."artistId"
    WHERE ra."releaseId" = r.id
    AND ra.role = 'PRIMARY'
    AND a.status = 'VERIFIED'
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_artists ra
    JOIN public.artists a
      ON a.id = ra."artistId"
    WHERE ra."releaseId" = r.id
    AND a.status <> 'VERIFIED'
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    WHERE rt."releaseId" = r.id
    AND NOT EXISTS (
        SELECT 1
        FROM public.recording_artists ca
        JOIN public.artists a
          ON a.id = ca."artistId"
        WHERE ca."recordingId" = rt."recordingId"
        AND ca.role = 'PRIMARY'
        AND a.status = 'VERIFIED'
    )
)
AND NOT EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    JOIN public.recording_artists ca
      ON ca."recordingId" = rt."recordingId"
    JOIN public.artists a
      ON a.id = ca."artistId"
    WHERE rt."releaseId" = r.id
    AND a.status <> 'VERIFIED'
);

ALTER VIEW kodoro_catalog.public_releases
OWNER TO kodoro_catalog_owner;

-- Public recordings are reachable only through
-- an eligible public release.

CREATE VIEW kodoro_catalog.public_recordings
WITH (security_barrier = true)
AS
SELECT
    rec.id,
    rec.title,
    rec."durationSeconds" AS duration_seconds,
    g.slug AS genre_slug,
    g.name AS genre_name
FROM public.recordings rec
LEFT JOIN public.genres g
  ON g.id = rec."genreId"
WHERE rec.status = 'PUBLISHED'
AND EXISTS (
    SELECT 1
    FROM public.release_tracks rt
    JOIN kodoro_catalog.public_releases r
      ON r.id = rt."releaseId"
    WHERE rt."recordingId" = rec.id
);

ALTER VIEW kodoro_catalog.public_recordings
OWNER TO kodoro_catalog_owner;

CREATE VIEW kodoro_catalog.public_release_tracks
WITH (security_barrier = true)
AS
SELECT
    rt."releaseId" AS release_id,
    rt."recordingId" AS recording_id,
    rt."discNumber" AS disc_number,
    rt."trackNumber" AS track_number,
    rec.title,
    rec.duration_seconds,
    rec.genre_slug,
    rec.genre_name
FROM public.release_tracks rt
JOIN kodoro_catalog.public_releases r
  ON r.id = rt."releaseId"
JOIN kodoro_catalog.public_recordings rec
  ON rec.id = rt."recordingId";

ALTER VIEW kodoro_catalog.public_release_tracks
OWNER TO kodoro_catalog_owner;

CREATE VIEW kodoro_catalog.public_artists
WITH (security_barrier = true)
AS
SELECT
    a.id,
    a.slug,
    a."stageName" AS stage_name,
    a.biography,
    a."countryCode" AS country_code
FROM public.artists a
WHERE a.status = 'VERIFIED'
AND (
    EXISTS (
        SELECT 1
        FROM public.release_artists ra
        JOIN kodoro_catalog.public_releases r
          ON r.id = ra."releaseId"
        WHERE ra."artistId" = a.id
    )
    OR EXISTS (
        SELECT 1
        FROM public.recording_artists ca
        JOIN kodoro_catalog.public_recordings rec
          ON rec.id = ca."recordingId"
        WHERE ca."artistId" = a.id
    )
);

ALTER VIEW kodoro_catalog.public_artists
OWNER TO kodoro_catalog_owner;

CREATE VIEW kodoro_catalog.public_release_artists
WITH (security_barrier = true)
AS
SELECT
    ra."releaseId" AS release_id,
    a.id AS artist_id,
    a.slug,
    a.stage_name,
    ra.role::text AS role,
    ra.position
FROM public.release_artists ra
JOIN kodoro_catalog.public_releases r
  ON r.id = ra."releaseId"
JOIN kodoro_catalog.public_artists a
  ON a.id = ra."artistId";

ALTER VIEW kodoro_catalog.public_release_artists
OWNER TO kodoro_catalog_owner;

CREATE VIEW kodoro_catalog.public_recording_artists
WITH (security_barrier = true)
AS
SELECT
    ca."recordingId" AS recording_id,
    a.id AS artist_id,
    a.slug,
    a.stage_name,
    ca.role::text AS role,
    ca.position
FROM public.recording_artists ca
JOIN kodoro_catalog.public_recordings rec
  ON rec.id = ca."recordingId"
JOIN kodoro_catalog.public_artists a
  ON a.id = ca."artistId";

ALTER VIEW kodoro_catalog.public_recording_artists
OWNER TO kodoro_catalog_owner;

CREATE VIEW kodoro_catalog.public_genres
WITH (security_barrier = true)
AS
SELECT
    g.id,
    g.slug,
    g.name
FROM public.genres g;

ALTER VIEW kodoro_catalog.public_genres
OWNER TO kodoro_catalog_owner;

-- Runtime access: read-only views.

REVOKE ALL ON ALL TABLES IN SCHEMA kodoro_catalog
FROM PUBLIC, kodoro_app;

GRANT USAGE ON SCHEMA kodoro_catalog
TO kodoro_app;

GRANT SELECT ON
    kodoro_catalog.public_releases,
    kodoro_catalog.public_recordings,
    kodoro_catalog.public_release_tracks,
    kodoro_catalog.public_artists,
    kodoro_catalog.public_release_artists,
    kodoro_catalog.public_recording_artists,
    kodoro_catalog.public_genres
TO kodoro_app;

COMMIT;

