import type {CatalogMarket} from "./catalog-market";
export type ReleaseType =
  | "SINGLE"
  | "EP"
  | "ALBUM";

export interface Pagination {
  page: number;
  limit: number;
  offset: number;
}

export interface CatalogQuery extends Pagination {
  type: ReleaseType | null;
  q: string | null;
  genre: string | null;
  artist: string | null;
  country?: CatalogMarket;
}

export interface CatalogPage<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    hasMore: boolean;
  };
}

export interface ReleaseRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  type: ReleaseType;
  release_date: string | null;
  published_at: Date;
  track_count: number;
}

export interface ArtistRow {
  id: string;
  slug: string;
  stage_name: string;
  biography: string | null;
  country_code: string | null;
}

export interface GenreRow {
  id: string;
  slug: string;
  name: string;
}

export interface RecordingRow {
  id: string;
  title: string;
  duration_seconds: number | null;
  genre_slug: string | null;
  genre_name: string | null;
}

export interface ReleaseTrackRow {
  release_id: string;
  recording_id: string;
  disc_number: number;
  track_number: number;
  title: string;
  duration_seconds: number | null;
  genre_slug: string | null;
  genre_name: string | null;
}

export interface ArtistCreditRow {
  artist_id: string;
  slug: string;
  stage_name: string;
  role: string;
  position: number;
}

export function paginate<T>(
  rows: T[],
  query: Pagination
): CatalogPage<T> {
  return {
    items: rows.slice(0, query.limit),
    pagination: {
      page: query.page,
      limit: query.limit,
      hasMore: rows.length > query.limit
    }
  };
}
