import { isRecord, parseChallenge, parseSession, type ExpressConsent, type ExpressListenerSession, type ExpressOtpChallenge } from "./listener-express-contract";

export class ListenerExpressApiError extends Error {
  constructor(public readonly status:number){
    super("Local listener request failed");
    this.name="ListenerExpressApiError";
  }
}
const endpoint="/api/local-listener";

async function request(body?:object):Promise<unknown>{
  let response:Response;
  try {
    response=await fetch(endpoint,{
      method:body?"POST":"GET",
      ...(body?{headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body)}:{}),
      credentials:"same-origin",cache:"no-store",redirect:"error"
    });
  } catch {throw new ListenerExpressApiError(0);}
  if (!response.ok) throw new ListenerExpressApiError(response.status);
  try {return await response.json();}
  catch {throw new ListenerExpressApiError(502);}
}
export async function requestExpressOtp(phoneE164:string):Promise<ExpressOtpChallenge>{
  const result=parseChallenge(await request({action:"request",phoneE164}));
  if (!result) throw new ListenerExpressApiError(502);
  return result;
}
export async function completeExpressOtp(challengeId:string,code:string,consent:ExpressConsent):Promise<ExpressListenerSession>{
  const result=parseSession(await request({action:"complete",challengeId,code,...consent}));
  if (!result) throw new ListenerExpressApiError(502);
  return result;
}
export async function readExpressSession():Promise<ExpressListenerSession>{
  const result=parseSession(await request());
  if (!result) throw new ListenerExpressApiError(502);
  return result;
}
export async function logoutExpressSession():Promise<void>{
  const result=await request({action:"logout"});
  if (!isRecord(result)||result.loggedOut!==true) throw new ListenerExpressApiError(502);
}
