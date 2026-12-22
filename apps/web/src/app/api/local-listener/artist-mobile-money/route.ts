import {NextRequest} from "next/server";
import {BodyTooLarge,boundedBody,mappedStatus,profileContext,profileFailure,profileJson} from "../profile/_shared";
import {parseMobileMoneyAction,parseMobileMoneySnapshot,matchesMobileMoneyAction} from "../../../../features/artist-studio/services/artist-mobile-money-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const ctx=profileContext(request,true);
 if(!ctx.ok)return ctx.response;
 if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json")return profileFailure(400);
 let body:unknown;
 try{body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,1024)));}
 catch(e){return profileFailure(e instanceof BodyTooLarge?413:400);}
 const action=parseMobileMoneyAction(body);
 if(!action)return profileFailure(400);
 let res:Response;
 try{
  res=await fetch(ctx.base+"/auth/artist-mobile-money",{
   method:"POST",headers:{Authorization:ctx.authorization,Accept:"application/json","Content-Type":"application/json"},
   body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000),
  });
 }catch{return profileFailure(503);}
 if(!res.ok)return profileFailure(mappedStatus(res.status));
 try{const value=parseMobileMoneySnapshot(await res.json());return value&&matchesMobileMoneyAction(value,action)?profileJson(value):profileFailure(502);}
 catch{return profileFailure(502);}
}
