import {parseCommerceSnapshot,matchesCommerceAction,type CommerceAction,type CommerceSnapshot} from "./release-commerce-contract";
export class ReleaseCommerceApiError extends Error{
 constructor(public readonly status:number){super("Private commerce plan request failed");}
}
export async function releaseCommerce(action:CommerceAction,signal?:AbortSignal):Promise<CommerceSnapshot>{
 let res:Response;
 try{
  res=await fetch("/api/local-listener/release-commerce",{method:"POST",credentials:"same-origin",cache:"no-store",
   redirect:"error",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(action),signal});
 }catch{throw new ReleaseCommerceApiError(0);}
 if(!res.ok)throw new ReleaseCommerceApiError(res.status);
 try{const value=parseCommerceSnapshot(await res.json(),action.releaseId);if(value&&matchesCommerceAction(value,action))return value;}catch{/* no false success */}
 throw new ReleaseCommerceApiError(502);
}
