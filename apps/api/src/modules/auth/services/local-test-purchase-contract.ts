const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const amount=(v:unknown):v is 500|1000|2000=>v===500||v===1000||v===2000;
export type LocalOfferAction={action:"READ"|"DISABLE";publicationId:string}|{action:"ENABLE";publicationId:string;rightsAttested:true};
export type LocalOffer={publicationId:string;eligible:boolean;amount:500|1000|2000|null;enabled:boolean;currency:"XAF";localOnly:true;chargedAmount:0};
export function parseLocalOfferAction(v:unknown):LocalOfferAction|null{
 if(!rec(v)||!id(v.publicationId))return null;
 if((v.action==="READ"||v.action==="DISABLE")&&exact(v,"action","publicationId"))return {action:v.action,publicationId:v.publicationId};
 if(v.action==="ENABLE"&&exact(v,"action","publicationId","rightsAttested")&&v.rightsAttested===true)return {action:v.action,publicationId:v.publicationId,rightsAttested:true};
 return null;
}
export function parseLocalOffer(v:unknown,a:LocalOfferAction):LocalOffer|null{
 if(!rec(v)||v.publicationId!==a.publicationId||typeof v.eligible!=="boolean"||typeof v.enabled!=="boolean"||v.currency!=="XAF"||v.localOnly!==true||v.chargedAmount!==0||
  (v.eligible?!amount(v.amount):v.amount!==null)||(v.enabled&&!v.eligible)||(a.action==="ENABLE"&&!v.enabled)||(a.action==="DISABLE"&&v.enabled))return null;
 return {publicationId:a.publicationId,eligible:v.eligible,amount:v.amount as LocalOffer["amount"],enabled:v.enabled,currency:"XAF",localOnly:true,chargedAmount:0};
}
export type LocalPurchaseAction={action:"READ";releaseId:string}|{action:"ACQUIRE";releaseId:string;expectedAmount:500|1000|2000;confirm:"ACHAT-SIMULE"};
export type LocalPurchaseQuote={releaseId:string;available:boolean;amount:500|1000|2000|null;acquired:boolean;purchaseId:string|null;currency:"XAF";chargedAmount:0;simulation:true};
export function parseLocalPurchaseAction(v:unknown):LocalPurchaseAction|null{
 if(!rec(v)||!id(v.releaseId))return null;
 if(v.action==="READ"&&exact(v,"action","releaseId"))return {action:v.action,releaseId:v.releaseId};
 if(v.action==="ACQUIRE"&&exact(v,"action","releaseId","expectedAmount","confirm")&&amount(v.expectedAmount)&&v.confirm==="ACHAT-SIMULE")return {action:v.action,releaseId:v.releaseId,expectedAmount:v.expectedAmount,confirm:v.confirm};
 return null;
}
export function parseLocalPurchaseQuote(v:unknown,a:LocalPurchaseAction):LocalPurchaseQuote|null{
 if(!rec(v)||v.releaseId!==a.releaseId||typeof v.available!=="boolean"||typeof v.acquired!=="boolean"||v.currency!=="XAF"||v.chargedAmount!==0||v.simulation!==true||
  (v.available?!amount(v.amount):v.amount!==null)||(v.acquired?(!v.available||!id(v.purchaseId)):v.purchaseId!==null)||
  (a.action==="ACQUIRE"&&(!v.acquired||v.amount!==a.expectedAmount)))return null;
 return {releaseId:a.releaseId,available:v.available,amount:v.amount as LocalPurchaseQuote["amount"],acquired:v.acquired,purchaseId:v.purchaseId as string|null,currency:"XAF",chargedAmount:0,simulation:true};
}

export type PublicLocalOffer={releaseId:string;available:boolean;amount:500|1000|2000|null;currency:"XAF";chargedAmount:0;simulation:true};
export function parsePublicOfferQuery(value:unknown):{releaseId:string}|null{
 return rec(value)&&exact(value,"releaseId")&&id(value.releaseId)?{releaseId:value.releaseId}:null;
}
export function parsePublicLocalOffer(value:unknown,releaseId:string):PublicLocalOffer|null{
 if(!rec(value)||!exact(value,"releaseId","available","amount","currency","chargedAmount","simulation")||value.releaseId!==releaseId||typeof value.available!=="boolean"||
    (value.available?!amount(value.amount):value.amount!==null)||value.currency!=="XAF"||value.chargedAmount!==0||value.simulation!==true)return null;
 return {releaseId,available:value.available,amount:value.amount as PublicLocalOffer["amount"],currency:"XAF",chargedAmount:0,simulation:true};
}
