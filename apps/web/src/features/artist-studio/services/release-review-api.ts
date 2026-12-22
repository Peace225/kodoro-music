import {parseReviewSnapshot,type ReviewAction,type ReviewSnapshot} from "./release-review-contract";
export class ReleaseReviewApiError extends Error{
 constructor(public readonly status:number){super("Release review request failed");}
}
export async function releaseReview(action:ReviewAction,signal?:AbortSignal):Promise<ReviewSnapshot>{
 let res:Response;
 try{
  res=await fetch("/api/local-listener/release-review",{method:"POST",credentials:"same-origin",cache:"no-store",
   redirect:"error",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(action),signal});
 }catch{throw new ReleaseReviewApiError(0);}
 if(!res.ok)throw new ReleaseReviewApiError(res.status);
 try{const value=parseReviewSnapshot(await res.json(),action.releaseId);if(value)return value;}catch{/* fail closed */}
 throw new ReleaseReviewApiError(502);
}
