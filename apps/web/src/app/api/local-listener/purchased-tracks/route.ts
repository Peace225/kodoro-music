import {NextRequest} from "next/server";
import {mappedStatus,profileContext,profileFailure,profileJson} from "../profile/_shared";
import {parsePurchasedTracks,purchaseIdValid} from "../../../../features/library/services/purchased-audio-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const ctx=profileContext(request,false);if(!ctx.ok)return ctx.response;
 const site=request.headers.get("sec-fetch-site");
 if(site!==null&&site!=="same-origin")return profileFailure(403);
 const id=request.nextUrl.searchParams.get("purchaseId");
 if([...request.nextUrl.searchParams].length!==1||!purchaseIdValid(id))return profileFailure(400);
 try{
  const res=await fetch(ctx.base+"/auth/purchased-audio/tracks?"+new URLSearchParams({purchaseId:id}),{headers:{Authorization:ctx.authorization},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!res.ok)return profileFailure(mappedStatus(res.status));
  const result=parsePurchasedTracks(await res.json(),id);
  return result?profileJson(result):profileFailure(502);
 }catch{return profileFailure(503);}
}
