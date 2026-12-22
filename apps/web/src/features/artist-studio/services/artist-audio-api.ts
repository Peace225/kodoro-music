import { parseArtistAudioResponse,type ArtistAudioRequest,type DraftAudioSnapshot } from "./artist-audio-contract";
export class ArtistAudioApiError extends Error{
  constructor(public readonly status:number){super("Private audio request failed");}
}
export async function artistAudioRequest(input:ArtistAudioRequest,signal?:AbortSignal,file?:File):Promise<DraftAudioSnapshot>{
  let response:Response;
  try{
    const headers:Record<string,string>={Accept:"application/json"};
    if(input.action==="ATTACH")headers["Content-Type"]="application/octet-stream";
    response=await fetch("/api/local-listener/draft-audio?"+new URLSearchParams({...input}).toString(),{
      method:"POST",headers,body:file,credentials:"same-origin",cache:"no-store",redirect:"error",signal,
    });
  }catch{throw new ArtistAudioApiError(0);}
  if(!response.ok)throw new ArtistAudioApiError(response.status);
  try{
    const result=parseArtistAudioResponse(input,await response.json());
    if(result)return result;
  }catch{/* A malformed response cannot confirm storage. */}
  throw new ArtistAudioApiError(502);
}
