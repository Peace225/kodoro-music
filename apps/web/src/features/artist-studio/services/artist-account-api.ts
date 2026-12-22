import {parseArtistWorkspace,type ArtistAccountRequest,type Workspace} from "./artist-account-contract";
export class ArtistAccountApiError extends Error{
 constructor(public readonly status:number){super("Artist workspace request failed");}
}
export async function artistWorkspace(action:ArtistAccountRequest,signal?:AbortSignal):Promise<Workspace>{
 let res:Response;
 try{
  res=await fetch("/api/local-listener/artist-account",{method:"POST",credentials:"same-origin",cache:"no-store",
   redirect:"error",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(action),signal});
 }catch{throw new ArtistAccountApiError(0);}
 if(!res.ok)throw new ArtistAccountApiError(res.status);
 try{const value=parseArtistWorkspace(await res.json());if(value)return value;}catch{/* fail closed */}
 throw new ArtistAccountApiError(502);
}
