import { parsePlaylistRequest, parsePlaylistResponse, type PlaylistRequest, type PlaylistResult } from "./listener-playlists-contract";

export class PlaylistApiError extends Error {
  constructor(public readonly status: number) { super("Playlist request failed"); this.name = "PlaylistApiError"; }
}

export async function playlistRequest<T extends PlaylistRequest>(input: T, signal?: AbortSignal): Promise<PlaylistResult<T>> {
  const clean = parsePlaylistRequest(input);
  if (!clean) throw new PlaylistApiError(400);
  let response: Response;
  try {
    response = await fetch("/api/local-listener/playlists", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(clean),
      signal,
    });
  } catch { throw new PlaylistApiError(0); }
  if (!response.ok) throw new PlaylistApiError(response.status);
  try {
    const result = parsePlaylistResponse(input, await response.json());
    if (result) return result;
  } catch { /* Malformed success is never shown as saved. */ }
  throw new PlaylistApiError(502);
}

export function playlistErrorMessage(error: unknown) {
  const status = error instanceof PlaylistApiError ? error.status : 0;
  if (status === 401) return "Ta session a expiré. Reconnecte-toi.";
  if (status === 404) return "Cette playlist ou ce morceau n’est plus disponible.";
  if (status === 409) return "Limite atteinte : 50 playlists par compte, 250 morceaux par playlist.";
  if (status === 400) return "Vérifie le nom ou l’ordre des morceaux, puis réessaie.";
  if (status === 429) return "Trop de demandes. Attends un instant avant de réessayer.";
  return "Impossible de synchroniser les playlists. Réessaie.";
}
