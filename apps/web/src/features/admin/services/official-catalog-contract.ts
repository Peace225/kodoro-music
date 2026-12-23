export const OFFICIAL_PUBLISHER="KÖDÖRÖ MUSIC OFFICIEL" as const;
export const MAX_OFFICIAL_AUDIO=24*1024*1024;
export const MIN_OFFICIAL_AUDIO=256;
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const officialId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const safe=(v:unknown,min:number,max:number):v is string=>typeof v==="string"&&v.trim()===v&&[...v].length>=min&&[...v].length<=max&&!/[\u0000-\u001f\u007f-\u009f]/.test(v);
type Credits={title:string;artistCredit:string;rightsHolder:string;authorizationRef:string};
export const REVIEW_REASONS=["SOUND_ISSUE","RIGHTS_UNCONFIRMED","METADATA_ISSUE"] as const;
type RejectReason=typeof REVIEW_REASONS[number];
const rejectReason=(v:unknown):v is RejectReason=>REVIEW_REASONS.some(x=>x===v);
export type OfficialReview={decision:"APPROVED";reason:"RIGHTS_AND_SOUND_VERIFIED";listened:true;rightsVerified:true;reviewedAt:string}|{decision:"REJECTED";reason:RejectReason;listened:boolean;rightsVerified:boolean;reviewedAt:string};
export type OfficialReviewAction={action:"REVIEW";trackId:string;submissionVersion:string}&Omit<OfficialReview,"reviewedAt">;
export type OfficialAction=OfficialReviewAction|{action:"DISCARD";trackId:string;confirm:"SUPPRIMER-BROUILLON"}|{action:"LIST"}|({action:"CREATE";rightsAttested:true}&Credits)|{action:"FEATURE";trackId:string;featured:boolean}|{action:"ATTACH"|"UPLOAD_CHECK"|"REMOVE_AUDIO"|"SUBMIT"|"REOPEN";trackId:string};
export function parseOfficialAction(v:unknown):OfficialAction|null{
 if(!rec(v))return null;
 if(v.action==="LIST"&&exact(v,["action"]))return {action:"LIST"};
 if(v.action==="CREATE"&&exact(v,["action","title","artistCredit","rightsHolder","authorizationRef","rightsAttested"])&&safe(v.title,2,160)&&safe(v.artistCredit,2,120)&&safe(v.rightsHolder,2,160)&&safe(v.authorizationRef,3,160)&&v.rightsAttested===true)
  return {action:"CREATE",title:v.title,artistCredit:v.artistCredit,rightsHolder:v.rightsHolder,authorizationRef:v.authorizationRef,rightsAttested:true};
 if(!officialId(v.trackId))return null;
 if(v.action==="DISCARD"&&exact(v,["action","trackId","confirm"])&&v.confirm==="SUPPRIMER-BROUILLON")return {action:"DISCARD",trackId:v.trackId,confirm:v.confirm};
 if(v.action==="REVIEW"&&exact(v,["action","trackId","submissionVersion","decision","reason","listened","rightsVerified"])&&officialId(v.submissionVersion)){
  if(v.decision==="APPROVED"&&v.reason==="RIGHTS_AND_SOUND_VERIFIED"&&v.listened===true&&v.rightsVerified===true)return {action:"REVIEW",trackId:v.trackId,submissionVersion:v.submissionVersion,decision:v.decision,reason:v.reason,listened:true,rightsVerified:true};
  if(v.decision==="REJECTED"&&rejectReason(v.reason)&&typeof v.listened==="boolean"&&typeof v.rightsVerified==="boolean")return {action:"REVIEW",trackId:v.trackId,submissionVersion:v.submissionVersion,decision:v.decision,reason:v.reason,listened:v.listened,rightsVerified:v.rightsVerified};
 }
 if(v.action==="FEATURE"&&exact(v,["action","trackId","featured"])&&typeof v.featured==="boolean")return {action:"FEATURE",trackId:v.trackId,featured:v.featured};
 if((v.action==="ATTACH"||v.action==="UPLOAD_CHECK"||v.action==="REMOVE_AUDIO"||v.action==="SUBMIT"||v.action==="REOPEN")&&exact(v,["action","trackId"]))return {action:v.action,trackId:v.trackId};
 return null;
}
export type OfficialIssue={code:string;severity:"INFO"|"WARNING"|"CORRECTION"|"BLOCKING"};
export type OfficialQuality={verdict:"TECHNICAL_PASSED"|"TECHNICAL_FAILED"|"CORRECTION_REQUIRED"|"MANUAL_REVIEW";analyzedAt:string;issues:OfficialIssue[];
 technical:{sampleRate:number|null;channels:number|null;bitDepth:number|null;bitrate:number|null;durationSeconds:number|null};
 acoustic:{integratedLufs:number|null;truePeakDbtp:number|null;loudnessRangeLu:number|null;longSilenceSeconds:number|null}};
