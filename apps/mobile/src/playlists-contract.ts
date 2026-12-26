export type PlaylistRequest =
  | { action: "LIST" }
  | { action: "CREATE"; name: string }
  | { action: "GET" | "DELETE"; playlistId: string }
  | { action: "RENAME"; playlistId: string; name: string }
  | { action: "ADD" | "REMOVE"; playlistId: string; recordingId: string }
  | { action: "MOVE"; playlistId: string; recordingId: string; position: number };

export type PlaylistSummary = { id: string; name: string; updatedAt: string; trackCount: number };
export type PlaylistTrack = { id: string; title: string; durationSeconds: number | null; genreName: string | null };
export type PlaylistDetail = Omit<PlaylistSummary, "trackCount"> & { tracks: PlaylistTrack[] };
export type PlaylistResult<T extends PlaylistRequest> =
  T extends { action: "LIST" } ? { items: PlaylistSummary[] }
    : T extends { action: "GET" } ? PlaylistDetail : { id: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function exact(obj: Record<string, unknown>, ...keys: string[]) {
  return Object.keys(obj).length === keys.length && keys.every(key => Object.hasOwn(obj, key));
}

export function isPlaylistUuid(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
}

function nameOf(value: unknown) {
  if (typeof value !== "string" || value.length > 300) return null;
  const clean = value.trim();
  if (clean.length < 1 || [...clean].length > 100 || /[\x00-\x1f\x7f-\x9f]/.test(clean)) return null;
  // Reject lone surrogate code units before the JSON/UTF-8 database boundary.
  if ([...clean].some(char => char.length === 1 && /[\ud800-\udfff]/.test(char))) return null;
  return clean;
}

function int(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function parsePlaylistRequest(value: unknown): PlaylistRequest | null {
  if (!isObject(value)) return null;
  const action = value.action;
  if (action === "LIST") return exact(value, "action") ? { action } : null;
  if (action === "CREATE") {
    const name = nameOf(value.name);
    return name && exact(value, "action", "name") ? { action, name } : null;
  }
  if (!isPlaylistUuid(value.playlistId)) return null;
  const playlistId = value.playlistId.toLowerCase();
  if (action === "GET" || action === "DELETE") {
    return exact(value, "action", "playlistId") ? { action, playlistId } : null;
  }
  if (action === "RENAME") {
    const name = nameOf(value.name);
    return name && exact(value, "action", "playlistId", "name") ? { action, playlistId, name } : null;
  }
  if (!isPlaylistUuid(value.recordingId)) return null;
  const recordingId = value.recordingId.toLowerCase();
  if (action === "ADD" || action === "REMOVE") {
    return exact(value, "action", "playlistId", "recordingId") ? { action, playlistId, recordingId } : null;
  }
  if (action === "MOVE" && exact(value, "action", "playlistId", "recordingId", "position") && int(value.position, 1, 250)) {
    return { action, playlistId, recordingId, position: value.position };
  }
  return null;
}

function playlistCore(value: unknown) {
  if (!isObject(value) || !isPlaylistUuid(value.id) || typeof value.name !== "string"
      || nameOf(value.name) !== value.name
      || typeof value.updatedAt !== "string" || value.updatedAt.length > 40
      || !Number.isFinite(Date.parse(value.updatedAt))) return null;
  return { id: value.id, name: value.name, updatedAt: value.updatedAt };
}

function trackOf(value: unknown): PlaylistTrack | null {
  if (!isObject(value) || !isPlaylistUuid(value.id) || typeof value.title !== "string" || value.title.length > 500
    || !(value.durationSeconds === null || int(value.durationSeconds, 0, 2_147_483_647))
    || !(value.genreName === null || typeof value.genreName === "string" && value.genreName.length <= 500)) return null;
  return { id: value.id, title: value.title, durationSeconds: value.durationSeconds, genreName: value.genreName };
}

export function parsePlaylistResponse<T extends PlaylistRequest>(request: T, value: unknown): PlaylistResult<T> | null;
export function parsePlaylistResponse(request: PlaylistRequest, value: unknown): { items: PlaylistSummary[] } | PlaylistDetail | { id: string } | null {
  if (!isObject(value)) return null;
  if (request.action === "LIST") {
    if (!Array.isArray(value.items) || value.items.length > 50) return null;
    const seen = new Set<string>(), items: PlaylistSummary[] = [];
    for (const item of value.items) {
      const base = playlistCore(item);
      if (!base || !isObject(item) || !int(item.trackCount, 0, 250) || seen.has(base.id)) return null;
      seen.add(base.id);
      items.push({ ...base, trackCount: item.trackCount });
    }
    return { items };
  }
  if (!isPlaylistUuid(value.id) || ("playlistId" in request && value.id.toLowerCase() !== request.playlistId.toLowerCase())) return null;
  if (request.action !== "GET") return { id: value.id };
  const base = playlistCore(value);
  if (!base || !Array.isArray(value.tracks) || value.tracks.length > 250) return null;
  const seen = new Set<string>(), tracks: PlaylistTrack[] = [];
  for (const item of value.tracks) {
    const track = trackOf(item);
    if (!track || seen.has(track.id)) return null;
    seen.add(track.id);
    tracks.push(track);
  }
  return { ...base, tracks };
}
