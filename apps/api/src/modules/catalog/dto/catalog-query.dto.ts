import {isCatalogMarket} from "../catalog-market";
import { BadRequestException } from "@nestjs/common";

import type {
  CatalogQuery,
  ReleaseType
} from "../catalog.types";

const RELEASE_TYPES = new Set<string>([
  "SINGLE",
  "EP",
  "ALBUM"
]);

const ALLOWED_KEYS = new Set([
  "page",
  "limit",
  "type",
  "q",
  "genre",
  "artist",
  "country"
]);

function invalid(field: string): never {
  throw new BadRequestException(
    `Invalid catalog parameter: ${field}`
  );
}

function positiveInteger(
  value: unknown,
  field: string,
  fallback: number,
  maximum: number
): number {
  if (value === undefined) {
    return fallback;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9][0-9]*$/.test(value)
  ) {
    return invalid(field);
  }

  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number > maximum
  ) {
    return invalid(field);
  }

  return number;
}

export function parseSlug(
  value: unknown,
  field = "slug"
): string {
  if (
    typeof value !== "string" ||
    value.length > 180 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  ) {
    return invalid(field);
  }

  return value;
}

export function parseRecordingId(
  value: unknown
): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  ) {
    return invalid("id");
  }

  return value.toLowerCase();
}

function optionalSlug(
  value: unknown,
  field: string
): string | null {
  return value === undefined
    ? null
    : parseSlug(value, field);
}

function parseSearch(
  value: unknown
): string | null {
  if (value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return invalid("q");
  }

  const normalized = value.trim();

  if (
    normalized.length < 2 ||
    normalized.length > 100 ||
    /[\u0000-\u001f\u007f]/.test(normalized)
  ) {
    return invalid("q");
  }

  return normalized;
}

export function parseCatalogQuery(
  raw: unknown,
  forcedType?: ReleaseType
): CatalogQuery {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw)
  ) {
    return invalid("query");
  }

  const query = raw as Record<string, unknown>;

  for (const key of Object.keys(query)) {
    if (!ALLOWED_KEYS.has(key)) {
      invalid(key);
    }
  }

  const page = positiveInteger(
    query.page, "page", 1, 1000
  );

  const limit = positiveInteger(
    query.limit, "limit", 20, 50
  );

  let type: ReleaseType | null = null;

  if (query.type !== undefined) {
    if (
      typeof query.type !== "string" ||
      !RELEASE_TYPES.has(query.type)
    ) {
      invalid("type");
    }

    type = query.type as ReleaseType;
  }

  if (forcedType) {
    if (type && type !== forcedType) {
      invalid("type");
    }

    type = forcedType;
  }

  const country=query.country;
  if(country!==undefined&&!isCatalogMarket(country))return invalid("country");
  return {
    page,
    limit,
    offset: (page - 1) * limit,
    type,
    q: parseSearch(query.q),
    genre: optionalSlug(query.genre, "genre"),
    artist: optionalSlug(query.artist, "artist"),
    ...(isCatalogMarket(country)?{country}:{})
  };
}
