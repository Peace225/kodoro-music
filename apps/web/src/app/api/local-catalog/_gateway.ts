import {isCatalogMarket} from "../../../features/catalog/data/catalog-market";
import {
  catalogSchemas,
  catalogIdSchema,
  catalogSlugSchema,
  releaseTypeSchema,
  type CatalogEndpoint,
} from "../../../features/catalog/services/catalog-contract";

const RELEASE_KEYS = [
  "page", "limit", "type", "q", "genre", "artist", "country",
];

const LIST_KEYS = ["page", "limit", "q"];

const DETAIL_KEYS = ["page", "limit"];

const MAX_BODY = 2 * 1024 * 1024;

const HEADERS = {
  "Cache-Control": "no-store",
  "Pragma": "no-cache",
  "X-Content-Type-Options": "nosniff",
};

type Target =
  | {
      ok: true;
      endpoint: CatalogEndpoint;
      path: string;
      query: string;
    }
  | {
      ok: false;
      status: 400 | 404;
    };

function failure(status: number) {
  return Response.json(
    { error: "Music catalog request failed" },
    { status, headers: HEADERS }
  );
}

type LocalCatalogEnv = Readonly<{
  NODE_ENV?: string;
  KODORO_LOCAL_CATALOG?: string;
  KODORO_LOCAL_CATALOG_PORT?: string;
}>;

export function getLocalCatalogBase(
  env: LocalCatalogEnv
): string | null {
  if (
    env.NODE_ENV !== "development" ||
    env.KODORO_LOCAL_CATALOG !== "1"
  ) {
    return null;
  }

  const rawPort =
    env.KODORO_LOCAL_CATALOG_PORT ?? "4000";

  if (!/^[1-9][0-9]{3,4}$/.test(rawPort)) {
    return null;
  }

  const port = Number(rawPort);

  if (port < 1024 || port > 65535) {
    return null;
  }

  return `http://127.0.0.1:${port}/api/v1/catalog/`;
}

export function resolveCatalogTarget(
  segments: readonly string[],
  params: URLSearchParams
): Target {
  const [resource, identifier] = segments;

  let endpoint: CatalogEndpoint;
  let path: string;
  let allowed: readonly string[];
  let forcedType: string | undefined;

  if (segments.length === 1) {
    switch (resource) {
      case "releases":
      case "singles":
      case "albums":
      case "eps":
        endpoint = resource;
        path = resource;
        allowed = RELEASE_KEYS;

        forcedType =
          resource === "singles" ? "SINGLE" :
          resource === "albums" ? "ALBUM" :
          resource === "eps" ? "EP" : undefined;

        break;

      case "artists":
        endpoint = resource;
        path = resource;
        allowed = [...LIST_KEYS,"country"];
        break;
      case "genres":
      case "search":
        endpoint = resource;
        path = resource;
        allowed = LIST_KEYS;
        break;

      default:
        return { ok: false, status: 404 };
    }
  } else if (
    segments.length === 2 &&
    typeof identifier === "string"
  ) {
    switch (resource) {
      case "releases":
      case "artists":
        if (
          !catalogSlugSchema.safeParse(identifier).success
        ) {
          return { ok: false, status: 400 };
        }

        endpoint = resource === "releases"
          ? "releaseDetail" : "artistDetail";

        path = `${resource}/${identifier}`;

        allowed = resource === "artists"
          ? ["page", "limit", "type"]
          : DETAIL_KEYS;

        break;

      case "recordings":
        if (
          !catalogIdSchema.safeParse(identifier).success
        ) {
          return { ok: false, status: 400 };
        }

        endpoint = "recordingDetail";
        path = `recordings/${identifier.toLowerCase()}`;
        allowed = DETAIL_KEYS;
        break;

      default:
        return { ok: false, status: 404 };
    }
  } else {
    return { ok: false, status: 404 };
  }

  const clean = new URLSearchParams();

  for (const [key, raw] of params) {
    if (
      !allowed.includes(key) ||
      clean.has(key)
    ) {
      return { ok: false, status: 400 };
    }

    let value = raw;

    if (key === "page" || key === "limit") {
      const maximum = key === "page" ? 1000 : 50;

      if (
        !/^[1-9][0-9]*$/.test(value) ||
        !Number.isSafeInteger(Number(value)) ||
        Number(value) > maximum
      ) {
        return { ok: false, status: 400 };
      }
    }

    if (key === "type") {
      if (
        !releaseTypeSchema.safeParse(value).success ||
        (forcedType && forcedType !== value)
      ) {
        return { ok: false, status: 400 };
      }
    }

    if (key === "country" && !isCatalogMarket(value)) return {ok:false,status:400};
    if (key === "genre" || key === "artist") {
      if (!catalogSlugSchema.safeParse(value).success) {
        return { ok: false, status: 400 };
      }
    }

    if (key === "q") {
      value = value.trim();

      if (
        value.length < 2 ||
        value.length > 100 ||
        /[\u0000-\u001f\u007f]/.test(value)
      ) {
        return { ok: false, status: 400 };
      }
    }

    clean.set(key, value);
  }

  if (endpoint === "search" && !clean.has("q")) {
    return { ok: false, status: 400 };
  }

  return {
    ok: true,
    endpoint,
    path,
    query: clean.toString(),
  };
}

