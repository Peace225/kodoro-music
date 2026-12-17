import { parseListenerProfile,type ListenerProfile,type ListenerProfilePatch } from "./listener-profile-contract";
export class ListenerProfileApiError extends Error{
  constructor(public readonly status:number){super("Profile request failed");this.name="ListenerProfileApiError";}
}
const endpoint="/api/local-listener/profile";
async function request(route:string,init:RequestInit):Promise<ListenerProfile>{
  let response:Response;
  try{response=await fetch(endpoint+route,{...init,credentials:"same-origin",cache:"no-store",redirect:"error"});}
  catch{throw new ListenerProfileApiError(0);}
  if(!response.ok)throw new ListenerProfileApiError(response.status);
  let value:unknown;
  try{value=await response.json();}catch{throw new ListenerProfileApiError(502);}
  const profile=parseListenerProfile(value);
  if(!profile)throw new ListenerProfileApiError(502);
  return profile;
}
export function readListenerProfile(){return request("",{method:"GET"});}
export function updateListenerProfile(data:ListenerProfilePatch){
  return request("",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
}
export function uploadListenerAvatar(file:File){
  const form=new FormData();
  form.set("photo",file);
  return request("/avatar",{method:"POST",body:form});
}
export function removeListenerAvatar(){return request("/avatar",{method:"DELETE"});}
export function profileErrorMessage(error:unknown){
  const status=error instanceof ListenerProfileApiError?error.status:0;
  if(status===401)return "Votre session a expiré. Reconnectez-vous.";
  if(status===409)return "Ce nom d’utilisateur est déjà utilisé.";
  if(status===413)return "La photo dépasse 3 Mo.";
  if(status===400)return "Vérifiez les informations ou choisissez une image JPEG, PNG ou WebP valide.";
  if(status===429)return "Trop de demandes. Réessayez dans quelques instants.";
  return "Service indisponible. Vérifiez le simulateur local, puis réessayez.";
}
