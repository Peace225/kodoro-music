/** @jest-environment node */

import {
  catalogIdSchema,
  catalogSlugSchema,
  catalogSchemas,
  releaseSchema,
  releaseListSchema,
  releaseDetailSchema,
  searchResultSchema,
} from "../catalog-contract";

const release = {
  id: "99999999-9999-4999-8999-999999999999",
  slug: "release-qa",
  title: "Release QA",
  description: null,
  type: "ALBUM",
  release_date: "2026-12-17",
  published_at: "2026-12-17T12:00:00.000Z",
  track_count: 3,
};

function emptyPage() {
  return {
    items: [],
    pagination: {
      page: 1,
      limit: 20,
      hasMore: false,
    },
  };
}

describe("Public music catalog contract", () => {
  test("all ten endpoint contracts are registered", () => {
    expect(Object.keys(catalogSchemas)).toHaveLength(10);
  });

  test("accepts a valid release", () => {
    expect(releaseSchema.safeParse(release).success)
      .toBe(true);
  });

  test("accepts an empty catalog", () => {
    expect(releaseListSchema.parse(emptyPage()))
      .toEqual(emptyPage());
  });

  test("rejects an unknown release type", () => {
    expect(releaseSchema.safeParse({
      ...release,
      type: "UNKNOWN",
    }).success).toBe(false);
  });

  test("rejects an invalid identifier", () => {
    expect(catalogIdSchema.safeParse("invalid").success)
      .toBe(false);
  });

  test("rejects an invalid slug", () => {
    expect(catalogSlugSchema.safeParse("../admin").success)
      .toBe(false);
  });

  test("rejects invalid pagination", () => {
    expect(releaseListSchema.safeParse({
      ...emptyPage(),
      pagination: {
        page: 0,
        limit: 100,
        hasMore: false,
      },
    }).success).toBe(false);
  });

  test("rejects items exceeding the page limit", () => {
    expect(releaseListSchema.safeParse({
      items: [release, release],
      pagination: {
        page: 1,
        limit: 1,
        hasMore: false,
      },
    }).success).toBe(false);
  });

  test("rejects negative track counts", () => {
    expect(releaseSchema.safeParse({
      ...release,
      track_count: -1,
    }).success).toBe(false);
  });

  test("rejects invalid publication dates", () => {
    expect(releaseSchema.safeParse({
      ...release,
      published_at: "invalid",
    }).success).toBe(false);
  });

  test("removes fields outside the public release contract", () => {
    const parsed = releaseSchema.parse({
      ...release,
      coverKey: "internal-qa-value",
      internalMetadata: "private-qa-value",
    });

    expect(parsed).not.toHaveProperty("coverKey");
    expect(parsed).not.toHaveProperty("internalMetadata");
  });

  test("accepts a release detail with independent pages", () => {
    expect(releaseDetailSchema.safeParse({
      release,
      tracks: emptyPage(),
      artists: emptyPage(),
    }).success).toBe(true);
  });

  test("accepts empty real search results", () => {
    expect(searchResultSchema.safeParse({
      query: "afro",
      releases: emptyPage(),
      recordings: emptyPage(),
      artists: emptyPage(),
    }).success).toBe(true);
  });

  test("rejects invalid search results", () => {
    expect(searchResultSchema.safeParse({
      query: "",
      releases: emptyPage(),
      recordings: emptyPage(),
      artists: emptyPage(),
    }).success).toBe(false);
  });
});
