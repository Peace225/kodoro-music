import {
  parsePreferences,
  type PrivacyPreferences,
} from "../data/privacyPreferences";

export const PRIVACY_STORAGE_KEY =
  "kodoro:privacy-preferences:v1";

export const PRIVACY_EVENT =
  "kodoro:privacy-updated";

export const PRIVACY_OPEN_EVENT =
  "kodoro:privacy-open";

let historyBlocked = false;

export function getPrivacyPreferences():
  PrivacyPreferences | null {

  if (typeof window === "undefined") return null;

  try {
    const preferences = parsePreferences(
      localStorage.getItem(PRIVACY_STORAGE_KEY)
    );

    if (!preferences) return null;

    return historyBlocked
      ? { ...preferences, history: false }
      : preferences;

  } catch {
    return null;
  }
}

export function isHistoryAllowed(): boolean {
  return getPrivacyPreferences()?.history === true;
}

export function savePrivacyPreferences(
  preferences: PrivacyPreferences
): boolean {

  if (typeof window === "undefined") return false;

  const validated = parsePreferences(
    JSON.stringify(preferences)
  );

  if (!validated) return false;

  if (!validated.history) {
    historyBlocked = true;
  }

  try {
    localStorage.setItem(
      PRIVACY_STORAGE_KEY,
      JSON.stringify(validated)
    );

    historyBlocked = false;

    window.dispatchEvent(new Event(PRIVACY_EVENT));

    return true;

  } catch {

    if (!validated.history) {
      historyBlocked = true;
    }

    window.dispatchEvent(new Event(PRIVACY_EVENT));

    return false;
  }
}

export function openPrivacyPreferences() {
  if (typeof window === "undefined") return;

  window.dispatchEvent(new Event(PRIVACY_OPEN_EVENT));
}
