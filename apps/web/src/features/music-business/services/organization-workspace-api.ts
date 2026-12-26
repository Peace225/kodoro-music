import {parseOrganizationResponse,parseReviewResponse,type OrganizationRequest,type ReviewRequest} from "./organization-workspace-contract";
export class OrganizationError extends Error{constructor(readonly status:number){super("OrganizationCategoryal workspace unavailable");}}
async function post(url:string,input:object,signal?:AbortSignal):Promise<unknown>{
 let result:Response;
 try{result=await fetch(url,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json"},cache:"no-store",redirect:"error",body:JSON.stringify(input),signal});}
 catch{throw new OrganizationError(503);}
 if(!result.ok)throw new OrganizationError(result.status);
 try{return await result.json();}catch{throw new OrganizationError(502);}
}
export async function organizationRequest(input:OrganizationRequest,signal?:AbortSignal){
 const v=parseOrganizationResponse(input,await post("/api/local-listener/organization-workspace",input,signal));
 if(!v)throw new OrganizationError(502);return v;
}
export async function reviewOrganization(input:ReviewRequest,signal?:AbortSignal){
 const v=parseReviewResponse(input,await post("/api/local-staff/organization-workspace",input,signal));
 if(!v)throw new OrganizationError(502);return v;
}
