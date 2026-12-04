import {
  normalizeSearch,
  searchMusic,
  searchArtists,
  searchGenres,
} from "../services/musicSearch";

import { INITIAL_TRACKS } from "@/data/catalogData";

describe("Ködörö Smart Search", () => {
  test("normalizes uppercase and accents", () => {
    expect(normalizeSearch("KÖDÖRÖ")).toBe("kodoro");
  });

  test("normalizes punctuation and spaces", () => {
    expect(
      normalizeSearch("  Afro-fusion centrafricaine! ")
    ).toBe("afro fusion centrafricaine");
  });

  test("returns all tracks for an empty query", () => {
    expect(
      searchMusic(INITIAL_TRACKS, "")
    ).toHaveLength(INITIAL_TRACKS.length);
  });

  test("searches music titles", () => {
    const results = searchMusic(
      INITIAL_TRACKS,
      "Bangui la Coquette"
    );

    expect(results[0]?.track.id).toBe("2");
  });

  test("searches artist names without accents", () => {
    const results = searchMusic(
      INITIAL_TRACKS,
      "Leopard",
      "artists"
    );

    expect(results[0]?.track.id).toBe("4");
  });

  test("searches musical genres", () => {
    const results = searchMusic(
      INITIAL_TRACKS,
      "rumba",
      "genres"
    );

    expect(results[0]?.track.id).toBe("2");
  });

  test("supports multiple search words", () => {
    const results = searchMusic(
      INITIAL_TRACKS,
      "Bangui Rumba"
    );

    expect(results[0]?.track.id).toBe("2");
  });

  test("ranks exact title matches first", () => {
    const results = searchMusic(
      INITIAL_TRACKS,
      "Ködörö Anthem"
    );

    expect(results[0]?.track.id).toBe("1");
  });

  test("returns no results for unknown queries", () => {
    expect(
      searchMusic(INITIAL_TRACKS, "zzzzzzzz")
    ).toEqual([]);
  });

  test("groups tracks by artist", () => {
    const results = searchArtists(
      INITIAL_TRACKS,
      "Oubangui"
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.name).toBe("Oubangui Vibe");
  });

  test("groups tracks by genre", () => {
    const results = searchGenres(
      INITIAL_TRACKS,
      "gospel"
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.tracks[0]?.id).toBe("5");
  });

  test("deduplicates artist groups", () => {
    const first = INITIAL_TRACKS[0];

    if (!first) {
      throw new Error("Missing catalogue track");
    }

    const results = searchArtists(
      [
        first,
        {
          ...first,
          id: "duplicate-artist-test",
          title: "Second morceau",
        },
      ],
      ""
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.tracks).toHaveLength(2);
  });
});
