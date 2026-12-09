import {
  getEditorialChart,
  formatTrackDuration,
} from "../services/chartService";

import { INITIAL_TRACKS } from "@/data/catalogData";

describe("Ködörö Editorial Charts", () => {
  test("preserves editorial track order", () => {
    const result = getEditorialChart(INITIAL_TRACKS);

    expect(result.map(item => item.track.id)).toEqual(
      INITIAL_TRACKS.map(track => track.id)
    );
  });

  test("assigns sequential positions", () => {
    const result = getEditorialChart(INITIAL_TRACKS);

    expect(result.map(item => item.position)).toEqual(
      INITIAL_TRACKS.map((_, index) => index + 1)
    );
  });

  test("does not invent plays or trends", () => {
    for (const item of getEditorialChart(INITIAL_TRACKS)) {
      expect(item.plays).toBeNull();
      expect(item.trend).toBeNull();
      expect(item.source).toBe("editorial");
    }
  });

  test("respects the requested limit", () => {
    expect(
      getEditorialChart(INITIAL_TRACKS, "tracks", 3)
    ).toHaveLength(3);
  });

  test("rejects invalid limits", () => {
    expect(
      getEditorialChart(INITIAL_TRACKS, "tracks", -1)
    ).toEqual([]);
  });

  test("deduplicates artists", () => {
    const first = INITIAL_TRACKS[0];

    if (!first) throw new Error("Missing demo track");

    expect(
      getEditorialChart([
        first,
        { ...first, id: "another-track" },
      ], "artists")
    ).toHaveLength(1);
  });

  test("handles an empty catalogue", () => {
    expect(getEditorialChart([])).toEqual([]);
  });

  test("formats known durations", () => {
    expect(formatTrackDuration(185)).toBe("3:05");
  });

  test("does not invent missing durations", () => {
    expect(formatTrackDuration()).toBe("—");
    expect(formatTrackDuration(0)).toBe("—");
    expect(formatTrackDuration(Infinity)).toBe("—");
  });
});
