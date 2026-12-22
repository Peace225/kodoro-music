import {PRICING_XAF,isReleaseKind,type ReleaseKind} from "./commerce-pricing-policy";
export type CommerceAction={action:"READ";releaseId:string}|
 {action:"SAVE";releaseId:string;mode:"NONE"}|
 {action:"SAVE";releaseId:string;mode:"PAID";amount:number};
export type CommerceSnapshot={releaseId:string;title:string;trackCount:number;mode:"UNDECIDED"|"NONE"|"PAID";
 currency:"XOF"|"XAF";amount:number|null;releaseType:ReleaseKind;recommendedAmount:number;priceNeedsConfirmation:boolean;metadataReviewed:boolean;saleRightsDeclared:boolean;
 audioDeposited:boolean;audioChecked:boolean;salesEnabled:false};
const rec=(x:unknown):x is Record<string,unknown>=>typeof x==="object"&&x!==null&&!Array.isArray(x);
export const commerceId=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
export const validAmount=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=1&&x<=1000000;
const keys=(x:Record<string,unknown>,...allowed:string[])=>Object.keys(x).length===allowed.length&&allowed.every(k=>Object.hasOwn(x,k));
export function parseCommerceAction(x:unknown):CommerceAction|null{
 if(!rec(x)||!commerceId(x.releaseId))return null;
 const releaseId=x.releaseId.toLowerCase();
 if(x.action==="READ"&&keys(x,"action","releaseId"))return {action:"READ",releaseId};
 if(x.action==="SAVE"&&x.mode==="NONE"&&keys(x,"action","releaseId","mode"))return {action:"SAVE",releaseId,mode:"NONE"};
 if(x.action==="SAVE"&&x.mode==="PAID"&&keys(x,"action","releaseId","mode","amount")&&validAmount(x.amount)&&Object.values(PRICING_XAF).some(n=>n===x.amount))
  return {action:"SAVE",releaseId,mode:"PAID",amount:x.amount};
 return null;
}
export function parseCommerceSnapshot(value:unknown,id:string):CommerceSnapshot|null{
 if(!rec(value)||!commerceId(value.releaseId)||value.releaseId.toLowerCase()!==id.toLowerCase()||
  typeof value.title!=="string"||[...value.title].length<2||[...value.title].length>160||
  typeof value.trackCount!=="number"||!Number.isSafeInteger(value.trackCount)||value.trackCount<0||value.trackCount>30||
  (value.mode!=="UNDECIDED"&&value.mode!=="NONE"&&value.mode!=="PAID")||(value.currency!=="XOF"&&value.currency!=="XAF")||
  !isReleaseKind(value.releaseType)||value.recommendedAmount!==PRICING_XAF[value.releaseType]||typeof value.priceNeedsConfirmation!=="boolean"||
  typeof value.metadataReviewed!=="boolean"||typeof value.saleRightsDeclared!=="boolean"||
  typeof value.audioDeposited!=="boolean"||typeof value.audioChecked!=="boolean"||value.salesEnabled!==false)return null;
 const amount=value.mode==="PAID"&&validAmount(value.amount)?value.amount:null;
 if((value.mode==="PAID"&&amount===null)||(value.mode!=="PAID"&&value.amount!==null))return null;
 if(value.currency==="XAF"&&amount!==null&&!Object.values(PRICING_XAF).some(n=>n===amount))return null;
 const expected=value.mode!=="UNDECIDED"&&(value.currency!=="XAF"||(value.mode==="PAID"&&amount!==value.recommendedAmount));
 if(value.priceNeedsConfirmation!==expected||(value.mode==="UNDECIDED"&&value.currency!=="XAF"))return null;
 return {releaseId:value.releaseId.toLowerCase(),title:value.title,trackCount:value.trackCount,mode:value.mode,
  currency:value.currency,amount,releaseType:value.releaseType,recommendedAmount:PRICING_XAF[value.releaseType],priceNeedsConfirmation:expected,metadataReviewed:value.metadataReviewed,saleRightsDeclared:value.saleRightsDeclared,
  audioDeposited:value.audioDeposited,audioChecked:value.audioChecked,salesEnabled:false};
}

export function matchesCommerceAction(value:CommerceSnapshot,action:CommerceAction):boolean{
 return action.action==="READ"||(value.mode===action.mode&&value.currency==="XAF"&&!value.priceNeedsConfirmation&&
  (action.mode==="NONE"?value.amount===null:value.amount===action.amount));
}
