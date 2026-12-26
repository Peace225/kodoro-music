import {parseBusinessSnapshot,type BusinessRequest} from "./professional-business-contract";
export class BusinessError extends Error{constructor(readonly status:number){super("Professional business unavailable");}}
export async function businessRequest(input:BusinessRequest,signal?:AbortSignal){
 let response:Response;
 try{response=await fetch("/api/local-listener/professional-business",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(input),signal});}catch{throw new BusinessError(503);}
 if(!response.ok)throw new BusinessError(response.status);
 try{const value=parseBusinessSnapshot(input,await response.json());if(value)return value;}catch{/* fail closed */}
 throw new BusinessError(502);
}
