/** @jest-environment node */

import { catalogApi } from "../catalog-api";

const emptyPage = {
  items: [],
  pagination: {
    page: 1,
    limit: 20,
    hasMore: false,
  },
};

const id = "99999999-9999-4999-8999-999999999999";

describe("Public catalog API client", () => {
  const fetchMock = jest.spyOn(globalThis, "fetch");

  beforeEach(() => {
    fetchMock.mockReset();
  });

  afterAll(() => {
    fetchMock.mockRestore();
  });

  test.each([
    "releases",
    "singles",
    "albums",
    "eps",
    "artists",
    "genres",
  ] as const)("loads %s", async (endpoint) => {
    fetchMock.mockResolvedValue(
      Response.json(emptyPage)
    );

    expect(await catalogApi[endpoint]())
      .toEqual(emptyPage);

    expect(fetchMock.mock.calls[0]?.[0])
      .toBe("/api/local-catalog/" + endpoint);
  });

  test("serializes release filters", async () => {
    fetchMock.mockResolvedValue(
      Response.json(emptyPage)
    );

    await catalogApi.releases({
      page: 2,
      limit: 10,
      type: "ALBUM",
      genre: "afro",
      artist: "artist-qa",
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/local-catalog/releases?page=2&limit=10&type=ALBUM&genre=afro&artist=artist-qa"
    );
  });

  test("search uses encoded parameters", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        query: "afro music",
        releases: emptyPage,
        recordings: emptyPage,
        artists: emptyPage,
      })
    );

    const result = await catalogApi.search(
      " afro music "
    );

    expect(result.query).toBe("afro music");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/local-catalog/search?q=afro+music"
    );
  });

  test.each([
    ["release", "releases", "release-qa"],
    ["artist", "artists", "artist-qa"],
    ["recording", "recordings", id],
  ] as const)(
    "uses the correct detail endpoint for %s",
    async (method, route, identifier) => {
      fetchMock.mockResolvedValue(
        Response.json({}, { status: 404 })
      );

      await expect(
        catalogApi[method](identifier)
      ).rejects.toMatchObject({ status: 404 });

      expect(fetchMock.mock.calls[0]?.[0]).toBe(
        `/api/local-catalog/${route}/${identifier}`
      );
    }
  );

  test("rejects path traversal", async () => {
    await expect(
      catalogApi.release("../admin")
    ).rejects.toMatchObject({ status: 400 });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects invalid limits locally", async () => {
    await expect(
      catalogApi.releases({ limit: 51 })
    ).rejects.toMatchObject({ status: 400 });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects empty search locally", async () => {
    await expect(
      catalogApi.search(" ")
    ).rejects.toMatchObject({ status: 400 });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("omits session credentials", async () => {
    fetchMock.mockResolvedValue(
      Response.json(emptyPage)
    );

    await catalogApi.albums();

    const init = fetchMock.mock.calls[0]?.[1];

    expect(init).toMatchObject({
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
    });

    const headers = new Headers(init?.headers);

    expect(headers.has("authorization")).toBe(false);
    expect(headers.has("cookie")).toBe(false);
  });

  test("rejects invalid remote responses", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ invalid: true })
    );

    await expect(
      catalogApi.releases()
    ).rejects.toMatchObject({ status: 502 });
  });

  test("reports a backend outage without mock data", async () => {
    fetchMock.mockRejectedValue(
      new Error("QA connection failure")
    );

    await expect(
      catalogApi.releases()
    ).rejects.toMatchObject({ status: 503 });
  });

  test("reports rate limiting", async () => {
    fetchMock.mockResolvedValue(
      Response.json({}, { status: 429 })
    );

    await expect(
      catalogApi.search("afro")
    ).rejects.toMatchObject({ status: 429 });
  });

  test("supports cancellation", async () => {
    const controller = new AbortController();

    controller.abort();

    await expect(
      catalogApi.releases({}, controller.signal)
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
