import type { Track } from "@/hooks/useAudioPlayer";

export interface SearchResult {
  track: Track;
  score: number;
}

export type SearchScope =
  | "all"
  | "tracks"
  | "artists"
  | "genres";

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function searchMusic(
  tracks: readonly Track[],
  query: string,
  scope: SearchScope = "all"
): SearchResult[] {
  const normalized = normalizeSearch(query);

  if (!normalized) {
    return tracks.map(track => ({
      track,
      score: 0,
    }));
  }

  const tokens = normalized
    .split(/\s+/)
    .filter(Boolean);

  return tracks
    .map(track => {
      const title = normalizeSearch(track.title);
      const artist = normalizeSearch(track.artist);
      const genre = normalizeSearch(track.genre || "");

      const fields =
        scope === "tracks"
          ? [{ value: title, weight: 10 }]
          : scope === "artists"
            ? [{ value: artist, weight: 8 }]
            : scope === "genres"
              ? [{ value: genre, weight: 5 }]
              : [
                  { value: title, weight: 10 },
                  { value: artist, weight: 8 },
                  { value: genre, weight: 5 },
                ];

      const everyTokenMatches = tokens.every(
        token =>
          fields.some(field =>
            field.value.includes(token)
          )
      );

      if (!everyTokenMatches) {
        return { track, score: 0 };
      }

      let score = 0;

      for (const field of fields) {
        if (field.value === normalized) {
          score += field.weight * 5;
        } else if (
          field.value.startsWith(normalized)
        ) {
          score += field.weight * 3;
        } else if (
          field.value.includes(normalized)
        ) {
          score += field.weight * 2;
        }

        for (const token of tokens) {
          if (field.value.includes(token)) {
            score += field.weight;
          }
        }
      }

      return { track, score };
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score);
}

export function searchArtists(
  tracks: readonly Track[],
  query: string
) {
  const groups = new Map<
    string,
    {
      name: string;
      coverUrl?: string;
      tracks: Track[];
    }
  >();

  for (const { track } of searchMusic(
    tracks,
    query,
    "artists"
  )) {
    const key = normalizeSearch(track.artist);
    const existing = groups.get(key);

    if (existing) {
      existing.tracks.push(track);
    } else {
      groups.set(key, {
        name: track.artist,
        coverUrl: track.coverUrl,
        tracks: [track],
      });
    }
  }

  return Array.from(groups.values());
}

export function searchGenres(
  tracks: readonly Track[],
  query: string
) {
  const groups = new Map<
    string,
    {
      name: string;
      tracks: Track[];
    }
  >();

  for (const { track } of searchMusic(
    tracks,
    query,
    "genres"
  )) {
    if (!track.genre) continue;

    const key = normalizeSearch(track.genre);
    const existing = groups.get(key);

    if (existing) {
      existing.tracks.push(track);
    } else {
      groups.set(key, {
        name: track.genre,
        tracks: [track],
      });
    }
  }

  return Array.from(groups.values());
}
