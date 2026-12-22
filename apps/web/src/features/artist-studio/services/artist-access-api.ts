import { parseArtistAccessResponse, type ArtistAccessRequest, type ArtistApplication } from "./artist-access-contract";

export class ArtistAccessApiError extends Error {
  constructor(public readonly status: number) { super("Artist access request failed"); }
}

export async function artistAccessRequest(request: ArtistAccessRequest, signal?: AbortSignal): Promise<{ application: ArtistApplication | null }> {
  let response: Response;
  try {
    response = await fetch("/api/local-listener/artist-access", {
      method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(request), signal,
    });
  } catch { throw new ArtistAccessApiError(0); }
  if (!response.ok) throw new ArtistAccessApiError(response.status);
  try {
    const parsed = parseArtistAccessResponse(request, await response.json());
    if (parsed) return parsed;
  } catch { /* Reject malformed successes. */ }
  throw new ArtistAccessApiError(502);
}
