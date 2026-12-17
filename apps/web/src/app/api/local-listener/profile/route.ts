import { NextRequest } from "next/server";
import { isRecord } from "../../../../features/auth/services/listener-express-contract";
import { BodyTooLarge,boundedBody,profileBackend,profileContext,profileFailure,sanitizedProfile } from "./_shared";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:NextRequest){
  const ctx=profileContext(request,false);
  if(!ctx.ok)return ctx.response;
  try{return await sanitizedProfile(await profileBackend(ctx,"",{method:"GET"}));}
  catch{return profileFailure(503);}
}
export async function PATCH(request:NextRequest){
  const ctx=profileContext(request,true);
  if(!ctx.ok)return ctx.response;
  let value:unknown;
  try{
    if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return profileFailure(400);
    value=JSON.parse(new TextDecoder().decode(await boundedBody(request,4096)));
  }catch(error){return profileFailure(error instanceof BodyTooLarge?413:400);}
  if(!isRecord(value)||Object.keys(value).length!==4||
    Object.keys(value).some(key=>!["username","displayName","countryCode","biography"].includes(key))||
    typeof value.username!=="string"||!/^[a-z0-9_.-]{3,50}$/.test(value.username)||
    !(value.displayName===null||typeof value.displayName==="string"&&value.displayName.length<=120)||
    !(value.countryCode===null||typeof value.countryCode==="string"&&/^[A-Z]{2}$/.test(value.countryCode))||
    !(value.biography===null||typeof value.biography==="string"&&value.biography.length<=500))return profileFailure(400);
  try{return await sanitizedProfile(await profileBackend(ctx,"",{method:"PATCH",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(value)}));}
  catch{return profileFailure(503);}
}
