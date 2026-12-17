import { NextRequest,NextResponse } from "next/server";
import { isRecord } from "../../../../features/auth/services/listener-express-contract";
import { isListenerLanguage,isDeletionChallengeId,parseLanguageResult,parseRevokeOthersResult,
  parseDeletionChallenge,parseDeletionResult } from "../../../../features/auth/services/listener-settings-contract";
import { BodyTooLarge,boundedBody,mappedStatus,profileContext,profileFailure,profileJson } from "../profile/_shared";

export const runtime="nodejs";
export const dynamic="force-dynamic";

function clearSession(response:NextResponse){
  response.cookies.set("kodoro_local_listener_session","",{httpOnly:true,sameSite:"strict",secure:false,
    path:"/api/local-listener",maxAge:0,expires:new Date(0)});
  return response;
}
function exactKeys(value:Record<string,unknown>,keys:string[]){
  return Object.keys(value).length===keys.length&&Object.keys(value).every(key=>keys.includes(key));
}

export async function POST(request:NextRequest){
  // Reuse the previously validated, exact loopback Host + Origin and
  // HttpOnly session boundary. The browser cannot supply a user or phone.
  const ctx=profileContext(request,true);
  if(!ctx.ok)return ctx.response;
  let data:unknown;
  try{
    if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json")return profileFailure(400);
    data=JSON.parse(new TextDecoder().decode(await boundedBody(request,2048)));
  }catch(error){return profileFailure(error instanceof BodyTooLarge?413:400);}
  if(!isRecord(data))return profileFailure(400);

  let route:string,method:"PATCH"|"POST",payload:object;
  if(data.action==="language"&&exactKeys(data,["action","preferredLanguage"])&&isListenerLanguage(data.preferredLanguage)){
    route="/language";method="PATCH";payload={preferredLanguage:data.preferredLanguage};
  }else if(data.action==="revokeOthers"&&exactKeys(data,["action"])){
    route="/sessions/revoke-others";method="POST";payload={};
  }else if(data.action==="requestDeletion"&&exactKeys(data,["action","confirmed"])&&data.confirmed===true){
    route="/deletion/request";method="POST";payload={confirmed:true};
  }else if(data.action==="confirmDeletion"&&exactKeys(data,["action","confirmed","challengeId","code"])&&
    data.confirmed===true&&isDeletionChallengeId(data.challengeId)&&typeof data.code==="string"&&/^[0-9]{6}$/.test(data.code)){
    route="/deletion/confirm";method="POST";payload={confirmed:true,challengeId:data.challengeId,code:data.code};
  }else return profileFailure(400);

  try{
    const upstream=await fetch(ctx.base+"/auth/settings"+route,{method,headers:{
      Authorization:ctx.authorization,"Content-Type":"application/json",Accept:"application/json"
    },body:JSON.stringify(payload),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
    if(upstream.status===401)return clearSession(profileFailure(401));
    if(!upstream.ok)return profileFailure(mappedStatus(upstream.status));
    let value:unknown;
    try{value=await upstream.json();}catch{return profileFailure(502);}
    if(data.action==="language"){
      const result=parseLanguageResult(value);
      return result&&result.preferredLanguage===data.preferredLanguage?profileJson(result):profileFailure(502);
    }
    if(data.action==="revokeOthers"){
      const result=parseRevokeOthersResult(value);
      return result?profileJson(result):profileFailure(502);
    }
    if(data.action==="requestDeletion"){
      const result=parseDeletionChallenge(value);
      return result?NextResponse.json(result,{status:202,headers:{"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"}}):profileFailure(502);
    }
    const result=parseDeletionResult(value);
    // A confirmed deletion clears the exact session cookie (including its
    // original path). An unsuccessful OTP does not log the listener out.
    return result?clearSession(profileJson(result)):profileFailure(502);
  }catch{return profileFailure(503);}
}
