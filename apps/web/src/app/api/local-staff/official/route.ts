import {NextRequest,NextResponse} from "next/server";
import {BodyTooLarge,boundedBody} from "../../local-listener/profile/_shared";
import {MAX_OFFICIAL_AUDIO,MIN_OFFICIAL_AUDIO,officialId,parseOfficialAction,parseOfficialResponse,type OfficialAction} from "../../../../features/admin/services/official-catalog-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
const fail=(status:number)=>NextResponse.json({error:"Official catalog unavailable"},{status,headers});
const success=(v:object)=>NextResponse.json(v,{headers});
const code=(s:number)=>[400,401,403,404,409,413,415,429,503].includes(s)?s:502;
let uploads=0;
function context(request:NextRequest){
 if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")return fail(404);
 const u=request.nextUrl,port=Number(u.port),host=request.headers.get("host");
 if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||!Number.isInteger(port)||port<1024||port>65535||
  ![`127.0.0.1:${port}`,`localhost:${port}`].includes(host??"")||request.headers.get("origin")!=="http://"+host)return fail(403);
 const t=request.cookies.get("kodoro_local_staff_session")?.value;
 if(!t||!/^[A-Za-z0-9_-]{43}$/.test(t)||Buffer.from(t,"base64url").toString("base64url")!==t)return fail(401);
 const apiPort=Number(process.env.KODORO_LOCAL_SMS_PORT??"4000");
 if(!Number.isInteger(apiPort)||apiPort<1024||apiPort>65535)return fail(503);
 return {base:`http://127.0.0.1:${apiPort}/api/v1/auth/local-staff/official`,authorization:"Bearer "+t};
}
async function call(ctx:{base:string;authorization:string},action:OfficialAction,body?:ArrayBuffer){
 const upload=action.action==="ATTACH";
 try{
  const res=await fetch(ctx.base+(upload?"/audio?trackId="+encodeURIComponent(action.trackId):""),{method:"POST",headers:{"Content-Type":upload?"application/octet-stream":"application/json",Accept:"application/json",Authorization:ctx.authorization},body:upload?body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(upload?45000:15000)});
  if(!res.ok)return fail(code(res.status));
  const clean=parseOfficialResponse(action,await res.json());return clean?success(clean):fail(502);
 }catch{return fail(503);}
}
export async function POST(request:NextRequest){
 const ctx=context(request);if(ctx instanceof NextResponse)return ctx;
 const type=request.headers.get("content-type"),params=request.nextUrl.searchParams;
 if(type==="application/octet-stream"){
  const id=params.get("trackId");if([...params].length!==1||!officialId(id))return fail(400);
  if(uploads>=2)return fail(503);uploads++;
  try{
   const check=await call(ctx,{action:"UPLOAD_CHECK",trackId:id});if(!check.ok)return check;
   let body:ArrayBuffer;try{body=await boundedBody(request,MAX_OFFICIAL_AUDIO);}catch(e){return fail(e instanceof BodyTooLarge?413:400);}
   if(body.byteLength<MIN_OFFICIAL_AUDIO)return fail(400);
   return await call(ctx,{action:"ATTACH",trackId:id},body);
  }finally{uploads--;}
 }
 if(type?.split(";")[0]?.trim().toLowerCase()!=="application/json"||[...params].length)return fail(400);
 try{
  const body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,4096)));
  const action=parseOfficialAction(body);
  if(!action||action.action==="ATTACH"||action.action==="UPLOAD_CHECK")return fail(400);
  return await call(ctx,action);
 }catch(e){return fail(e instanceof BodyTooLarge?413:400);}
}
