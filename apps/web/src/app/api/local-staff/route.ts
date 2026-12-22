import {NextRequest,NextResponse} from "next/server";
import {BodyTooLarge,boundedBody} from "../local-listener/profile/_shared";
import {staffKey,staffLabel,parseStaffDashboard,parseStaffAction,parseStaffMember,parseTariffAction,parseStaffTariff} from "../../../features/admin/services/local-staff-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const cookie="kodoro_local_staff_session";
const headers={"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
const fail=(status:number)=>NextResponse.json({error:"Staff access failed"},{status,headers});
const success=(v:object)=>NextResponse.json(v,{headers});
const code=(status:number)=>[400,401,403,404,409,413,429,503].includes(status)?status:502;
const canonical=(v:unknown):v is string=>staffKey(v)&&Buffer.from(v,"base64url").toString("base64url")===v;
function context(request:NextRequest,mutation:boolean):{base:string}|NextResponse{
 if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")return fail(404);
 const url=request.nextUrl,port=Number(url.port),host=request.headers.get("host"),origin=request.headers.get("origin");
 if(url.protocol!=="http:"||!["127.0.0.1","localhost"].includes(url.hostname)||!Number.isInteger(port)||port<1024||port>65535||
    (host!==`127.0.0.1:${port}`&&host!==`localhost:${port}`)||
    (mutation?origin!=="http://"+host:origin!==null&&origin!=="http://"+host))return fail(403);
 const apiPort=Number(process.env.KODORO_LOCAL_SMS_PORT??"4000");
 if(!Number.isInteger(apiPort)||apiPort<1024||apiPort>65535)return fail(503);
 return {base:`http://127.0.0.1:${apiPort}/api/v1/auth/local-staff`};
}
function session(request:NextRequest){
 const value=request.cookies.get(cookie)?.value;return canonical(value)?value:null;
}
async function call(base:string,path:string,init:RequestInit){
 return fetch(base+path,{...init,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
}
const options={httpOnly:true,sameSite:"strict" as const,secure:false,path:"/api/local-staff"};
export async function GET(request:NextRequest){
 const ctx=context(request,false);if(ctx instanceof NextResponse)return ctx;
 const token=session(request);if(!token)return fail(401);
 try{
  const result=await call(ctx.base,"/dashboard",{method:"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
  if(!result.ok)return fail(code(result.status));
  const snapshot=parseStaffDashboard(await result.json());return snapshot?success(snapshot):fail(502);
 }catch{return fail(503);}
}
export async function POST(request:NextRequest){
 const ctx=context(request,true);if(ctx instanceof NextResponse)return ctx;
 if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json")return fail(400);
 let input:unknown;
 try{input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,512)));}
 catch(e){return fail(e instanceof BodyTooLarge?413:400);}
 if(!input||typeof input!=="object"||Array.isArray(input))return fail(400);
 const body=input as Record<string,unknown>;
 if(body.action==="LOGIN"&&Object.keys(body).length===2&&canonical(body.accessKey)){
  try{
   const result=await call(ctx.base,"/login",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({accessKey:body.accessKey})});
   if(!result.ok)return fail(code(result.status));
   const value:unknown=await result.json();
   if(!value||typeof value!=="object"||!("label" in value)||!("sessionToken" in value)||!staffLabel(value.label)||!canonical(value.sessionToken))return fail(502);
   const response=success({label:value.label});response.cookies.set(cookie,value.sessionToken,{...options,maxAge:3600});return response;
  }catch{return fail(503);}
 }
 if(body.action==="LOGOUT"&&Object.keys(body).length===1){
  const token=session(request);
  let response:NextResponse;
  try{
   if(token){
    const result=await call(ctx.base,"/logout",{method:"POST",headers:{Authorization:"Bearer "+token}});
    if(!result.ok)response=fail(code(result.status));else{
     const value:unknown=await result.json();
     response=value&&typeof value==="object"&&"done" in value&&value.done===true?success({done:true}):fail(502);
    }
   }else response=success({done:true});
  }catch{response=fail(503);}
  response.cookies.set(cookie,"",{...options,maxAge:0});
  return response;
 }
 const priceAction=parseTariffAction(body);
 if(priceAction){
  const token=session(request);if(!token)return fail(401);
  try{
   const result=await call(ctx.base,"/tariff",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(priceAction)});
   if(!result.ok)return fail(code(result.status));
   const value=parseStaffTariff(await result.json());
   return value&&value.service===priceAction.service&&value.amount===priceAction.amount?success(value):fail(502);
  }catch{return fail(503);}
 }
 const action=parseStaffAction(body);
 if(action){
  const token=session(request);if(!token)return fail(401);
  try{
   const result=await call(ctx.base,"/manage",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(action)});
   if(!result.ok)return fail(code(result.status));
   const value=await result.json(),member=parseStaffMember(value?.member);
   const givesKey=action.action==="CREATE"||action.action==="ROTATE";
   if(!member||member.label!==action.label||member.role==="SUPER_ADMIN"||("role" in action&&member.role!==action.role)||(givesKey?(!member.enabled||!canonical(value.accessKey)):("accessKey" in value))||(action.action==="DISABLE"&&member.enabled))return fail(502);
   return success({member,...(givesKey?{accessKey:value.accessKey}:{})});
  }catch{return fail(503);}
 }
 return fail(400);
}
