import { NextRequest } from "next/server";
import { BodyTooLarge, boundedBody, mappedStatus, profileContext, profileFailure, profileJson } from "../profile/_shared";
import { MAX_AUDIO_BYTES, MIN_AUDIO_BYTES, parseArtistAudioRequest, parseArtistAudioResponse } from "../../../../features/artist-studio/services/artist-audio-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
let activeUploads=0;

export async function POST(request:NextRequest){
  const ctx=profileContext(request,true);
  if(!ctx.ok)return ctx.response;
  const params=request.nextUrl.searchParams;
  const values:Record<string,string>=Object.create(null);
  for(const [key,value] of params){
    if(Object.hasOwn(values,key))return profileFailure(400);
    values[key]=value;
  }
  const action=parseArtistAudioRequest(values);
  if(!action)return profileFailure(400);
  const upload=action.action==="ATTACH";
  if(upload&&request.headers.get("content-type")!=="application/octet-stream")return profileFailure(415);
  if(!upload&&request.body!==null)return profileFailure(400);
  if(upload&&activeUploads>=2)return profileFailure(503);
  if(upload)activeUploads++;
  try{
    let body:ArrayBuffer|undefined;
    try{
      if(upload){
        body=await boundedBody(request,MAX_AUDIO_BYTES);
        if(body.byteLength<MIN_AUDIO_BYTES)return profileFailure(400);
      }
    }catch(error){return profileFailure(error instanceof BodyTooLarge?413:400);}
    const input=new URLSearchParams({...action});
    const headers:Record<string,string>={Authorization:ctx.authorization,Accept:"application/json"};
    if(upload)headers["Content-Type"]="application/octet-stream";
    let response:Response;
    try{
      response=await fetch(ctx.base+"/auth/draft-audio?"+input.toString(),{
        method:"POST",headers,body,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000),
      });
    }catch{return profileFailure(503);}
    if(!response.ok)return profileFailure(response.status===415?415:mappedStatus(response.status));
    try{
      const clean=parseArtistAudioResponse(action,await response.json());
      return clean?profileJson(clean):profileFailure(502);
    }catch{return profileFailure(502);}
  }finally{if(upload)activeUploads--;}
}
