import {NextRequest} from "next/server";
import {BodyTooLarge,boundedBody,mappedStatus,profileContext,profileFailure,profileJson} from "../profile/_shared";
import {parseCommerceAction,parseCommerceSnapshot,matchesCommerceAction} from "../../../../features/artist-studio/services/release-commerce-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const ctx=profileContext(request,true);
 if(!ctx.ok)return ctx.response;
 if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json")return profileFailure(400);
 let body:unknown;
 try{body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,2048)));}
 catch(e){return profileFailure(e instanceof BodyTooLarge?413:400);}
 const action=parseCommerceAction(body);
 if(!action)return profileFailure(400);
 let res:Response;
 try{
  res=await fetch(ctx.base+"/auth/release-commerce",{
   method:"POST",headers:{Authorization:ctx.authorization,Accept:"application/json","Content-Type":"application/json"},
   body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000),
  });
 }catch{return profileFailure(503);}
 if(!res.ok)return profileFailure(mappedStatus(res.status));
 try{const snapshot=parseCommerceSnapshot(await res.json(),action.releaseId);return snapshot&&matchesCommerceAction(snapshot,action)?profileJson(snapshot):profileFailure(502);}
 catch{return profileFailure(502);}
}