function isLocalRequest(
  request: Request,
  url: URL
): boolean {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");

  const match = /^(localhost|127\.0\.0\.1):([1-9][0-9]{3,4})$/.exec(host);

  if (!match) {
    return false;
  }

  const port = Number(match[2]);

  return (
    url.protocol === "http:" &&
    ["127.0.0.1", "localhost"].includes(url.hostname) &&
    Number.isInteger(port) &&
    port >= 1024 &&
    port <= 65535 &&
    Number(url.port) === port &&
    (origin === null || origin === `http://${host}`)
  );
}

async function boundedJson(
  response: Response
): Promise<unknown> {
  const contentType = response.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (
    contentType !== "application/json" ||
    !response.body
  ) {
    throw new Error("Invalid catalog response");
  }

  const declared = Number(
    response.headers.get("content-length") ?? "0"
  );

  if (
    !Number.isFinite(declared) ||
    declared < 0 ||
    declared > MAX_BODY
  ) {
    throw new Error("Invalid catalog response size");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder(
    "utf-8",
    { fatal: true }
  );

  let total = 0;
  let text = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) break;

      total += value.byteLength;

      if (total > MAX_BODY) {
        await reader.cancel();
        throw new Error("Catalog response too large");
      }

      text += decoder.decode(value, { stream: true });
    }

    text += decoder.decode();

    return JSON.parse(text) as unknown;
  } finally {
    reader.releaseLock();
  }
}

export async function handleLocalCatalogRequest(
  request: Request,
  segments: readonly string[],
  env: LocalCatalogEnv = process.env,
  fetcher: typeof fetch = fetch
): Promise<Response> {
  const base = getLocalCatalogBase(env);

  if (!base) {
    return failure(404);
  }

  if (request.method !== "GET") {
    return failure(405);
  }

  const url = new URL(request.url);

  if (!isLocalRequest(request, url)) {
    return failure(403);
  }

  if (url.search.length > 2048) {
    return failure(400);
  }

  const target = resolveCatalogTarget(
    segments,
    url.searchParams
  );

  if (!target.ok) {
    return failure(target.status);
  }

  const upstreamUrl = new URL(target.path, base);
  upstreamUrl.search = target.query;

  let upstream: Response;

  try {
    upstream = await fetcher(upstreamUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return failure(503);
  }

  if (upstream.status !== 200) {
    await upstream.body?.cancel().catch(() => undefined);

    return failure(
      [400, 404, 429, 503].includes(upstream.status)
        ? upstream.status
        : 502
    );
  }

  try {
    const payload = await boundedJson(upstream);

    const parsed =
      catalogSchemas[target.endpoint].safeParse(payload);

    if (!parsed.success) {
      return failure(502);
    }

    return Response.json(parsed.data, {
      headers: HEADERS,
    });
  } catch {
    return failure(502);
  }
}
