import { parseDraftResponse,type ArtistDraftRequest,type ArtistDraftResult } from "./artist-drafts-contract";

export class ArtistDraftApiError extends Error {
  constructor(public readonly status:number) {super("Artist drafts request failed");}
}
export async function artistDraftRequest<T extends ArtistDraftRequest>(action:T,signal?:AbortSignal):Promise<ArtistDraftResult<T>> {
  let response:Response;
  try {
    response=await fetch("/api/local-listener/artist-drafts",{
      method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",
      headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(action),signal,
    });
  } catch { throw new ArtistDraftApiError(0); }
  if(!response.ok) throw new ArtistDraftApiError(response.status);
  try {
    const result=parseDraftResponse(action,await response.json());
    if(result) return result;
  } catch { /* Reject malformed successes. */ }
  throw new ArtistDraftApiError(502);
}
