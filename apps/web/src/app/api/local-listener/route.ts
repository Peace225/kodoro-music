import { NextRequest, NextResponse } from "next/server";
import { getLocalPhoneRegistrationConfig } from "../../../features/auth/data/local-phone-registration";
import { isRecord, isUuid, parseChallenge, parseSession } from "../../../features/auth/services/listener-express-contract";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const cookieName = "kodoro_local_listener_session";
const cookieOptions = {
  httpOnly: true, sameSite: "strict" as const, secure: false, path: "/api/local-listener"
};
const responseHeaders = { "Cache-Control": "no-store", "Pragma": "no-cache" };

function json(body: object, status=200) {
  return NextResponse.json(body,{status,headers:responseHeaders});
}
function failure(status: number) {return json({error:"Local listener request failed"},status);}
function allowedLocalRequest(request: NextRequest, mutation: boolean) {
  const url = request.nextUrl;
  const port = Number(url.port);
  if (url.protocol!=="http:" || !["127.0.0.1","localhost"].includes(url.hostname) ||
    !Number.isInteger(port) || port<1024 || port>65535) return false;
  // NextURL can canonicalize the loopback hostname. The browser's Origin
  // must instead match the actual HTTP Host, restricted to this local port.
  const host=request.headers.get("host");
  if (host!==`127.0.0.1:${port}` && host!==`localhost:${port}`) return false;
  const actualOrigin=`http://${host}`;
  const origin=request.headers.get("origin");
  return mutation ? origin===actualOrigin : origin===null || origin===actualOrigin;
}
function isBearer(value: unknown): value is string {
  return typeof value==="string" && /^[A-Za-z0-9_-]{43}$/.test(value)
    && Buffer.from(value,"base64url").toString("base64url")===value;
}
function sessionToken(request: NextRequest): string | undefined {
  const value=request.cookies.get(cookieName)?.value;
  return isBearer(value)?value:undefined;
}
function clearSession(response: NextResponse) {
  response.cookies.set(cookieName,"",{...cookieOptions,maxAge:0,expires:new Date(0)});
  return response;
}
function onlyKeys(value: Record<string,unknown>, keys: readonly string[]) {
  return Object.keys(value).every(key=>keys.includes(key));
}
function backendStatus(status:number) {
  return [400,401,403,409,429,503].includes(status)?status:502;
}
async function backend(base:string, route:string, init:RequestInit) {
  // Only a fixed loopback destination from the server-side configuration.
  // No caller-supplied URL, no forwarding of cookies, Origin or other headers.
  return fetch(base+"/auth/"+route,{...init,cache:"no-store",redirect:"error",
    signal:AbortSignal.timeout(15000)});
}
async function resultBody(response:Response):Promise<unknown>{
  return response.json();
}
async function readBody(request:NextRequest):Promise<Record<string,unknown>|null>{
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  const size=Number(request.headers.get("content-length")??"0");
  if (!Number.isFinite(size)||size>4096) return null;
  const text=await request.text();
  if (text.length>4096) return null;
  const body:unknown=JSON.parse(text);
  return isRecord(body)?body:null;
}

export async function POST(request:NextRequest) {
  const config=getLocalPhoneRegistrationConfig();
  if (!config) return failure(404);
  if (!allowedLocalRequest(request,true)) return failure(403);
  let body:Record<string,unknown>|null;
  try {body=await readBody(request);} catch {return failure(400);}
  if (!body) return failure(400);

  try {
    if (body.action==="request") {
      if (!onlyKeys(body,["action","phoneE164"]) || body.phoneE164!==config.testPhone) return failure(400);
      const res=await backend(config.apiBaseUrl,"registration/otp/request",{
        method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({phoneE164:config.testPhone})
      });
      if (!res.ok) return failure(backendStatus(res.status));
      const challenge=parseChallenge(await resultBody(res));
      return challenge?json(challenge,202):failure(502);
    }

    if (body.action==="complete") {
      if (!onlyKeys(body,["action","challengeId","code","termsDocumentId","privacyDocumentId","acceptedTerms","acceptedPrivacy"])
        || !isUuid(body.challengeId) || typeof body.code!=="string" || !/^[0-9]{6}$/.test(body.code)
        || body.termsDocumentId!==config.terms.id || body.privacyDocumentId!==config.privacy.id
        || body.acceptedTerms!==true || body.acceptedPrivacy!==true) return failure(400);
      const res=await backend(config.apiBaseUrl,"registration/express",{
        method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({challengeId:body.challengeId,code:body.code,
          termsDocumentId:config.terms.id,privacyDocumentId:config.privacy.id,
          acceptedTerms:true,acceptedPrivacy:true})
      });
      if (!res.ok) return failure(backendStatus(res.status));
      const raw=await resultBody(res);
      const data=parseSession(raw);
      if (!data || !isRecord(raw) || !isBearer(raw.sessionToken) || typeof raw.created!=="boolean") return failure(502);
      const maxAge=Math.min(86400,Math.floor((Date.parse(data.expiresAt)-Date.now())/1000));
      if (maxAge<=0) return failure(502);
      const response=json({...data,created:raw.created});
      // Only this local HTTP development adapter writes the bearer to a cookie.
      // No token, OTP, registration grant or digest in the browser JSON response.
      response.cookies.set(cookieName,raw.sessionToken,{...cookieOptions,maxAge});
      return response;
    }

    if (body.action==="logout") {
      if (!onlyKeys(body,["action"])) return failure(400);
      const token=sessionToken(request);
      if (token) {
        const res=await backend(config.apiBaseUrl,"session/logout",{
          method:"POST",headers:{Authorization:"Bearer "+token}
        });
        if (!res.ok && res.status!==401) return failure(backendStatus(res.status));
      }
      return clearSession(json({loggedOut:true}));
    }
    return failure(400);
  } catch {
    return failure(503);
  }
}

export async function GET(request:NextRequest) {
  const config=getLocalPhoneRegistrationConfig();
  if (!config) return failure(404);
  if (!allowedLocalRequest(request,false)) return failure(403);
  const token=sessionToken(request);
  if (!token) return clearSession(failure(401));
  try {
    const res=await backend(config.apiBaseUrl,"session",{
      method:"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json"}
    });
    if (res.status===401) return clearSession(failure(401));
    if (!res.ok) return failure(backendStatus(res.status));
    const data=parseSession(await resultBody(res));
    return data?json(data):failure(502);
  } catch {
    return failure(503);
  }
}
