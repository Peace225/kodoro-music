import { parseHistoryResponse, type HistoryRequest, type HistorySnapshot } from "./listener-history-contract";

type HistoryControls = Exclude<HistoryRequest, { action: "RECORD" }>;
export class HistoryApiError extends Error {
  constructor(public readonly status: number) { super("Listening history request failed"); }
}

export async function accountHistory(request: HistoryControls, signal?: AbortSignal): Promise<HistorySnapshot> {
  let response: Response;
  try {
    response = await fetch("/api/local-listener/history", {
      method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(request), signal,
    });
  } catch { throw new HistoryApiError(0); }
  if (!response.ok) throw new HistoryApiError(response.status);
  try {
    const parsed = parseHistoryResponse(request, await response.json());
    if (parsed) return parsed;
  } catch { /* Reject malformed successes. */ }
  throw new HistoryApiError(502);
}
