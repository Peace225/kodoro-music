import {parseProfessionalResponse,parseReviewResponse,type ProfessionalRequest,type ReviewRequest} from "./professional-workspace-contract";
export class ProfessionalError extends Error{constructor(readonly status:number){super("Professional workspace unavailable");}}
async function post(url:string,input:object,signal?:AbortSignal):Promise<unknown>{
 let result:Response;
 try{result=await fetch(url,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json"},cache:"no-store",redirect:"error",body:JSON.stringify(input),signal});}
 catch{throw new ProfessionalError(503);}
 if(!result.ok)throw new ProfessionalError(result.status);
 try{return await result.json();}catch{throw new ProfessionalError(502);}
}
export async function professionalRequest(input:ProfessionalRequest,signal?:AbortSignal){
 const v=parseProfessionalResponse(input,await post("/api/local-listener/professional-workspace",input,signal));
 if(!v)throw new ProfessionalError(502);return v;
}
export async function reviewProfessional(input:ReviewRequest,signal?:AbortSignal){
 const v=parseReviewResponse(input,await post("/api/local-staff/professional-workspace",input,signal));
 if(!v)throw new ProfessionalError(502);return v;
}