function metric(value:unknown,lo:number,hi:number,whole=false):value is number|null{return value===null||(typeof value==="number"&&Number.isFinite(value)&&value>=lo&&value<=hi&&(!whole||Number.isInteger(value)));}
function parseQuality(v:unknown,format:"MP3"|"WAV"|"FLAC"):OfficialQuality|null{
 if(!rec(v)||typeof v.analyzedAt!=="string"||v.analyzedAt.length>40||!Number.isFinite(Date.parse(v.analyzedAt))||!Array.isArray(v.issues)||v.issues.length>24||!rec(v.technical)||!rec(v.acoustic))return null;
 const issues:OfficialIssue[]=[];
 for(const i of v.issues){
  if(!rec(i)||typeof i.code!=="string"||!/^[A-Z][A-Z0-9_]{0,63}$/.test(i.code)||(i.severity!=="INFO"&&i.severity!=="WARNING"&&i.severity!=="CORRECTION"&&i.severity!=="BLOCKING"))return null;
  issues.push({code:i.code,severity:i.severity});
 }
 const verdict=issues.some(i=>i.severity==="BLOCKING")?"TECHNICAL_FAILED":issues.some(i=>i.severity==="CORRECTION")?"CORRECTION_REQUIRED":issues.some(i=>i.severity==="WARNING")?"MANUAL_REVIEW":"TECHNICAL_PASSED";
 if(v.verdict!==verdict)return null;
 const t=v.technical,a=v.acoustic;
 if(!metric(t.sampleRate,0,768000,true)||!metric(t.channels,0,64,true)||!metric(t.bitDepth,0,64,true)||!metric(t.bitrate,0,1000000000,true)||!metric(t.durationSeconds,0,3600)||
 !metric(a.integratedLufs,-200,100)||!metric(a.truePeakDbtp,-200,100)||!metric(a.loudnessRangeLu,0,200)||!metric(a.longSilenceSeconds,0,3600))return null;
 if(verdict==="TECHNICAL_PASSED"&&(t.sampleRate===null||t.sampleRate<44100||t.channels!==2||t.durationSeconds===null||t.durationSeconds<=0||
 a.integratedLufs===null||a.integratedLufs< -24||a.integratedLufs> -8||a.truePeakDbtp===null||a.truePeakDbtp> -1||a.longSilenceSeconds!==0||
 (format==="MP3"?(t.bitrate===null||t.bitrate<320000):(t.bitDepth===null||t.bitDepth<16))))return null;
 return {verdict,analyzedAt:v.analyzedAt,issues,technical:{sampleRate:t.sampleRate,channels:t.channels,bitDepth:t.bitDepth,bitrate:t.bitrate,durationSeconds:t.durationSeconds},acoustic:{integratedLufs:a.integratedLufs,truePeakDbtp:a.truePeakDbtp,loudnessRangeLu:a.loudnessRangeLu,longSilenceSeconds:a.longSilenceSeconds}};
}
export type OfficialTrack=Credits&{id:string;status:"DRAFT"|"SUBMITTED";featured:boolean;submissionVersion:string|null;review:OfficialReview|null;audio:{format:"MP3"|"WAV"|"FLAC";sizeBytes:number;quality:OfficialQuality|null}|null};
export type OfficialCatalog={publisher:typeof OFFICIAL_PUBLISHER;publicationEnabled:false;tracks:OfficialTrack[]};
export function parseOfficialCatalog(v:unknown):OfficialCatalog|null{
 if(!rec(v)||v.publisher!==OFFICIAL_PUBLISHER||v.publicationEnabled!==false||!Array.isArray(v.tracks)||v.tracks.length>100)return null;
 const tracks:OfficialTrack[]=[];
 for(const t of v.tracks){
  if(!rec(t)||!officialId(t.id)||tracks.some(x=>x.id===t.id)||!safe(t.title,2,160)||!safe(t.artistCredit,2,120)||!safe(t.rightsHolder,2,160)||!safe(t.authorizationRef,3,160)||(t.status!=="DRAFT"&&t.status!=="SUBMITTED")||typeof t.featured!=="boolean")return null;
  let audio:OfficialTrack["audio"]=null;
  if(t.audio!==null){
   const a=t.audio;
   if(!rec(a)||(a.format!=="MP3"&&a.format!=="WAV"&&a.format!=="FLAC")||typeof a.sizeBytes!=="number"||!Number.isSafeInteger(a.sizeBytes)||a.sizeBytes<MIN_OFFICIAL_AUDIO||a.sizeBytes>MAX_OFFICIAL_AUDIO)return null;
   const quality=a.quality===null?null:parseQuality(a.quality,a.format);
   if(a.quality!==null&&!quality)return null;
   audio={format:a.format,sizeBytes:a.sizeBytes,quality};
  }
  if(t.status==="SUBMITTED"&&(!officialId(t.submissionVersion)||audio?.quality?.verdict!=="TECHNICAL_PASSED"))return null;
  if(t.status==="DRAFT"&&(t.submissionVersion!==null||t.review!==null))return null;
  let review:OfficialReview|null=null;
  if(t.review!==null){
   const v=t.review;
   if(!rec(v)||typeof v.reviewedAt!=="string"||v.reviewedAt.length>40||!Number.isFinite(Date.parse(v.reviewedAt)))return null;
   if(v.decision==="APPROVED"&&v.reason==="RIGHTS_AND_SOUND_VERIFIED"&&v.listened===true&&v.rightsVerified===true)review={decision:v.decision,reason:v.reason,listened:true,rightsVerified:true,reviewedAt:v.reviewedAt};
   else if(v.decision==="REJECTED"&&rejectReason(v.reason)&&typeof v.listened==="boolean"&&typeof v.rightsVerified==="boolean")review={decision:v.decision,reason:v.reason,listened:v.listened,rightsVerified:v.rightsVerified,reviewedAt:v.reviewedAt};
   else return null;
  }
  const submissionVersion=t.status==="SUBMITTED"?t.submissionVersion as string:null;
  tracks.push({id:t.id,title:t.title,artistCredit:t.artistCredit,rightsHolder:t.rightsHolder,authorizationRef:t.authorizationRef,status:t.status,featured:t.featured,submissionVersion,review,audio});
 }
 return {publisher:OFFICIAL_PUBLISHER,publicationEnabled:false,tracks};
}
export function parseOfficialResponse(input:OfficialAction,v:unknown):OfficialCatalog|{uploadAllowed:true;trackId:string}|null{
 if(input.action==="UPLOAD_CHECK")return rec(v)&&v.uploadAllowed===true&&v.trackId===input.trackId?{uploadAllowed:true,trackId:input.trackId}:null;
 const catalog=parseOfficialCatalog(v);if(!catalog)return null;
 if(input.action==="CREATE"&&!catalog.tracks.some(t=>t.title===input.title&&t.artistCredit===input.artistCredit&&t.rightsHolder===input.rightsHolder&&t.authorizationRef===input.authorizationRef&&t.status==="DRAFT"))return null;
 if(input.action==="DISCARD")return catalog.tracks.some(t=>t.id===input.trackId)?null:catalog;
 if(input.action!=="LIST"&&input.action!=="CREATE"){
  const t=catalog.tracks.find(t=>t.id===input.trackId);
  if(!t||(input.action==="ATTACH"&&!t.audio)||(input.action==="REMOVE_AUDIO"&&t.audio)||(input.action==="FEATURE"&&t.featured!==input.featured)||(input.action==="SUBMIT"&&t.status!=="SUBMITTED")||(input.action==="REOPEN"&&t.status!=="DRAFT")||(input.action==="REVIEW"&&(t.submissionVersion!==input.submissionVersion||t.review?.decision!==input.decision||t.review?.reason!==input.reason)))return null;
 }
 return catalog;
}
