import {parseMobileMoneySnapshot,matchesMobileMoneyAction,type MobileMoneyAction} from "./artist-mobile-money-contract";
export class MobileMoneyError extends Error{constructor(readonly status:number){super("Compte de versement indisponible");}}
export async function artistMobileMoney(action:MobileMoneyAction,signal:AbortSignal){
 let res:Response;
 try{res=await fetch("/api/local-listener/artist-mobile-money",{
  method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",
  headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(action),signal,
 });}catch{throw new MobileMoneyError(503);}
 if(!res.ok)throw new MobileMoneyError(res.status);
 try{const value=parseMobileMoneySnapshot(await res.json());if(value&&matchesMobileMoneyAction(value,action))return value;}catch{/* fail closed */}
 throw new MobileMoneyError(502);
}
