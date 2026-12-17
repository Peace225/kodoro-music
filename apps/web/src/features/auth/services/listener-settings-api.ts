import { parseLanguageResult,parseRevokeOthersResult,parseDeletionChallenge,parseDeletionResult,
  type ListenerLanguage } from "./listener-settings-contract";
export class ListenerSettingsApiError extends Error{
  constructor(public readonly status:number){super("Listener settings request failed");this.name="ListenerSettingsApiError";}
}
async function request(payload:object):Promise<unknown>{
  let response:Response;
  try{response=await fetch("/api/local-listener/settings",{method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(payload),
    cache:"no-store",redirect:"error"});}
  catch{throw new ListenerSettingsApiError(0);}
  if(!response.ok)throw new ListenerSettingsApiError(response.status);
  try{return await response.json();}catch{throw new ListenerSettingsApiError(502);}
}
function required<T>(value:T|null):T{
  if(value===null)throw new ListenerSettingsApiError(502);
  return value;
}
export async function updateListenerLanguage(preferredLanguage:ListenerLanguage){
  return required(parseLanguageResult(await request({action:"language",preferredLanguage})));
}
export async function revokeOtherListenerSessions(){
  return required(parseRevokeOthersResult(await request({action:"revokeOthers"})));
}
export async function requestListenerDeletion(){
  return required(parseDeletionChallenge(await request({action:"requestDeletion",confirmed:true})));
}
export async function confirmListenerDeletion(challengeId:string,code:string){
  return required(parseDeletionResult(await request({action:"confirmDeletion",confirmed:true,challengeId,code})));
}
export function settingsErrorMessage(error:unknown,action:"language"|"sessions"|"request"|"confirm"|"logout"){
  const status=error instanceof ListenerSettingsApiError?error.status:0;
  if(status===401)return "Votre session a expiré. Reconnectez-vous.";
  if(status===409)return "Ce compte ne peut pas être supprimé depuis cet espace.";
  if(status===429)return action==="confirm"?"Trop de tentatives. Demandez un nouveau code plus tard.":"Trop de demandes. Réessayez plus tard.";
  if(status===400)return action==="confirm"?"Code incorrect ou expiré. Vérifiez-le ou demandez un nouveau code.":"Vérifiez les informations.";
  if(action==="confirm")return "Impossible de confirmer le résultat de la suppression. Vérifiez votre session avant de réessayer.";
  return "Service indisponible. Réessayez dans quelques instants.";
}
