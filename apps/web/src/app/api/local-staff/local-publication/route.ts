import {NextRequest,NextResponse} from "next/server";
import {BodyTooLarge,boundedBody} from "../../local-listener/profile/_shared";
import {parseLocalPublicationAction,parseLocalPublicationResponse} from "../../../../features/admin/services/local-publication-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
const fail=(status:number)=>NextResponse.json({error:"Local test publication failed"},{status,headers});
export async function POST(request:NextRequest){
 if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")return fail(404);
 const u=request.nextUrl,port=Number(u.port),host=request.headers.get("host");
 if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||!Number.isInteger(port)||port<1024||port>65535||
  ![`127.0.0.1:${port}`,`localhost:${port}`].includes(host??"")||request.headers.get("origin")!=="http://"+host)return fail(403);
 const t=request.cookies.get("kodoro_local_staff_session")?.value;
 if(!t||!/^[A-Za-z0-9_-]{43}$/.test(t)||Buffer.from(t,"base64url").toString("base64url")!==t)return fail(401);
 const apiPort=Number(process.env.KODORO_LOCAL_SMS_PORT??"4000");
 if(!Number.isInteger(apiPort)||apiPort<1024||apiPort>65535)return fail(503);
 if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json"||[...u.searchParams].length)return fail(400);
 let body:unknown;try{body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,4096)));}catch(e){return fail(e instanceof BodyTooLarge?413:400);}
 const action=parseLocalPublicationAction(body);if(!action)return fail(400);
 try{
  const result=await fetch(`http://127.0.0.1:${apiPort}/api/v1/auth/local-staff/local-publication`,{method:"POST",headers:{Authorization:"Bearer "+t,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!result.ok)return fail([400,401,403,404,409,413,429,503].includes(result.status)?result.status:502);
  const clean=parseLocalPublicationResponse(action,await result.json());
  return clean?NextResponse.json(clean,{headers}):fail(502);
 }catch{return fail(503);}
}
