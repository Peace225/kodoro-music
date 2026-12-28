import {NextRequest} from "next/server";
import {boundedBody,BodyTooLarge,mappedStatus,profileFailure,profileJson} from "../local-listener/profile/_shared";
import {getLocalPhoneRegistrationConfig} from "@/features/auth/data/local-phone-registration";
import {parsePublicRequest,parsePublicSnapshot} from "@/features/music-business/services/music-business-marketplace-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 const config=getLocalPhoneRegistrationConfig();if(!config||process.env.KODORO_LOCAL_CATALOG!=="1")return profileFailure(404);
 const host=req.headers.get("host"),u=req.nextUrl;
 if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||![`127.0.0.1:${u.port}`,`localhost:${u.port}`].includes(host??"")||req.headers.get("origin")!=="http://"+host)return profileFailure(403);
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return profileFailure(400);
 let value:unknown;try{value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(req,4096)));}catch(e){return profileFailure(e instanceof BodyTooLarge?413:400);}
 const action=parsePublicRequest(value);if(!action)return profileFailure(400);
 try{const res=await fetch(config.apiBaseUrl+"/auth/music-business/public",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!res.ok)return profileFailure(mappedStatus(res.status));
 const snapshot=parsePublicSnapshot(await res.json());return snapshot?profileJson(snapshot):profileFailure(502);
 }catch{return profileFailure(503);}
}
