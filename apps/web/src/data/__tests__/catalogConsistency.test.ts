import {
  INITIAL_TRACKS,
  CATALOG_GENRES,
} from "../catalogData";

import {
  EDITORIAL_COLLECTIONS,
} from "../editorialCollections";

import {
  STREAMING_MOODS,
  STREAMING_STATS,
} from "@/features/streaming/data/streamingShowcase";

describe("Ködörö Catalogue Consistency", () => {
  test("uses unique track identifiers", () => {
    const ids = INITIAL_TRACKS.map(track => track.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("uses declared musical genres", () => {
    for (const track of INITIAL_TRACKS) {
      expect(CATALOG_GENRES).toContain(track.genre);
    }
  });

  test("connects editorial collections to existing tracks", () => {
    for (const collection of EDITORIAL_COLLECTIONS) {
      expect(
        INITIAL_TRACKS.some(
          track => track.genre === collection.genre
        )
      ).toBe(true);
    }
  });

  test("keeps streaming genres aligned with catalogue", () => {
    expect(STREAMING_MOODS).toEqual(
      CATALOG_GENRES.filter(genre => genre !== "Tous")
    );
  });

  test("displays the real demonstration catalogue size", () => {
    expect(
      STREAMING_STATS.find(
        stat => stat.label === "Titres démo"
      )?.value
    ).toBe(String(INITIAL_TRACKS.length));
  });

  test("uses the correct brand spelling in demo titles", () => {
    expect(
      INITIAL_TRACKS.find(track => track.id === "1")?.title
    ).toBe("Ködörö Anthem");

    expect(
      INITIAL_TRACKS.find(track => track.id === "1")?.artist
    ).toBe("Ködörö All-Stars");
  });
});
