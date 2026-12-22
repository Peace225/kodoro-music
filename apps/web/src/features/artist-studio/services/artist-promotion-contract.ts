export const PROMOTION_XAF=Object.freeze({
 ASSISTED_PUBLICATION:{durationDays:null},
 BOOST_7D:{durationDays:7},
 CAMPAIGN_30D:{durationDays:30},
} as const);
export type PromotionService=keyof typeof PROMOTION_XAF;
export type PromotionAction={action:"READ";releaseId:string}|{action:"REQUEST";releaseId:string;service:PromotionService;tariffRevision:string}|{action:"CANCEL";releaseId:string;requestId:string};
export type ReviewState="NONE"|"PENDING"|"ACCEPTED"|"DECLINED";
export type PromotionItem={service:PromotionService;amount:number;currentAmount:number;tariffRevision:string;requestTariffRevision:string|null;durationDays:number|null;requestId:string|null;reviewState:ReviewState;reviewNote:string|null};
export type PromotionSnapshot={releaseId:string;title:string;currency:"XAF";items:PromotionItem[];sponsorship:"NONE"|"PREPARED";officialPublication:"NONE"|"PREPARED"|"RECHECK_REQUIRED";publisherLabel:"KÖDÖRÖ MUSIC OFFICIEL"|null;paymentEnabled:false;activationEnabled:false;officialPublishingEnabled:false};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,...fields:string[])=>Object.keys(v).length===fields.length&&fields.every(f=>Object.hasOwn(v,f));
const amount=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=100000;
const service=(v:unknown):v is PromotionService=>v==="ASSISTED_PUBLICATION"||v==="BOOST_7D"||v==="CAMPAIGN_30D";
export function parsePromotionAction(v:unknown):PromotionAction|null{
 if(!record(v)||!uuid(v.releaseId))return null;
 if(v.action==="READ"&&keys(v,"action","releaseId"))return {action:"READ",releaseId:v.releaseId};
 if(v.action==="REQUEST"&&keys(v,"action","releaseId","service","tariffRevision")&&service(v.service)&&uuid(v.tariffRevision))
  return {action:"REQUEST",releaseId:v.releaseId,service:v.service,tariffRevision:v.tariffRevision};
 if(v.action==="CANCEL"&&keys(v,"action","releaseId","requestId")&&uuid(v.requestId))
  return {action:"CANCEL",releaseId:v.releaseId,requestId:v.requestId};
 return null;
}
export function parsePromotionSnapshot(v:unknown,id:string):PromotionSnapshot|null{
 if(!record(v)||v.releaseId!==id||!uuid(v.releaseId)||typeof v.title!=="string"||[...v.title].length<2||[...v.title].length>160||
    v.currency!=="XAF"||v.paymentEnabled!==false||v.activationEnabled!==false||v.officialPublishingEnabled!==false||
    (v.sponsorship!=="NONE"&&v.sponsorship!=="PREPARED")||
    (v.officialPublication!=="NONE"&&v.officialPublication!=="PREPARED"&&v.officialPublication!=="RECHECK_REQUIRED")||
    v.publisherLabel!==(v.officialPublication==="NONE"?null:"KÖDÖRÖ MUSIC OFFICIEL")||
    !Array.isArray(v.items)||v.items.length!==3)return null;
 const items:PromotionItem[]=[],seen=new Set<PromotionService>(),requests=new Set<string>();
 for(const row of v.items){
  if(!record(row)||!service(row.service)||seen.has(row.service)||
     !amount(row.amount)||!amount(row.currentAmount)||!uuid(row.tariffRevision)||
     (row.requestId===null?(row.requestTariffRevision!==null||row.amount!==row.currentAmount):!uuid(row.requestTariffRevision))||
     (row.requestTariffRevision===row.tariffRevision&&row.amount!==row.currentAmount)||row.durationDays!==PROMOTION_XAF[row.service].durationDays||
     (row.requestId!==null&&(!uuid(row.requestId)||requests.has(row.requestId))))return null;
  if((row.reviewState!=="NONE"&&row.reviewState!=="PENDING"&&row.reviewState!=="ACCEPTED"&&row.reviewState!=="DECLINED")||
     (row.requestId===null)!==(row.reviewState==="NONE")||
     (row.reviewNote!==null&&(typeof row.reviewNote!=="string"||[...row.reviewNote].length>500||/[\u0000-\u001f\u007f-\u009f]/.test(row.reviewNote)))||
     ((row.reviewState==="NONE"||row.reviewState==="PENDING")&&row.reviewNote!==null)||
     (row.reviewState==="DECLINED"&&(typeof row.reviewNote!=="string"||row.reviewNote.trim().length<3)))return null;
  seen.add(row.service);if(row.requestId!==null)requests.add(row.requestId);
  items.push({service:row.service,amount:row.amount,currentAmount:row.currentAmount,tariffRevision:row.tariffRevision,requestTariffRevision:row.requestTariffRevision as string|null,durationDays:PROMOTION_XAF[row.service].durationDays,requestId:row.requestId,reviewState:row.reviewState,reviewNote:row.reviewNote});
 }
 return {releaseId:id,title:v.title,currency:"XAF",items,sponsorship:v.sponsorship,officialPublication:v.officialPublication,publisherLabel:v.officialPublication==="NONE"?null:"KÖDÖRÖ MUSIC OFFICIEL",paymentEnabled:false,activationEnabled:false,officialPublishingEnabled:false};
}
export function matchesPromotionAction(v:PromotionSnapshot,action:PromotionAction){
 return v.releaseId===action.releaseId&&(action.action==="READ"||(action.action==="REQUEST"?
  v.items.some(row=>row.service===action.service&&row.requestId!==null&&row.requestTariffRevision===action.tariffRevision):v.items.every(row=>row.requestId!==action.requestId)));
}
