export type ReviewStatus="DRAFT"|"PENDING"|"APPROVED_METADATA"|"CHANGES_REQUIRED"|"WITHDRAWN"|"STALE";
export type AudioStatus="MISSING"|"PENDING"|"TECHNICAL_PASSED"|"TECHNICAL_FAILED"|"CORRECTION_REQUIRED"|"MANUAL_REVIEW";
const audioStatus=(v:unknown):v is AudioStatus=>v==="MISSING"||v==="PENDING"||v==="TECHNICAL_PASSED"||v==="TECHNICAL_FAILED"||v==="CORRECTION_REQUIRED"||v==="MANUAL_REVIEW";
export type RightBasis="ORIGINAL"|"LICENSE";
export type Rights={basis:RightBasis;streaming:boolean;sale:boolean;reference:string};
export type ReviewAction={action:"READ"|"SUBMIT"|"WITHDRAW";releaseId:string}|
 ({action:"DECLARE";releaseId:string;draftId:string}&Rights);
export type ReviewSnapshot={releaseId:string;title:string;kind:"SINGLE"|"EP"|"ALBUM";status:ReviewStatus;note:string|null;
 tracks:{id:string;title:string;rights:Rights|null;audioStatus:AudioStatus}[]};
const record=(x:unknown):x is Record<string,unknown>=>typeof x==="object"&&x!==null&&!Array.isArray(x);
export const reviewId=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const keys=(x:Record<string,unknown>,...valid:string[])=>Object.keys(x).every(k=>valid.includes(k));
const statuses=new Set(["DRAFT","PENDING","APPROVED_METADATA","CHANGES_REQUIRED","WITHDRAWN","STALE"]);
const validUnicode=(value:string)=>![...value].some(c=>c.length===1&&/[\ud800-\udfff]/.test(c));
function rights(x:Record<string,unknown>):Rights|null{
 if((x.basis!=="ORIGINAL"&&x.basis!=="LICENSE")||typeof x.streaming!=="boolean"||typeof x.sale!=="boolean"||
   !(x.streaming||x.sale)||typeof x.reference!=="string")return null;
 const ref=x.reference.trim();
 if(ref.length>300||!validUnicode(ref)||/[\x00-\x1f\x7f-\x9f]/.test(ref)||(x.basis==="LICENSE"&&ref.length<3))return null;
 return {basis:x.basis,streaming:x.streaming,sale:x.sale,reference:ref};
}
export function parseReviewAction(x:unknown):ReviewAction|null{
 if(!record(x)||!reviewId(x.releaseId))return null;
 const releaseId=x.releaseId.toLowerCase();
 if((x.action==="READ"||x.action==="SUBMIT"||x.action==="WITHDRAW")&&keys(x,"releaseId","action"))return {releaseId,action:x.action};
 if(x.action==="DECLARE"&&reviewId(x.draftId)&&keys(x,"releaseId","action","draftId","basis","streaming","sale","reference")){
  const parsed=rights(x);return parsed?{action:"DECLARE",releaseId,draftId:x.draftId.toLowerCase(),...parsed}:null;
 }
 return null;
}
export function parseReviewSnapshot(x:unknown,releaseId:string):ReviewSnapshot|null{
 if(!record(x)||!reviewId(x.releaseId)||x.releaseId.toLowerCase()!==releaseId.toLowerCase()||
    typeof x.title!=="string"||x.title.length<2||[...x.title].length>160||
    (x.kind!=="SINGLE"&&x.kind!=="EP"&&x.kind!=="ALBUM")||typeof x.status!=="string"||!statuses.has(x.status)||
    !(x.note===null||typeof x.note==="string"&&[...x.note].length<=500)||!Array.isArray(x.tracks)||x.tracks.length>30) return null;
 const seen=new Set<string>(),tracks:ReviewSnapshot["tracks"]=[];
 for(const t of x.tracks){
  if(!record(t)||!reviewId(t.id)||typeof t.title!=="string"||[...t.title].length>160||t.title.length<2)return null;
  const id=t.id.toLowerCase();
  if(seen.has(id))return null;
  const declared=record(t.rights)?rights(t.rights):null;
  if(t.rights!==null&&!declared)return null;
  const state=t.audioStatus!==undefined?t.audioStatus:t.audio===null?"MISSING":record(t.audio)?t.audio.verdict??"PENDING":undefined;
  if(!audioStatus(state))return null;
  seen.add(id);tracks.push({id,title:t.title,rights:declared,audioStatus:state});
 }
 return {releaseId:x.releaseId.toLowerCase(),title:x.title,kind:x.kind,status:x.status as ReviewStatus,note:x.note,tracks};
}
