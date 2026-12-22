import { NextRequest } from "next/server";
import { BodyTooLarge,boundedBody,mappedStatus,profileContext,profileFailure,profileJson } from "../profile/_shared";
import { exactKeys,isKind,isPage,isRecord,isTargetId,parseFavoritePage,parseFavoriteStatus } from "../../../../features/library/services/listener-favorites-contract";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const ctx=profileContext(request,true);if(!ctx.ok)return ctx.response;
 let value:unknown;
 try{
  if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json")return profileFailure(400);
  value=JSON.parse(new TextDecoder().decode(await boundedBody(request,2048)));
 }catch(e){return profileFailure(e instanceof BodyTooLarge?413:400);}
 if(!isRecord(value)||!isKind(value.kind))return profileFailure(400);
 const kind=value.kind;
 let path:string,init:RequestInit,limit:number|undefined,expected:boolean|undefined;
 if(value.action==="list"&&exactKeys(value,["action","kind","page","limit"])&&isPage(value.page,1000)&&isPage(value.limit,50)){
  limit=value.limit;path="?"+new URLSearchParams({kind,page:String(value.page),limit:String(limit)});
  init={method:"GET"};
 }else if(value.action==="status"&&exactKeys(value,["action","kind","targetId"])&&isTargetId(value.targetId)){
  path="/status?"+new URLSearchParams({kind,targetId:value.targetId});init={method:"GET"};
 }else if(value.action==="set"&&exactKeys(value,["action","kind","targetId","enabled"])&&isTargetId(value.targetId)&&typeof value.enabled==="boolean"){
  expected=value.enabled;path="";init={method:"PUT",body:JSON.stringify({kind,targetId:value.targetId,enabled:expected})};
 }else return profileFailure(400);
 try{
  const res=await fetch(ctx.base+"/auth/favorites"+path,{...init,headers:{Authorization:ctx.authorization,"Content-Type":"application/json",Accept:"application/json"},
   cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!res.ok)return profileFailure(mappedStatus(res.status));
  let raw:unknown;
  try{raw=await res.json();}catch{return profileFailure(502);}
  if(limit!==undefined){
   const result=parseFavoritePage(raw,kind,limit);return result?profileJson(result):profileFailure(502);
  }
  const result=parseFavoriteStatus(raw);
  return result&&(expected===undefined||result.isFavorite===expected)?profileJson(result):profileFailure(502);
 }catch{return profileFailure(503);}
}
