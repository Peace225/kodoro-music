import {
  PRIVACY_VERSION,
  createPreferences,
  parsePreferences,
} from "../data/privacyPreferences";

describe("Ködörö Privacy Preferences", () => {
  test("disables optional processing by default", () => {
    const preferences = createPreferences();

    expect(preferences.history).toBe(false);
    expect(preferences.analytics).toBe(false);
    expect(preferences.marketing).toBe(false);
  });

  test("keeps essential preferences enabled", () => {
    expect(
      createPreferences(false).essential
    ).toBe(true);
  });

  test("enables local history when authorized", () => {
    expect(
      createPreferences(true).history
    ).toBe(true);
  });

  test("uses the current preference version", () => {
    expect(
      createPreferences().version
    ).toBe(PRIVACY_VERSION);
  });

  test("restores valid stored preferences", () => {
    const preferences = createPreferences(true);

    expect(
      parsePreferences(JSON.stringify(preferences))
    ).toEqual(preferences);
  });

  test("rejects malformed storage", () => {
    expect(
      parsePreferences("invalid-json")
    ).toBeNull();
  });

  test("rejects outdated preference versions", () => {
    expect(
      parsePreferences(JSON.stringify({
        ...createPreferences(),
        version: 0,
      }))
    ).toBeNull();
  });

  test("rejects missing preferences", () => {
    expect(parsePreferences(null)).toBeNull();
  });

  test("rejects unsupported analytics activation", () => {
    expect(
      parsePreferences(JSON.stringify({
        ...createPreferences(),
        analytics: true,
      }))
    ).toBeNull();
  });

  test("rejects invalid timestamps", () => {
    expect(
      parsePreferences(JSON.stringify({
        ...createPreferences(),
        updatedAt: "invalid-date",
      }))
    ).toBeNull();
  });
});
