import {parsePromotionSnapshot,matchesPromotionAction,type PromotionAction} from "./artist-promotion-contract";
export class PromotionError extends Error{constructor(readonly status:number){super("Demande de promotion indisponible");}}
export async function artistPromotion(action:PromotionAction,signal:AbortSignal){
 let res:Response;
 try{res=await fetch("/api/local-listener/artist-promotion",{
  method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",
  headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(action),signal,
 });}catch{throw new PromotionError(503);}
 if(!res.ok)throw new PromotionError(res.status);
 try{const value=parsePromotionSnapshot(await res.json(),action.releaseId);if(value&&matchesPromotionAction(value,action))return value;}catch{/* fail closed */}
 throw new PromotionError(502);
}
