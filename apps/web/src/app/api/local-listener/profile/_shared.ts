import { NextRequest,NextResponse } from "next/server";
import { getLocalPhoneRegistrationConfig } from "../../../../features/auth/data/local-phone-registration";
import { parseListenerProfile } from "../../../../features/auth/services/listener-profile-contract";

const responseHeaders={"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
export function profileFailure(status:number){return NextResponse.json({error:"Local listener profile request failed"},{status,headers:responseHeaders});}
export function profileJson(value:object){return NextResponse.json(value,{headers:responseHeaders});}

function localOrigin(request:NextRequest,mutation:boolean){
  const url=request.nextUrl,port=Number(url.port),host=request.headers.get("host");
  if(url.protocol!=="http:"||!["127.0.0.1","localhost"].includes(url.hostname)||
    !Number.isInteger(port)||port<1024||port>65535||
    (host!==`127.0.0.1:${port}`&&host!==`localhost:${port}`))return false;
  const origin=request.headers.get("origin"),actualOrigin="http://"+host;
  return mutation?origin===actualOrigin:origin===null||origin===actualOrigin;
}
type ProfileContext={ok:false;response:NextResponse}|{ok:true;base:string;authorization:string};
export function profileContext(request:NextRequest,mutation:boolean):ProfileContext{
  const config=getLocalPhoneRegistrationConfig();
  if(!config)return {ok:false,response:profileFailure(404)};
  if(!localOrigin(request,mutation))return {ok:false,response:profileFailure(403)};
  const token=request.cookies.get("kodoro_local_listener_session")?.value;
  if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token)||Buffer.from(token,"base64url").toString("base64url")!==token)
    return {ok:false,response:profileFailure(401)};
  return {ok:true,base:config.apiBaseUrl,authorization:"Bearer "+token};
}
export function mappedStatus(status:number){
  return [400,401,403,404,409,413,429,503].includes(status)?status:502;
}
export async function profileBackend(context:{base:string;authorization:string},route:string,init:RequestInit){
  const headers=new Headers(init.headers);
  headers.set("Authorization",context.authorization);
  // Never forward the browser's Origin, Cookie, Host or arbitrary URL.
  return fetch(context.base+"/auth/profile"+route,{...init,headers,cache:"no-store",redirect:"error",
    signal:AbortSignal.timeout(20000)});
}
export async function sanitizedProfile(response:Response){
  if(!response.ok)return profileFailure(mappedStatus(response.status));
  const profile=parseListenerProfile(await response.json());
  return profile?profileJson(profile):profileFailure(502);
}
export class BodyTooLarge extends Error {}
export async function boundedBody(request:NextRequest,max:number):Promise<ArrayBuffer>{
  const declared=Number(request.headers.get("content-length")??"0");
  if(!Number.isFinite(declared)||declared<0||declared>max)throw new BodyTooLarge();
  if(!request.body)return new ArrayBuffer(0);
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];
  let length=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>max){await reader.cancel();throw new BodyTooLarge();}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(length);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return bytes.buffer;
}
