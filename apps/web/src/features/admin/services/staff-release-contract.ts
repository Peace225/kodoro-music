import {parseReviewSnapshot,type ReviewSnapshot,type AudioStatus} from "../../artist-studio/services/release-review-contract";
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...k:string[])=>Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export const releaseId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const rev=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
const txt=(v:unknown,min:number,max:number):v is string=>typeof v==="string"&&[...v].length>=min&&[...v].length<=max&&!/[\u0000-\u001f\u007f-\u009f]/.test(v);
const offset=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=10000;
type Decision="APPROVED_METADATA"|"CHANGES_REQUIRED";
export type StaffReleaseAction={action:"LIST";query:string;offset:number}|{action:"DETAIL"|"WITHDRAW_OFFICIAL";submissionId:string}|{action:"DECIDE";submissionId:string;revision:string;decision:Decision;note:string|null;listened:boolean;rightsVerified:boolean}|{action:"PREPARE_OFFICIAL";submissionId:string;revision:string;reference:string};
export function parseStaffReleaseAction(v:unknown):StaffReleaseAction|null{
 if(!rec(v))return null;
 if(v.action==="LIST"&&exact(v,"action","query","offset")&&txt(v.query,0,80)&&offset(v.offset))return {action:v.action,query:v.query.trim(),offset:v.offset};
 if(!releaseId(v.submissionId))return null;
 if((v.action==="DETAIL"||v.action==="WITHDRAW_OFFICIAL")&&exact(v,"action","submissionId"))return {action:v.action,submissionId:v.submissionId};
 if(v.action==="DECIDE"&&exact(v,"action","submissionId","revision","decision","note","listened","rightsVerified")&&rev(v.revision)&&(v.decision==="APPROVED_METADATA"||v.decision==="CHANGES_REQUIRED")&&(v.note===null||txt(v.note,0,500))&&typeof v.listened==="boolean"&&typeof v.rightsVerified==="boolean"){
  const note=v.note?.trim()||null;if(v.decision==="APPROVED_METADATA"?(!v.listened||!v.rightsVerified):(!note||note.length<3))return null;
  return {action:v.action,submissionId:v.submissionId,revision:v.revision,decision:v.decision,note,listened:v.listened,rightsVerified:v.rightsVerified};
 }
 if(v.action==="PREPARE_OFFICIAL"&&exact(v,"action","submissionId","revision","reference")&&rev(v.revision)&&txt(v.reference,3,160)&&v.reference.trim().length>=3)return {action:v.action,submissionId:v.submissionId,revision:v.revision,reference:v.reference.trim()};
 return null;
}
type Status="PENDING"|"APPROVED_METADATA"|"CHANGES_REQUIRED"|"STALE";
const status=(v:unknown):v is Status=>v==="PENDING"||v==="APPROVED_METADATA"||v==="CHANGES_REQUIRED"||v==="STALE";
const kind=(v:unknown):v is "SINGLE"|"EP"|"ALBUM"=>v==="SINGLE"||v==="EP"||v==="ALBUM";
export type StaffReleaseList={kind:"LIST";offset:number;hasMore:boolean;publicationEnabled:false;items:{submissionId:string;releaseId:string;artist:string;title:string;kind:"SINGLE"|"EP"|"ALBUM";status:Status}[]};
export type StaffReleaseDetail={kind:"DETAIL";submissionId:string;releaseId:string;revision:string;title:string;releaseKind:"SINGLE"|"EP"|"ALBUM";status:Status;tracks:(ReviewSnapshot["tracks"][number]&{previewAvailable:boolean})[];ready:boolean;staffApproved:boolean;official:"NONE"|"PREPARED"|"RECHECK_REQUIRED";note:string|null;publicationEnabled:false};
export function parseStaffReleaseResponse(a:StaffReleaseAction,v:unknown):StaffReleaseList|StaffReleaseDetail|{action:string;submissionId:string;done:true;publicationEnabled:false}|null{
 if(!rec(v)||v.publicationEnabled!==false)return null;
 if(a.action==="LIST"){
  if(v.kind!=="LIST"||v.offset!==a.offset||typeof v.hasMore!=="boolean"||!Array.isArray(v.items)||v.items.length>50)return null;
  const items:StaffReleaseList["items"]=[];
  for(const item of v.items){
   if(!rec(item)||!releaseId(item.submissionId)||!releaseId(item.releaseId)||items.some(i=>i.submissionId===item.submissionId)||!txt(item.artist,2,120)||!txt(item.title,2,160)||!kind(item.kind)||!status(item.status)||item.status==="STALE")return null;
   items.push({submissionId:item.submissionId,releaseId:item.releaseId,artist:item.artist,title:item.title,kind:item.kind,status:item.status});
  }
  return {kind:"LIST",offset:a.offset,hasMore:v.hasMore,items,publicationEnabled:false};
 }
 if(a.action!=="DETAIL")return v.action===a.action&&v.submissionId===a.submissionId&&v.done===true?{action:a.action,submissionId:a.submissionId,done:true,publicationEnabled:false}:null;
 if(v.kind!=="DETAIL"||v.submissionId!==a.submissionId||!releaseId(v.releaseId)||!rev(v.revision)||!kind(v.releaseKind)||!status(v.status)||typeof v.ready!=="boolean"||typeof v.staffApproved!=="boolean"||
  (v.official!=="NONE"&&v.official!=="PREPARED"&&v.official!=="RECHECK_REQUIRED")||(v.staffApproved&&(!v.ready||v.status!=="APPROVED_METADATA"))||(v.official==="PREPARED"&&!v.staffApproved)||!Array.isArray(v.tracks))return null;
 const snapshot=parseReviewSnapshot({...v,kind:v.releaseKind},v.releaseId);if(!snapshot)return null;
 const tracks:StaffReleaseDetail["tracks"]=[];
 for(let i=0;i<snapshot.tracks.length;i++){
  const t=snapshot.tracks[i],raw=v.tracks[i];if(!t||!rec(raw)||typeof raw.previewAvailable!=="boolean"||(raw.previewAvailable&&t.audioStatus!=="TECHNICAL_PASSED"))return null;
  tracks.push({...t,previewAvailable:raw.previewAvailable});
 }
 if(v.ready&&(tracks.length===0||tracks.some(t=>t.audioStatus!=="TECHNICAL_PASSED"||!t.rights)||!(tracks.every(t=>t.rights?.streaming)||tracks.every(t=>t.rights?.sale))))return null;
 return {kind:"DETAIL",submissionId:a.submissionId,releaseId:v.releaseId,revision:v.revision,title:snapshot.title,releaseKind:v.releaseKind,status:v.status,tracks,ready:v.ready,staffApproved:v.staffApproved,official:v.official,note:snapshot.note,publicationEnabled:false};
}
