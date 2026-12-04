import type { Track } from "@/hooks/useAudioPlayer";

export type ChartMode = "tracks" | "artists";

export interface ChartEntry {
  position: number;
  track: Track;
  source: "editorial";
  plays: null;
  trend: null;
}

export function getEditorialChart(
  tracks: readonly Track[],
  mode: ChartMode = "tracks",
  limit = 10
): ChartEntry[] {
  if (!Number.isSafeInteger(limit) || limit <= 0) {
    return [];
  }

  const seen = new Set<string>();

  const unique = tracks.filter(track => {
    const key = mode === "artists"
      ? track.artist
          .normalize("NFC")
          .trim()
          .toLowerCase()
      : track.id;

    if (!key || seen.has(key)) return false;

    seen.add(key);

    return true;
  });

  return unique.slice(0, limit).map(
    (track, index) => ({
      position: index + 1,
      track,
      source: "editorial",
      plays: null,
      trend: null,
    })
  );
}

export function formatTrackDuration(
  duration?: number
): string {
  if (
    typeof duration !== "number" ||
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return "—";
  }

  const seconds = Math.floor(duration);

  return `${Math.floor(seconds / 60)}:${String(
    seconds % 60
  ).padStart(2, "0")}`;
}
