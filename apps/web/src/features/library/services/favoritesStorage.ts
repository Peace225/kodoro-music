import { INITIAL_TRACKS } from "@/data/catalogData";

export const FAVORITES_KEY =
  "kodoro:catalog:favorites:v1";

export const FAVORITES_EVENT =
  "kodoro:favorites-updated";

const validIds = new Set(
  INITIAL_TRACKS.map(track => track.id)
);

export function normalizeFavorites(
  value: unknown
): string[] {
  if (!Array.isArray(value)) return [];

  return Array.from(
    new Set(
      value.filter(
        (id): id is string =>
          typeof id === "string" &&
          validIds.has(id)
      )
    )
  );
}

export function readFavorites(): {
  ids: string[];
  error: boolean;
} {
  if (typeof window === "undefined") {
    return { ids: [], error: false };
  }

  try {
    const raw = localStorage.getItem(FAVORITES_KEY);

    if (raw === null) {
      return { ids: [], error: false };
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return { ids: [], error: true };
    }

    return {
      ids: normalizeFavorites(parsed),
      error: false,
    };
  } catch {
    return { ids: [], error: true };
  }
}

export function saveFavorites(ids: string[]): boolean {
  if (typeof window === "undefined") return false;

  try {
    const normalized = normalizeFavorites(ids);

    if (normalized.length === 0) {
      localStorage.removeItem(FAVORITES_KEY);
    } else {
      localStorage.setItem(
        FAVORITES_KEY,
        JSON.stringify(normalized)
      );
    }

    window.dispatchEvent(new Event(FAVORITES_EVENT));

    return true;
  } catch {
    return false;
  }
}

export function toggleStoredFavorite(
  id: string
): boolean {
  if (!validIds.has(id)) return false;

  const current = readFavorites();

  if (current.error) return false;

  const updated = current.ids.includes(id)
    ? current.ids.filter(item => item !== id)
    : [...current.ids, id];

  return saveFavorites(updated);
}

export function clearFavorites(): boolean {
  return saveFavorites([]);
}
