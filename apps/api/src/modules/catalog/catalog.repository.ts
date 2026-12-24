import { Injectable } from "@nestjs/common";

import { DatabaseService } from "../../database/database.service";

import type {
  ArtistRow,
  ArtistCreditRow,
  CatalogQuery,
  GenreRow,
  RecordingRow,
  ReleaseRow,
  ReleaseTrackRow
} from "./catalog.types";

@Injectable()
export class CatalogRepository {
  constructor(
    private readonly database: DatabaseService
  ) {}

  async listReleases(
    query: CatalogQuery
  ): Promise<ReleaseRow[]> {
    return this.database.getClient()
      .$queryRaw<ReleaseRow[]>`
        SELECT
          r.id,
          r.slug,
          r.title,
          r.description,
          r.type,
          r.release_date::text AS release_date,
          r.published_at,
          r.track_count
        FROM kodoro_catalog.public_releases r
        WHERE (
          ${query.type}::text IS NULL
          OR r.type = ${query.type}::text
        )
        AND (
          ${query.q}::text IS NULL
          OR strpos(
            lower(r.title),
            lower(${query.q}::text)
          ) > 0
          OR EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_release_artists a
            WHERE a.release_id = r.id
            AND strpos(
              lower(a.stage_name),
              lower(${query.q}::text)
            ) > 0
          )
        )
        AND (
          ${query.genre}::text IS NULL
          OR EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_release_tracks t
            WHERE t.release_id = r.id
            AND t.genre_slug = ${query.genre}::text
          )
        )
        AND (
          ${query.artist}::text IS NULL
          OR EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_release_artists a
            WHERE a.release_id = r.id
            AND a.slug = ${query.artist}::text
          )
        )
        AND (
          ${query.country ?? null}::text IS NULL OR EXISTS (
            SELECT 1 FROM kodoro_catalog.public_release_artists credit
            JOIN kodoro_catalog.public_artists artist ON artist.id=credit.artist_id
            WHERE credit.release_id=r.id AND artist.country_code=${query.country ?? null}::text
          )
        )
        ORDER BY r.published_at DESC, r.id ASC
        LIMIT ${query.limit + 1}::integer
        OFFSET ${query.offset}::integer
      `;
  }

  async findRelease(
    slug: string
  ): Promise<ReleaseRow | null> {
    const rows = await this.database.getClient()
      .$queryRaw<ReleaseRow[]>`
        SELECT
          id, slug, title, description, type,
          release_date::text AS release_date,
          published_at, track_count
        FROM kodoro_catalog.public_releases
        WHERE slug = ${slug}
        LIMIT 1
      `;

    return rows[0] ?? null;
  }

  async listReleaseTracks(
    releaseId: string,
    limit: number,
    offset: number
  ): Promise<ReleaseTrackRow[]> {
    return this.database.getClient()
      .$queryRaw<ReleaseTrackRow[]>`
        SELECT
          release_id, recording_id,
          disc_number, track_number,
          title, duration_seconds,
          genre_slug, genre_name
        FROM kodoro_catalog.public_release_tracks
        WHERE release_id = ${releaseId}::uuid
        ORDER BY disc_number, track_number, recording_id
        LIMIT ${limit}::integer
        OFFSET ${offset}::integer
      `;
  }

  async listReleaseArtists(
    releaseId: string,
    limit: number,
    offset: number
  ): Promise<ArtistCreditRow[]> {
    return this.database.getClient()
      .$queryRaw<ArtistCreditRow[]>`
        SELECT
          artist_id, slug, stage_name,
          role, position
        FROM kodoro_catalog.public_release_artists
        WHERE release_id = ${releaseId}::uuid
        ORDER BY position, artist_id, role
        LIMIT ${limit}::integer
        OFFSET ${offset}::integer
      `;
  }

  async listArtists(
    query: CatalogQuery
  ): Promise<ArtistRow[]> {
    return this.database.getClient()
      .$queryRaw<ArtistRow[]>`
        SELECT
          id, slug, stage_name,
          biography, country_code
        FROM kodoro_catalog.public_artists
        WHERE (
          ${query.q}::text IS NULL
          OR strpos(
            lower(stage_name),
            lower(${query.q}::text)
          ) > 0
        )
        AND (
          ${query.country ?? null}::text IS NULL OR country_code=${query.country ?? null}::text
        )
        ORDER BY lower(stage_name), id
        LIMIT ${query.limit + 1}::integer
        OFFSET ${query.offset}::integer
      `;
  }

  async findArtist(
    slug: string
  ): Promise<ArtistRow | null> {
    const rows = await this.database.getClient()
      .$queryRaw<ArtistRow[]>`
        SELECT
          id, slug, stage_name,
          biography, country_code
        FROM kodoro_catalog.public_artists
        WHERE slug = ${slug}
        LIMIT 1
      `;

    return rows[0] ?? null;
  }

  async findRecording(
    id: string
  ): Promise<RecordingRow | null> {
    const rows = await this.database.getClient()
      .$queryRaw<RecordingRow[]>`
        SELECT
          id, title, duration_seconds,
          genre_slug, genre_name
        FROM kodoro_catalog.public_recordings
        WHERE id = ${id}::uuid
        LIMIT 1
      `;

    return rows[0] ?? null;
  }

  async listRecordings(
    query: CatalogQuery
  ): Promise<RecordingRow[]> {
    return this.database.getClient()
      .$queryRaw<RecordingRow[]>`
        SELECT
          r.id, r.title, r.duration_seconds,
          r.genre_slug, r.genre_name
        FROM kodoro_catalog.public_recordings r
        WHERE (
          ${query.q}::text IS NULL
          OR strpos(
            lower(r.title),
            lower(${query.q}::text)
          ) > 0
          OR EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_recording_artists a
            WHERE a.recording_id = r.id
            AND strpos(
              lower(a.stage_name),
              lower(${query.q}::text)
            ) > 0
          )
        )
        AND (
          ${query.genre}::text IS NULL
          OR r.genre_slug = ${query.genre}::text
        )
        AND (
          ${query.artist}::text IS NULL
          OR EXISTS (
            SELECT 1
            FROM kodoro_catalog.public_recording_artists a
            WHERE a.recording_id = r.id
            AND a.slug = ${query.artist}::text
          )
        )
        ORDER BY lower(r.title), r.id
        LIMIT ${query.limit + 1}::integer
        OFFSET ${query.offset}::integer
      `;
  }

  async listRecordingArtists(
    recordingId: string,
    limit: number,
    offset: number
  ): Promise<ArtistCreditRow[]> {
    return this.database.getClient()
      .$queryRaw<ArtistCreditRow[]>`
        SELECT
          artist_id, slug, stage_name,
          role, position
        FROM kodoro_catalog.public_recording_artists
        WHERE recording_id = ${recordingId}::uuid
        ORDER BY position, artist_id, role
        LIMIT ${limit}::integer
        OFFSET ${offset}::integer
      `;
  }

  async listGenres(
    query: CatalogQuery
  ): Promise<GenreRow[]> {
    return this.database.getClient()
      .$queryRaw<GenreRow[]>`
        SELECT id, slug, name
        FROM kodoro_catalog.public_genres
        WHERE (
          ${query.q}::text IS NULL
          OR strpos(
            lower(name),
            lower(${query.q}::text)
          ) > 0
        )
        ORDER BY lower(name), id
        LIMIT ${query.limit + 1}::integer
        OFFSET ${query.offset}::integer
      `;
  }
}
