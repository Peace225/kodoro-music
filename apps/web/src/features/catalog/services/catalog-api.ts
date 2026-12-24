import {isCatalogMarket,type CatalogMarket} from "../data/catalog-market";
import {
  catalogIdSchema,
  catalogSlugSchema,
  catalogSchemas,
  releaseTypeSchema,
  type CatalogEndpoint,
  type CatalogReleaseType,
  type CatalogResponse,
} from "./catalog-contract";

const BASE = "/api/local-catalog";

export type CatalogPaginationQuery = {
  page?: number;
  limit?: number;
};

export type CatalogListQuery = CatalogPaginationQuery & {
  q?: string;
};

export type CatalogArtistQuery = CatalogListQuery & {country?:CatalogMarket};
export type CatalogReleaseQuery = CatalogListQuery & {
  country?:CatalogMarket;
  type?: CatalogReleaseType;
  genre?: string;
  artist?: string;
};

export type CatalogArtistDetailQuery =
  CatalogPaginationQuery & {
    type?: CatalogReleaseType;
  };

export class CatalogApiError extends Error {
  constructor(public readonly status: number) {
    const messages: Record<number, string> = {
      400: "Paramètres du catalogue invalides.",
      403: "Accès au catalogue refusé.",
      404: "Contenu musical introuvable.",
      429: "Trop de requêtes. Réessayez dans un instant.",
      502: "Réponse du catalogue invalide.",
      503: "Catalogue musical temporairement indisponible.",
    };

    super(
      messages[status] ??
      "Impossible de consulter le catalogue."
    );

    this.name = "CatalogApiError";
  }
}

function validatedSlug(value: string): string {
  if (!catalogSlugSchema.safeParse(value).success) {
    throw new CatalogApiError(400);
  }

  return value;
}

function validatedId(value: string): string {
  if (!catalogIdSchema.safeParse(value).success) {
    throw new CatalogApiError(400);
  }

  return value.toLowerCase();
}

function serializeQuery(query: object): string {
  const params = new URLSearchParams();

  for (const [key, raw] of Object.entries(query)) {
    if (raw === undefined) continue;

    const value: unknown = raw;

    switch (key) {
      case "page":
      case "limit": {
        const maximum = key === "page" ? 1000 : 50;

        if (
          typeof value !== "number" ||
          !Number.isInteger(value) ||
          value < 1 ||
          value > maximum
        ) {
          throw new CatalogApiError(400);
        }

        params.set(key, String(value));
        break;
      }

      case "q": {
        if (typeof value !== "string") {
          throw new CatalogApiError(400);
        }

        const q = value.trim();

        if (
          q.length < 2 ||
          q.length > 100 ||
          /[\u0000-\u001f\u007f]/.test(q)
        ) {
          throw new CatalogApiError(400);
        }

        params.set(key, q);
        break;
      }

      case "type": {
        const parsed = releaseTypeSchema.safeParse(value);

        if (!parsed.success) {
          throw new CatalogApiError(400);
        }

        params.set(key, parsed.data);
        break;
      }

      case "country": {
        if(!isCatalogMarket(value))throw new CatalogApiError(400);
        params.set(key,value);break;
      }
      case "genre":
      case "artist": {
        const parsed = catalogSlugSchema.safeParse(value);

        if (!parsed.success) {
          throw new CatalogApiError(400);
        }

        params.set(key, parsed.data);
        break;
      }

      default:
        throw new CatalogApiError(400);
    }
  }

  const result = params.toString();

  return result ? `?${result}` : "";
}

async function request<K extends CatalogEndpoint>(
  endpoint: K,
  path: string,
  query: object,
  signal?: AbortSignal
): Promise<CatalogResponse<K>> {
  const url = BASE + "/" + path + serializeQuery(query);

  signal?.throwIfAborted();

  let response: Response;

  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    signal?.throwIfAborted();
    throw new CatalogApiError(503);
  }

  if (response.status !== 200) {
    throw new CatalogApiError(
      [400, 403, 404, 429, 502, 503].includes(response.status)
        ? response.status
        : 502
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    signal?.throwIfAborted();
    throw new CatalogApiError(502);
  }

  signal?.throwIfAborted();

  const parsed = catalogSchemas[endpoint].safeParse(payload);

  if (!parsed.success) {
    throw new CatalogApiError(502);
  }

  return parsed.data as CatalogResponse<K>;
}

export const catalogApi = {
  releases(
    query: CatalogReleaseQuery = {},
    signal?: AbortSignal
  ) {
    return request("releases", "releases", query, signal);
  },

  singles(
    query: Omit<CatalogReleaseQuery, "type"> = {},
    signal?: AbortSignal
  ) {
    return request("singles", "singles", query, signal);
  },

  albums(
    query: Omit<CatalogReleaseQuery, "type"> = {},
    signal?: AbortSignal
  ) {
    return request("albums", "albums", query, signal);
  },

  eps(
    query: Omit<CatalogReleaseQuery, "type"> = {},
    signal?: AbortSignal
  ) {
    return request("eps", "eps", query, signal);
  },

  artists(
    query: CatalogArtistQuery = {},
    signal?: AbortSignal
  ) {
    return request("artists", "artists", query, signal);
  },

  genres(
    query: CatalogListQuery = {},
    signal?: AbortSignal
  ) {
    return request("genres", "genres", query, signal);
  },

  async release(
    slug: string,
    query: CatalogPaginationQuery = {},
    signal?: AbortSignal
  ) {
    return request(
      "releaseDetail",
      "releases/" + validatedSlug(slug),
      query,
      signal
    );
  },

  async artist(
    slug: string,
    query: CatalogArtistDetailQuery = {},
    signal?: AbortSignal
  ) {
    return request(
      "artistDetail",
      "artists/" + validatedSlug(slug),
      query,
      signal
    );
  },

  async recording(
    id: string,
    query: CatalogPaginationQuery = {},
    signal?: AbortSignal
  ) {
    return request(
      "recordingDetail",
      "recordings/" + validatedId(id),
      query,
      signal
    );
  },

  search(
    q: string,
    query: CatalogPaginationQuery = {},
    signal?: AbortSignal
  ) {
    return request(
      "search",
      "search",
      { ...query, q },
      signal
    );
  },
};
