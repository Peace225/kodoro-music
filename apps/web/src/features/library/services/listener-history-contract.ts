export type HistoryRequest =
  | { action: "READ" }
  | { action: "PREFERENCE"; enabled: boolean }
  | { action: "CLEAR" }
  | { action: "RECORD"; recordingId: string; revision: string };
export type HistoryEntry = { id: string; title: string; playedAt: string };
export type HistorySnapshot =
  | { enabled: false; revision: null; items: [] }
  | { enabled: true; revision: string; items: HistoryEntry[] };
export type HistoryResult<T extends HistoryRequest> =
  T extends { action: "RECORD" } ? { recorded: true } : HistorySnapshot;
const record = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x);

export function parseHistoryRequest(input: unknown): HistoryRequest | null {
  if (!record(input)) return null;
  const count = Object.keys(input).length;
  if ((input.action === "READ" || input.action === "CLEAR") && count === 1) return { action: input.action };
  if (input.action === "PREFERENCE" && count === 2 && typeof input.enabled === "boolean") {
    return { action: "PREFERENCE", enabled: input.enabled };
  }
  if (input.action === "RECORD" && count === 3 && uuid(input.recordingId) && uuid(input.revision)) {
    return { action: "RECORD", recordingId: input.recordingId.toLowerCase(), revision: input.revision.toLowerCase() };
  }
  return null;
}

export function parseHistoryResponse<T extends HistoryRequest>(request: T, value: unknown): HistoryResult<T> | null;
export function parseHistoryResponse(request: HistoryRequest, value: unknown): HistorySnapshot | { recorded: true } | null {
  if (!record(value)) return null;
  if (request.action === "RECORD") return value.recorded === true ? { recorded: true } : null;
  if (typeof value.enabled !== "boolean" || !Array.isArray(value.items) || value.items.length > 50) return null;
  if (request.action === "PREFERENCE" && value.enabled !== request.enabled) return null;
  if (request.action === "CLEAR" && value.items.length !== 0) return null;
  if (!value.enabled) return value.revision === null && value.items.length === 0 ? { enabled: false, revision: null, items: [] } : null;
  if (!uuid(value.revision)) return null;
  const seen = new Set<string>(), items: HistoryEntry[] = [];
  for (const row of value.items) {
    if (!record(row) || !uuid(row.id) || seen.has(row.id.toLowerCase()) || typeof row.title !== "string"
      || row.title.length > 500 || typeof row.playedAt !== "string" || row.playedAt.length > 40 || !Number.isFinite(Date.parse(row.playedAt))) return null;
    seen.add(row.id.toLowerCase());
    items.push({ id: row.id, title: row.title, playedAt: row.playedAt });
  }
  return { enabled: true, revision: value.revision, items };
}
