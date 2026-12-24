/** @jest-environment node */

import {
  getLocalCatalogBase,
  resolveCatalogTarget,
  handleLocalCatalogRequest,
} from "../../../../app/api/local-catalog/_gateway";

const DEV = {
  NODE_ENV: "development",
  KODORO_LOCAL_CATALOG: "1",
};

function request(query = "") {
  return new Request(
    `http://127.0.0.1:3001/api/local-catalog/releases${query}`,
    {
      headers: {
        host: "127.0.0.1:3001",
        cookie: "qa-test-cookie",
        authorization: "Bearer qa-test",
      },
    }
  );
}

const emptyPage = {
  items: [],
  pagination: {
    page: 1,
    limit: 20,
    hasMore: false,
  },
};

function mockFetch() {
  return jest.fn<
    ReturnType<typeof fetch>,
    Parameters<typeof fetch>
  >();
}

describe("Local music catalog gateway", () => {
  test("requires the explicit development flag", () => {
    expect(getLocalCatalogBase({})).toBeNull();

    expect(getLocalCatalogBase({
      ...DEV,
      NODE_ENV: "production",
    })).toBeNull();

    expect(getLocalCatalogBase(DEV)).toBe(
      "http://127.0.0.1:4000/api/v1/catalog/"
    );
  });

  test("rejects unsafe port configuration", () => {
    expect(getLocalCatalogBase({
      ...DEV,
      KODORO_LOCAL_CATALOG_PORT: "4000/other",
    })).toBeNull();
  });

  const routes: Array<[string[], string]> = [
    [["releases"], ""],
    [["singles"], ""],
    [["albums"], ""],
    [["eps"], ""],
    [["artists"], ""],
    [["genres"], ""],
    [["search"], "q=afro"],
    [["releases", "album-qa"], ""],
    [["artists", "artist-qa"], "type=ALBUM"],
    [[
      "recordings",
      "99999999-9999-4999-8999-999999999999",
    ], ""],
  ];

  test.each(routes)(
    "allows catalog route %j",
    (segments, query) => {
      expect(resolveCatalogTarget(
        segments,
        new URLSearchParams(query)
      ).ok).toBe(true);
    }
  );

  test.each([
    "page=0",
    "limit=51",
    "page=1&page=2",
    "q=a",
    "genre=../admin",
    "unknown=1",
    "type=OTHER",
  ])("rejects invalid query %s", (query) => {
    expect(resolveCatalogTarget(
      ["releases"],
      new URLSearchParams(query)
    ).ok).toBe(false);
  });

  test("rejects forbidden routes and identifiers", () => {
    for (const segments of [
      ["auth"],
      ["admin"],
      ["releases", "../admin"],
      ["recordings", "invalid"],
      ["https://external.invalid"],
    ]) {
      expect(resolveCatalogTarget(
        segments,
        new URLSearchParams()
      ).ok).toBe(false);
    }
  });

  test("rejects invalid endpoint-specific filters", () => {
    expect(resolveCatalogTarget(
      ["singles"],
      new URLSearchParams("type=ALBUM")
    ).ok).toBe(false);

    expect(resolveCatalogTarget(
      ["artists"],
      new URLSearchParams("genre=afro")
    ).ok).toBe(false);

    expect(resolveCatalogTarget(
      ["search"],
      new URLSearchParams()
    ).ok).toBe(false);
  });

  test("returns the real empty catalog without credentials", async () => {
    const fetcher = mockFetch();

    fetcher.mockResolvedValue(
      Response.json(emptyPage)
    );

    const response = await handleLocalCatalogRequest(
      request(),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(emptyPage);

    expect(response.headers.get("cache-control"))
      .toBe("no-store");

    const [url, init] = fetcher.mock.calls[0]!;

    expect(String(url)).toBe(
      "http://127.0.0.1:4000/api/v1/catalog/releases"
    );

    expect(init?.method).toBe("GET");
    expect(init?.redirect).toBe("error");
    expect(init?.credentials).toBe("omit");

    const headers = new Headers(init?.headers);

    expect(headers.has("cookie")).toBe(false);
    expect(headers.has("authorization")).toBe(false);
  });

  test("validates before calling the backend", async () => {
    const fetcher = mockFetch();

    const response = await handleLocalCatalogRequest(
      request("?page=0"),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  test("refuses a non-local host", async () => {
    const fetcher = mockFetch();

    const response = await handleLocalCatalogRequest(
      new Request(
        "http://external.invalid:3001/api/local-catalog/releases",
        {
          headers: {
            host: "external.invalid:3001",
          },
        }
      ),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });

  test("refuses writes", async () => {
    const fetcher = mockFetch();

    const response = await handleLocalCatalogRequest(
      new Request(
        "http://127.0.0.1:3001/api/local-catalog/releases",
        { method: "POST" }
      ),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(405);
    expect(fetcher).not.toHaveBeenCalled();
  });

  test("rejects an invalid upstream payload", async () => {
    const fetcher = mockFetch();

    fetcher.mockResolvedValue(
      Response.json({ unexpected: true })
    );

    const response = await handleLocalCatalogRequest(
      request(),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(502);
  });

  test("does not invent data during a backend outage", async () => {
    const fetcher = mockFetch();

    fetcher.mockRejectedValue(
      new Error("QA backend unavailable")
    );

    const response = await handleLocalCatalogRequest(
      request(),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(503);
  });

  test.each([400, 404, 429, 503])(
    "preserves safe upstream status %s",
    async (status) => {
      const fetcher = mockFetch();

      fetcher.mockResolvedValue(
        Response.json(
          { internalError: "QA private message" },
          { status }
        )
      );

      const response = await handleLocalCatalogRequest(
        request(),
        ["releases"],
        DEV,
        fetcher
      );

      expect(response.status).toBe(status);

      expect(await response.json()).toEqual({
        error: "Music catalog request failed",
      });
    }
  );
});

describe("Next.js local hostname normalization", () => {
  test.each([
    ["localhost", "127.0.0.1"],
    ["127.0.0.1", "localhost"],
  ])(
    "accepts local URL alias %s with host %s",
    async (hostname, host) => {
      const fetcher = mockFetch();

      fetcher.mockResolvedValue(
        Response.json(emptyPage)
      );

      const response = await handleLocalCatalogRequest(
        new Request(
          `http://${hostname}:3001/api/local-catalog/releases`,
          {
            headers: {
              host: `${host}:3001`,
              origin: `http://${host}:3001`,
            },
          }
        ),
        ["releases"],
        DEV,
        fetcher
      );

      expect(response.status).toBe(200);
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
  );

  test.each([
    {
      host: "localhost:3002",
      origin: "http://localhost:3002",
    },
    {
      host: "external.invalid:3001",
      origin: "http://external.invalid:3001",
    },
    {
      host: "localhost:3001",
      origin: "http://external.invalid",
    },
  ])("rejects mismatched local request %j", async (headers) => {
    const fetcher = mockFetch();

    const response = await handleLocalCatalogRequest(
      new Request(
        "http://127.0.0.1:3001/api/local-catalog/releases",
        { headers }
      ),
      ["releases"],
      DEV,
      fetcher
    );

    expect(response.status).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

test("country filters are explicit, validated and endpoint-scoped",()=>{
 expect(resolveCatalogTarget(["releases"],new URLSearchParams("country=CI")).ok).toBe(true);
 expect(resolveCatalogTarget(["artists"],new URLSearchParams("country=CF")).ok).toBe(true);
 for(const path of [["genres"],["search"],["artists","artiste-qa"]])expect(resolveCatalogTarget(path,new URLSearchParams("country=CI&q=afro")).ok).toBe(false);
 for(const query of ["country=CI&country=CF","country=FR","country=ci","country=CI%27"])expect(resolveCatalogTarget(["releases"],new URLSearchParams(query)).ok).toBe(false);
});
