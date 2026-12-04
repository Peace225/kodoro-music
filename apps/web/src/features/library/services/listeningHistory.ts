import type { Track } from "@/hooks/useAudioPlayer";

import {
  isHistoryAllowed,
} from "@/features/privacy/services/privacyStorage";


export interface ListeningEntry {
  track: Track;
  playedAt: string;
}

const STORAGE_KEY = "kodoro:listening-history:v1";
const MAX_ENTRIES = 50;

export const HISTORY_EVENT = "kodoro:history-updated";

export function getListeningHistory(): ListeningEntry[] {
  if (typeof window === "undefined") return [];

  if (!isHistoryAllowed()) return [];

  try {
    const raw: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(raw)) return [];

    return raw.filter(
      (item): item is ListeningEntry =>
        Boolean(
          item &&
          typeof item.playedAt === "string" &&
          Number.isFinite(Date.parse(item.playedAt)) &&
          typeof item.track?.id === "string" &&
          typeof item.track?.title === "string" &&
          typeof item.track?.artist === "string" &&
          typeof item.track?.audioUrl === "string"
        )
    ).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

export function recordListening(track: Track): boolean {
  if (typeof window === "undefined") return false;

  if (!isHistoryAllowed()) return false;

  const history = getListeningHistory().filter(
    item => item.track.id !== track.id
  );

  const updated: ListeningEntry[] = [
    {
      track,
      playedAt: new Date().toISOString(),
    },
    ...history,
  ].slice(0, MAX_ENTRIES);

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updated)
    );

    window.dispatchEvent(new Event(HISTORY_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function clearListeningHistory(): boolean {
  if (typeof window === "undefined") return false;

  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(HISTORY_EVENT));
    return true;
  } catch {
    return false;
  }
}
