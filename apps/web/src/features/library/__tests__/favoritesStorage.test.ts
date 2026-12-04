import {
  FAVORITES_KEY,
  FAVORITES_EVENT,
  normalizeFavorites,
  readFavorites,
  saveFavorites,
  toggleStoredFavorite,
  clearFavorites,
} from "../services/favoritesStorage";

import { INITIAL_TRACKS } from "@/data/catalogData";

const id = INITIAL_TRACKS[0]!.id;

describe("Favorites storage", () => {

  beforeEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test("starts with empty favorites without writing", () => {
    expect(readFavorites()).toEqual({
      ids: [],
      error: false,
    });

    expect(localStorage.getItem(FAVORITES_KEY))
      .toBeNull();
  });

  test("adds a valid track", () => {
    expect(toggleStoredFavorite(id)).toBe(true);
    expect(readFavorites().ids).toEqual([id]);
  });

  test("removes an existing favorite", () => {
    toggleStoredFavorite(id);
    toggleStoredFavorite(id);

    expect(readFavorites().ids).toEqual([]);
  });

  test("rejects unknown track identifiers", () => {
    expect(toggleStoredFavorite("unknown-track"))
      .toBe(false);

    expect(readFavorites().ids).toEqual([]);
  });

  test("removes duplicates and invalid values", () => {
    expect(
      normalizeFavorites([
        id, id, null, 23, "unknown-track",
      ])
    ).toEqual([id]);
  });

  test("preserves existing stored favorites", () => {
    localStorage.setItem(
      FAVORITES_KEY,
      JSON.stringify([id])
    );

    expect(readFavorites().ids).toEqual([id]);
  });

  test("reports malformed storage", () => {
    localStorage.setItem(
      FAVORITES_KEY,
      "{invalid"
    );

    expect(readFavorites()).toEqual({
      ids: [],
      error: true,
    });

    expect(toggleStoredFavorite(id)).toBe(false);
  });

  test("clears all favorites", () => {
    saveFavorites([id]);

    expect(clearFavorites()).toBe(true);
    expect(localStorage.getItem(FAVORITES_KEY))
      .toBeNull();
  });

  test("notifies components after updates", () => {
    const handler = jest.fn();

    window.addEventListener(FAVORITES_EVENT, handler);

    try {
      saveFavorites([id]);
      expect(handler).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(
        FAVORITES_EVENT,
        handler
      );
    }
  });

  test("reports storage write failures", () => {
    jest.spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("Storage unavailable");
      });

    expect(saveFavorites([id])).toBe(false);
    expect(toggleStoredFavorite(id)).toBe(false);
  });

});
