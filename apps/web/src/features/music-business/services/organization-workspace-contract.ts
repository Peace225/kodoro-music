export const ORGANIZATION_CODES=["RECORD_LABEL","RECORDING_STUDIO","MUSIC_PUBLISHER","DISTRIBUTION_COMPANY","ARTIST_AGENCY","EVENT_COMPANY","MEDIA_COMPANY","TRAINING_INSTITUTION","CULTURAL_INSTITUTION","RIGHTS_ORGANIZATION","ASSOCIATION","OTHER"] as const;
export type OrganizationCategory=typeof ORGANIZATION_CODES[number];
export type Details={name:string;countryCode:string;category:OrganizationCategory;authorityConfirmed:true;biography:string;serviceSummary:string};
export type OrganizationRequest={action:"READ"|"WITHDRAW"}|({action:"SUBMIT"}&Details)|{action:"PROFILE";biography:string;serviceSummary:string};
export type Reason="APPLICATION_ACCEPTED"|"INCOMPLETE_APPLICATION"|"OTHER_REVIEW";
export type OrganizationApplication=Details&{requestId:string;status:"PENDING"|"APPROVED"|"REJECTED";reviewReason:Reason|null;reviewedAt:string|null;submittedAt:string};
export type ReviewRequest={action:"LIST";query:string;offset:number}|{action:"APPROVE"|"REJECT";requestId:string;reason:Reason};
export type StaffItem=OrganizationApplication&{accountStatus:"ACTIVE"|"SUSPENDED"|"DISABLED"};
export type ReviewResponse={items:StaffItem[];offset:number;hasMore:boolean}|{action:"APPROVE"|"REJECT";requestId:string;done:true};
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const str=(v:unknown,max:number,min=0):v is string=>typeof v==="string"&&[...v].length>=min&&[...v].length<=max&&!/[\x00-\x1f\x7f-\x9f]/.test(v)&&![...v].some(c=>c.length===1&&/[\ud800-\udfff]/.test(c));
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const date=(v:unknown):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
const category=(v:unknown):v is OrganizationCategory=>typeof v==="string"&&(ORGANIZATION_CODES as readonly string[]).includes(v);
const reason=(v:unknown):v is Reason=>v==="APPLICATION_ACCEPTED"||v==="INCOMPLETE_APPLICATION"||v==="OTHER_REVIEW";
function details(v:Record<string,unknown>):Details|null{
 if(!str(v.name,120,2)||v.name.trim()!==v.name||typeof v.countryCode!=="string"||!/^[A-Z]{2}$/.test(v.countryCode)||!category(v.category)||v.authorityConfirmed!==true||!str(v.biography,500)||!str(v.serviceSummary,500))return null;
 return{name:v.name,countryCode:v.countryCode,category:v.category,authorityConfirmed:true,biography:v.biography,serviceSummary:v.serviceSummary};
}
export function parseOrganizationRequest(v:unknown):OrganizationRequest|null{
 if(!obj(v))return null;
 if((v.action==="READ"||v.action==="WITHDRAW")&&exact(v,"action"))return {action:v.action};
 if(v.action==="SUBMIT"&&exact(v,"action","name","countryCode","category","authorityConfirmed","biography","serviceSummary")){const d=details(v);return d?{action:"SUBMIT",...d}:null;}
 if(v.action==="PROFILE"&&exact(v,"action","biography","serviceSummary")&&str(v.biography,500)&&str(v.serviceSummary,500))return{action:"PROFILE",biography:v.biography,serviceSummary:v.serviceSummary};
 return null;
}
function application(v:unknown):OrganizationApplication|null{
 if(!obj(v)||!uuid(v.requestId)||!date(v.submittedAt))return null;
 const d=details(v);if(!d)return null;
 const status=v.status,rr=v.reviewReason,ra=v.reviewedAt;
 if(status==="PENDING"){if(rr!==null||ra!==null)return null;}
 else if(status==="APPROVED"){if(rr!=="APPLICATION_ACCEPTED"||!date(ra))return null;}
 else if(status==="REJECTED"){if((rr!=="INCOMPLETE_APPLICATION"&&rr!=="OTHER_REVIEW")||!date(ra))return null;}
 else return null;
 return{...d,requestId:v.requestId,status,reviewReason:rr as Reason|null,reviewedAt:ra as string|null,submittedAt:v.submittedAt};
}
export function parseOrganizationResponse(req:OrganizationRequest,v:unknown):{application:OrganizationApplication|null}|null{
 if(!obj(v))return null;
 if(v.application===null)return req.action==="READ"||req.action==="WITHDRAW"?{application:null}:null;
 const a=application(v.application);if(!a||req.action==="WITHDRAW")return null;
 if(req.action==="SUBMIT"&&(a.status!=="PENDING"||a.name!==req.name||a.countryCode!==req.countryCode||a.category!==req.category||a.biography!==req.biography||a.serviceSummary!==req.serviceSummary))return null;
 if(req.action==="PROFILE"&&(a.status!=="APPROVED"||a.biography!==req.biography||a.serviceSummary!==req.serviceSummary))return null;
 return{application:a};
}
export function parseReviewRequest(v:unknown):ReviewRequest|null{
 if(!obj(v))return null;
 if(v.action==="LIST"&&exact(v,"action","query","offset")&&str(v.query,80)&&typeof v.offset==="number"&&Number.isInteger(v.offset)&&v.offset>=0&&v.offset<=10000)return{action:"LIST",query:v.query,offset:v.offset};
 if((v.action==="APPROVE"||v.action==="REJECT")&&exact(v,"action","requestId","reason")&&uuid(v.requestId)&&reason(v.reason)
 &&(v.action==="APPROVE"?v.reason==="APPLICATION_ACCEPTED":v.reason!=="APPLICATION_ACCEPTED"))return{action:v.action,requestId:v.requestId,reason:v.reason};
 return null;
}
export function parseReviewResponse(req:ReviewRequest,v:unknown):ReviewResponse|null{
 if(!obj(v))return null;
 if(req.action!=="LIST")return v.action===req.action&&v.requestId===req.requestId&&v.done===true?{action:req.action,requestId:req.requestId,done:true}:null;
 if(v.offset!==req.offset||typeof v.hasMore!=="boolean"||!Array.isArray(v.items)||v.items.length>50||v.hasMore&&v.items.length!==50)return null;
 const items:StaffItem[]=[],seen=new Set<string>();
 for(const row of v.items){const item=application(row);if(!item||!obj(row)||seen.has(item.requestId)||!["ACTIVE","SUSPENDED","DISABLED"].includes(String(row.accountStatus)))return null;
 seen.add(item.requestId);items.push({...item,accountStatus:row.accountStatus as StaffItem["accountStatus"]});}
 return{items,offset:req.offset,hasMore:v.hasMore};
}
