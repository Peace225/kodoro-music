type Scope="MARKETING"|"EDITORIAL";
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const text=(v:unknown,min:number,max:number):v is string=>typeof v==="string"&&[...v].length>=min&&[...v].length<=max&&!/[\u0000-\u001f\u007f-\u009f]/.test(v);
const date=(v:unknown):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
const offset=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=10000;
const amount=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=100000;
export type StaffPromotionAction=
 {action:"LIST_REQUESTS";scope:Scope;query:string;offset:number}|
 {action:"LIST_PROJECTS";query:string;offset:number}|
 {action:"DECIDE";requestId:string;decision:"ACCEPTED"|"DECLINED";note:string|null}|
 {action:"SPONSOR_PREPARE";releaseId:string;reference:string}|
 {action:"SPONSOR_WITHDRAW";releaseId:string};
export function parseStaffPromotionAction(v:unknown):StaffPromotionAction|null{
 if(!rec(v))return null;
 if(v.action==="LIST_REQUESTS"&&exact(v,"action","scope","query","offset")&&(v.scope==="MARKETING"||v.scope==="EDITORIAL")&&text(v.query,0,80)&&offset(v.offset))return {action:v.action,scope:v.scope,query:v.query.trim(),offset:v.offset};
 if(v.action==="LIST_PROJECTS"&&exact(v,"action","query","offset")&&text(v.query,0,80)&&offset(v.offset))return {action:v.action,query:v.query.trim(),offset:v.offset};
 if(v.action==="DECIDE"&&exact(v,"action","requestId","decision","note")&&id(v.requestId)&&(v.decision==="ACCEPTED"||v.decision==="DECLINED")&&(v.note===null||text(v.note,0,500))){
  const note=v.note?.trim()||null;if(v.decision==="DECLINED"&&(!note||[...note].length<3))return null;
  return {action:v.action,requestId:v.requestId,decision:v.decision,note};
 }
 if(v.action==="SPONSOR_PREPARE"&&exact(v,"action","releaseId","reference")&&id(v.releaseId)&&text(v.reference,3,160)&&v.reference.trim().length>=3)return {action:v.action,releaseId:v.releaseId,reference:v.reference.trim()};
 if(v.action==="SPONSOR_WITHDRAW"&&exact(v,"action","releaseId")&&id(v.releaseId))return {action:v.action,releaseId:v.releaseId};
 return null;
}
export type PromotionRequest={requestId:string;releaseId:string;service:"ASSISTED_PUBLICATION"|"BOOST_7D"|"CAMPAIGN_30D";amount:number;artist:string;title:string;decision:"PENDING"|"ACCEPTED"|"DECLINED";note:string|null;requestedAt:string;decidedAt:string|null};
export type SponsorProject={releaseId:string;title:string;artist:string;sponsor:"NONE"|"PREPARED"|"WITHDRAWN"};
export type StaffPromotionPage={kind:"LIST_REQUESTS";scope:Scope;items:PromotionRequest[];offset:number;hasMore:boolean;paymentEnabled:false;activationEnabled:false}|{kind:"LIST_PROJECTS";scope:null;items:SponsorProject[];offset:number;hasMore:boolean;paymentEnabled:false;activationEnabled:false};
export function parseStaffPromotionResponse(a:StaffPromotionAction,v:unknown):StaffPromotionPage|{action:string;id:string;done:true;paymentEnabled:false;activationEnabled:false}|null{
 if(!rec(v)||v.paymentEnabled!==false||v.activationEnabled!==false)return null;
 if(a.action!=="LIST_REQUESTS"&&a.action!=="LIST_PROJECTS"){
  const target=a.action==="DECIDE"?a.requestId:a.releaseId;
  return v.action===a.action&&v.id===target&&v.done===true?{action:a.action,id:target,done:true,paymentEnabled:false,activationEnabled:false}:null;
 }
 if(v.kind!==a.action||v.offset!==a.offset||typeof v.hasMore!=="boolean"||!Array.isArray(v.items)||v.items.length>50)return null;
 if(a.action==="LIST_PROJECTS"){
  if(v.scope!==null)return null;const items:SponsorProject[]=[];
  for(const t of v.items){
   if(!rec(t)||!id(t.releaseId)||items.some(i=>i.releaseId===t.releaseId)||!text(t.title,2,160)||!text(t.artist,2,120)||(t.sponsor!=="NONE"&&t.sponsor!=="PREPARED"&&t.sponsor!=="WITHDRAWN"))return null;
   items.push({releaseId:t.releaseId,title:t.title,artist:t.artist,sponsor:t.sponsor});
  }
  return {kind:a.action,scope:null,items,offset:a.offset,hasMore:v.hasMore,paymentEnabled:false,activationEnabled:false};
 }
 if(v.scope!==a.scope)return null;const items:PromotionRequest[]=[];
 for(const t of v.items){
  if(!rec(t)||!id(t.requestId)||items.some(i=>i.requestId===t.requestId)||!id(t.releaseId)||!text(t.title,2,160)||!text(t.artist,2,120)||!amount(t.amount)||
   (t.service!=="ASSISTED_PUBLICATION"&&t.service!=="BOOST_7D"&&t.service!=="CAMPAIGN_30D")||(a.scope==="EDITORIAL"?t.service!=="ASSISTED_PUBLICATION":t.service==="ASSISTED_PUBLICATION")||
   (t.decision!=="PENDING"&&t.decision!=="ACCEPTED"&&t.decision!=="DECLINED")||!(t.note===null||text(t.note,1,500))||!date(t.requestedAt)||!(t.decidedAt===null||date(t.decidedAt))||
   (t.decision==="PENDING"&&(t.note!==null||t.decidedAt!==null))||(t.decision!=="PENDING"&&t.decidedAt===null)||(t.decision==="DECLINED"&&(!t.note||t.note.length<3)))return null;
  items.push({requestId:t.requestId,releaseId:t.releaseId,title:t.title,artist:t.artist,service:t.service,amount:t.amount,decision:t.decision,note:t.note,requestedAt:t.requestedAt,decidedAt:t.decidedAt});
 }
 return {kind:a.action,scope:a.scope,items,offset:a.offset,hasMore:v.hasMore,paymentEnabled:false,activationEnabled:false};
}
