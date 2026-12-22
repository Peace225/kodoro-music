export const SUSPENSION_REASONS=["SECURITY_CONCERN","POLICY_VIOLATION","OTHER_REVIEW"] as const;
export const REJECTION_REASONS=["INCOMPLETE_APPLICATION","RIGHTS_REVIEW","OTHER_REVIEW"] as const;
type SuspensionReason=typeof SUSPENSION_REASONS[number];
type RejectionReason=typeof REJECTION_REASONS[number];
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==="string"&&[...v].length<=max&&!/[\u0000-\u001f\u007f-\u009f]/.test(v);
const country=(v:unknown):v is string=>typeof v==="string"&&/^[A-Z]{2}$/.test(v);
const date=(v:unknown):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
const userStatus=(v:unknown):v is "ACTIVE"|"SUSPENDED"|"DISABLED"=>v==="ACTIVE"||v==="SUSPENDED"||v==="DISABLED";
const suspension=(v:unknown):v is SuspensionReason=>SUSPENSION_REASONS.some(x=>x===v);
const rejection=(v:unknown):v is RejectionReason=>REJECTION_REASONS.some(x=>x===v);
export type StaffAccountsAction={action:"LIST_USERS"|"LIST_ARTISTS";query:string;offset:number}|{action:"APPROVE_ARTIST";requestId:string;reason:"APPLICATION_ACCEPTED"}|{action:"REJECT_ARTIST";requestId:string;reason:RejectionReason}|{action:"SUSPEND_USER";userId:string;reason:SuspensionReason}|{action:"REACTIVATE_USER";userId:string;reason:"RESOLVED"};
export function parseStaffAccountsAction(v:unknown):StaffAccountsAction|null{
 if(!rec(v)||Object.keys(v).length!==3)return null;
 if((v.action==="LIST_USERS"||v.action==="LIST_ARTISTS")&&text(v.query,80)&&typeof v.offset==="number"&&Number.isInteger(v.offset)&&v.offset>=0&&v.offset<=10000)return {action:v.action,query:v.query.trim(),offset:v.offset};
 if(v.action==="APPROVE_ARTIST"&&uuid(v.requestId)&&v.reason==="APPLICATION_ACCEPTED")return {action:v.action,requestId:v.requestId,reason:v.reason};
 if(v.action==="REJECT_ARTIST"&&uuid(v.requestId)&&rejection(v.reason))return {action:v.action,requestId:v.requestId,reason:v.reason};
 if(v.action==="SUSPEND_USER"&&uuid(v.userId)&&suspension(v.reason))return {action:v.action,userId:v.userId,reason:v.reason};
 if(v.action==="REACTIVATE_USER"&&uuid(v.userId)&&v.reason==="RESOLVED")return {action:v.action,userId:v.userId,reason:v.reason};
 return null;
}
export type StaffListener={userId:string;username:string;displayName:string|null;countryCode:string|null;status:"ACTIVE"|"SUSPENDED"|"DISABLED";createdAt:string;suspensionReason:SuspensionReason|null};
export type StaffArtistRequest={requestId:string;stageName:string;countryCode:string;status:"PENDING"|"APPROVED"|"REJECTED";submittedAt:string;reviewedAt:string|null;accountStatus:"ACTIVE"|"SUSPENDED"|"DISABLED"};
export type StaffAccountsPage={kind:"LIST_USERS";items:StaffListener[];offset:number;hasMore:boolean}|{kind:"LIST_ARTISTS";items:StaffArtistRequest[];offset:number;hasMore:boolean};
export function parseStaffAccountsResponse(action:StaffAccountsAction,v:unknown):StaffAccountsPage|{action:string;id:string;done:true}|null{
 if(!rec(v))return null;
 if(action.action!=="LIST_USERS"&&action.action!=="LIST_ARTISTS"){
  const id="userId" in action?action.userId:"requestId" in action?action.requestId:null;
  return v.action===action.action&&v.id===id&&id!==null&&v.done===true?{action:action.action,id,done:true}:null;
 }
 if(v.kind!==action.action||v.offset!==action.offset||typeof v.hasMore!=="boolean"||!Array.isArray(v.items)||v.items.length>50)return null;
 if(action.action==="LIST_USERS"){
  const items:StaffListener[]=[];
  for(const i of v.items){
   if(!rec(i)||!uuid(i.userId)||items.some(x=>x.userId===i.userId)||!text(i.username,50)||!i.username||!(i.displayName===null||text(i.displayName,120))||!(i.countryCode===null||country(i.countryCode))||!userStatus(i.status)||!date(i.createdAt)||!(i.suspensionReason===null||suspension(i.suspensionReason)))return null;
   items.push({userId:i.userId,username:i.username,displayName:i.displayName,countryCode:i.countryCode,status:i.status,createdAt:i.createdAt,suspensionReason:i.suspensionReason});
  }
  return {kind:"LIST_USERS",items,offset:action.offset,hasMore:v.hasMore};
 }
 const items:StaffArtistRequest[]=[];
 for(const i of v.items){
  if(!rec(i)||!uuid(i.requestId)||items.some(x=>x.requestId===i.requestId)||!text(i.stageName,120)||i.stageName.length<2||!country(i.countryCode)||(i.status!=="PENDING"&&i.status!=="APPROVED"&&i.status!=="REJECTED")||!date(i.submittedAt)||!(i.reviewedAt===null||date(i.reviewedAt))||!userStatus(i.accountStatus))return null;
  items.push({requestId:i.requestId,stageName:i.stageName,countryCode:i.countryCode,status:i.status,submittedAt:i.submittedAt,reviewedAt:i.reviewedAt,accountStatus:i.accountStatus});
 }
 return {kind:"LIST_ARTISTS",items,offset:action.offset,hasMore:v.hasMore};
}
