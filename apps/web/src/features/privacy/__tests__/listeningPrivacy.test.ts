import {
  createPreferences,
} from "../data/privacyPreferences";

import {
  savePrivacyPreferences,
  isHistoryAllowed,
  PRIVACY_STORAGE_KEY,
} from "../services/privacyStorage";

import {
  getListeningHistory,
  recordListening,
  clearListeningHistory,
} from "@/features/library/services/listeningHistory";

import type { Track } from "@/hooks/useAudioPlayer";

const HISTORY_KEY = "kodoro:listening-history:v1";

const track: Track = {
  id: "1",
  title: "Ködörö Anthem",
  artist: "Ködörö All-Stars",
  audioUrl: "/demo.mp3",
};

describe("Listening history privacy", () => {

  beforeEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    savePrivacyPreferences(createPreferences(false));
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test("denies history without consent", () => {
    expect(isHistoryAllowed()).toBe(false);
    expect(recordListening(track)).toBe(false);
    expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
  });

  test("denies history after explicit refusal", () => {
    savePrivacyPreferences(createPreferences(false));

    expect(recordListening(track)).toBe(false);
    expect(getListeningHistory()).toEqual([]);
  });

  test("allows recording with explicit consent", () => {
    savePrivacyPreferences(createPreferences(true));

    expect(recordListening(track)).toBe(true);
    expect(getListeningHistory()).toHaveLength(1);
  });

  test("hides previous history after withdrawal", () => {
    savePrivacyPreferences(createPreferences(true));
    recordListening(track);

    savePrivacyPreferences(createPreferences(false));

    expect(getListeningHistory()).toEqual([]);
    expect(recordListening(track)).toBe(false);
  });

  test("allows deletion without consent", () => {
    savePrivacyPreferences(createPreferences(true));
    recordListening(track);

    savePrivacyPreferences(createPreferences(false));

    expect(clearListeningHistory()).toBe(true);
    expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
  });

  test("rejects malformed stored preferences", () => {
    localStorage.setItem(PRIVACY_STORAGE_KEY, "{invalid");

    expect(isHistoryAllowed()).toBe(false);
    expect(recordListening(track)).toBe(false);
  });

  test("limits history to 50 distinct tracks", () => {
    savePrivacyPreferences(createPreferences(true));

    for (let i = 0; i < 60; i++) {
      recordListening({
        ...track,
        id: String(i),
      });
    }

    expect(getListeningHistory()).toHaveLength(50);
    expect(getListeningHistory()[0]?.track.id).toBe("59");
  });

  test("does not duplicate the same track", () => {
    savePrivacyPreferences(createPreferences(true));

    recordListening(track);
    recordListening(track);

    expect(getListeningHistory()).toHaveLength(1);
  });

  test("blocks history when saving withdrawal fails", () => {
    savePrivacyPreferences(createPreferences(true));
    recordListening(track);

    jest.spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("Storage unavailable");
      });

    expect(
      savePrivacyPreferences(createPreferences(false))
    ).toBe(false);

    expect(isHistoryAllowed()).toBe(false);
    expect(getListeningHistory()).toEqual([]);
    expect(recordListening(track)).toBe(false);
  });

});
