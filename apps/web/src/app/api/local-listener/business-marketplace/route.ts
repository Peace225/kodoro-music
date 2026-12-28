import {NextRequest} from "next/server";
import {boundedBody,BodyTooLarge,mappedStatus,profileFailure,profileJson,profileContext} from "../profile/_shared";
import {parsePrivateRequest,parsePrivateSnapshot} from "@/features/music-business/services/music-business-marketplace-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 const ctx=profileContext(req,true);if(!ctx.ok)return ctx.response;
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return profileFailure(400);
 let value:unknown;try{value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(req,8192)));}catch(e){return profileFailure(e instanceof BodyTooLarge?413:400);}
 const action=parsePrivateRequest(value);if(!action)return profileFailure(400);
 try{const res=await fetch(ctx.base+"/auth/music-business/private",{method:"POST",headers:{"Content-Type":"application/json",Authorization:ctx.authorization},body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!res.ok)return profileFailure(mappedStatus(res.status));
 const snapshot=parsePrivateSnapshot(await res.json());return snapshot?profileJson(snapshot):profileFailure(502);
 }catch{return profileFailure(503);}
}
