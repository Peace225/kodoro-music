import {parseOrganizationBusinessSnapshot,type BusinessRequest} from "./organization-business-contract";
export class OrganizationBusinessError extends Error{constructor(readonly status:number){super("Organization business unavailable");}}
export async function organizationBusinessRequest(input:BusinessRequest,signal?:AbortSignal){
 let response:Response;
 try{response=await fetch("/api/local-listener/organization-business",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(input),signal});}catch{throw new OrganizationBusinessError(503);}
 if(!response.ok)throw new OrganizationBusinessError(response.status);
 try{const value=parseOrganizationBusinessSnapshot(input,await response.json());if(value)return value;}catch{/* fail closed */}
 throw new OrganizationBusinessError(502);
}
