import {isRecord,isUuid,parseChallenge,parseSession,type ExpressListenerSession} from "./listener-contract";
import {parsePurchasesPage,parsePurchasesRequest,type Purchase} from "./purchases-contract";
import {parsePurchasedTracks,type PurchasedTrack} from "./purchased-tracks-contract";

const BASE="http://127.0.0.1:4000/api/v1/auth";
export const TEST_PHONE="+99900000000001";
export const TERMS={id:"eeeeeeee-eeee-4eee-8eee-eeeeeeee0101",title:"Conditions de test (non officielles)",content:"Document fictif pour tester le consentement en environnement local KODORO MUSIC."} as const;
export const PRIVACY={id:"eeeeeeee-eeee-4eee-8eee-eeeeeeee0102",title:"Confidentialité de test (non officielle)",content:"Document fictif de simulation locale. Aucune politique de confidentialite officielle."} as const;
export type Session=ExpressListenerSession & {token:string};
export class ListenerError extends Error{constructor(public readonly status:number){super("Service auditeur indisponible");}}
type Fetcher=typeof fetch;
const tokenValid=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(v);
export function mobileApi(development:boolean,native:boolean){return development&&native?BASE:null;}
function checkBase(base:string|null):asserts base is string{if(base!==BASE)throw new ListenerError(404);}
function auth(s:Session):Record<string,string>{
 if(!tokenValid(s.token)||!parseSession(s))throw new ListenerError(401);
 return {Authorization:"Bearer "+s.token};
}
function checkedSession(v:unknown):Session{
 const parsed=parseSession(v);
 if(!parsed||!isRecord(v)||!tokenValid(v.sessionToken)||typeof v.created!=="boolean")throw new ListenerError(502);
 return {...parsed,token:v.sessionToken};
}
async function send(base:string|null,path:string,init:RequestInit,signal:AbortSignal,transport:Fetcher){
 checkBase(base);
 const headers={Accept:"application/json",...init.headers};
 const response=await transport(base+path,{...init,headers,signal,cache:"no-store",redirect:"error",credentials:"omit"});
 if(response.redirected || (response.url && response.url!==base+path))throw new ListenerError(502);
 if(!response.ok)throw new ListenerError(response.status);
 return response;
}
async function json(res:Response):Promise<unknown>{
 if(!res.headers.get("content-type")?.toLowerCase().startsWith("application/json"))throw new ListenerError(502);
 const declared=Number(res.headers.get("content-length")??"0");
 if(!Number.isFinite(declared)||declared<0||declared>128000)throw new ListenerError(502);
 const raw=await res.text();
 if(raw.length>128000)throw new ListenerError(502);
 try{return JSON.parse(raw);}catch{throw new ListenerError(502);}
}
function post(body:object,headers?:Record<string,string>):RequestInit{return {method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body)};}
export async function requestOtp(base:string|null,accepted:boolean,signal:AbortSignal,transport:Fetcher=fetch){
 if(!accepted)throw new ListenerError(400);
 const r=await send(base,"/registration/otp/request",post({phoneE164:TEST_PHONE}),signal,transport);
 const challenge=parseChallenge(await json(r));
 if(!challenge||r.status!==202||challenge.expiresInSeconds<1)throw new ListenerError(502);
 return challenge;
}
export async function completeOtp(base:string|null,challengeId:string,code:string,accepted:boolean,signal:AbortSignal,transport:Fetcher=fetch){
 if(!isUuid(challengeId)||!/^\d{6}$/.test(code)||!accepted)throw new ListenerError(400);
 const r=await send(base,"/registration/express",post({challengeId,code,termsDocumentId:TERMS.id,privacyDocumentId:PRIVACY.id,acceptedTerms:true,acceptedPrivacy:true}),signal,transport);
 return checkedSession(await json(r));
}
export async function readSession(base:string|null,s:Session,signal:AbortSignal,transport:Fetcher=fetch):Promise<Session>{
 const r=await send(base,"/session",{method:"GET",headers:auth(s)},signal,transport);
 const result=parseSession(await json(r));
 if(!result||result.userId!==s.userId)throw new ListenerError(502);
 return {...result,token:s.token};
}
export async function logout(base:string|null,s:Session,signal:AbortSignal,transport:Fetcher=fetch){
 const r=await send(base,"/session/logout",{method:"POST",headers:auth(s)},signal,transport);
 if(r.status!==204)throw new ListenerError(502);
}
export async function purchases(base:string|null,s:Session,before:string|null,signal:AbortSignal,transport:Fetcher=fetch){
 const query=parsePurchasesRequest({before});
 if(!query)throw new ListenerError(400);
 const r=await send(base,"/purchases",post(query,auth(s)),signal,transport);
 const p=parsePurchasesPage(await json(r));
 if(!p||(before&&p.items.some(item=>item.id===before)))throw new ListenerError(502);
 return p;
}
export async function tracks(base:string|null,s:Session,p:Purchase,signal:AbortSignal,transport:Fetcher=fetch){
 if(!isUuid(p.id)||p.simulation!==true)throw new ListenerError(403);
 const r=await send(base,"/purchased-audio/tracks?purchaseId="+encodeURIComponent(p.id),{method:"GET",headers:auth(s)},signal,transport);
 const result=parsePurchasedTracks(await json(r),p.id);if(!result)throw new ListenerError(502);
 return result.items;
}
export async function privateSource(base:string|null,s:Session,p:Purchase,t:PurchasedTrack,allowed:PurchasedTrack[],signal:AbortSignal,transport:Fetcher=fetch){
 checkBase(base);
 if(!isUuid(p.id)||p.simulation!==true||!isUuid(t.recordingId)||!allowed.some(i=>i.recordingId===t.recordingId))throw new ListenerError(403);
 const path="/purchased-audio?purchaseId="+encodeURIComponent(p.id)+"&recordingId="+encodeURIComponent(t.recordingId);
 const headers=auth(s);
 const r=await send(base,path,{method:"HEAD",headers},signal,transport);
 const size=Number(r.headers.get("content-length")??"0");
 if(r.status!==200||!["audio/mpeg","audio/wav","audio/flac"].includes(r.headers.get("content-type")??"")||!Number.isSafeInteger(size)||size<256||size>24*1024*1024)throw new ListenerError(502);
 return {uri:base+path,headers};
}
