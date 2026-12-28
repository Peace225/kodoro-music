export type Kind="PROFESSIONAL"|"ORGANIZATION";
export type Price={priceMode:"QUOTE"|"FREE"|"FIXED";amount:number|null;currency:"XOF"|"XAF"|null};
export type Fields=Price&{providerKind:Kind;displayName:string;title:string;description:string};
export type PublicRequest={action:"PUBLIC";query:string;countryCode:string};
export type PrivateRequest={action:"READ"}|({action:"PUBLISH";sharePublic:true}&Fields)|{action:"HIDE";offerId:string;confirm:true}|{action:"REQUEST";offerId:string;requesterName:string;message:string;confirm:true}|{action:"ACCEPT"|"DECLINE"|"CANCEL";requestId:string;confirm:true};
export type Offer=Fields&{id:string;countryCode:string;status:"ACTIVE"|"HIDDEN"};
export type Lead={id:string;offerTitle:string;requesterName:string;message:string;status:"PENDING"|"ACCEPTED"|"DECLINED"|"CANCELLED";createdAt:string};
export type PublicSnapshot={offers:Offer[];paymentsEnabled:false};
export type PrivateSnapshot=PublicSnapshot&{incoming:Lead[];outgoing:Lead[]};
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=(v:unknown,n:number,min=0):v is string=>typeof v==="string"&&[...v].length>=min&&[...v].length<=n&&!/[\x00-\x1f\x7f-\x9f]/.test(v)&&![...v].some(c=>c.length===1&&/[\ud800-\udfff]/.test(c));
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export const marketCurrency=(c:string)=>["CF","CM","TD","CG","GA","GQ"].includes(c)?"XAF":["CI","SN","BJ","TG","BF","ML","NE","GW"].includes(c)?"XOF":null;
const fieldsKeys=["providerKind","displayName","title","description","priceMode","amount","currency"];
function fields(v:Record<string,unknown>):Fields|null{
 if((v.providerKind!=="PROFESSIONAL"&&v.providerKind!=="ORGANIZATION")||!text(v.displayName,120,2)||v.displayName!==v.displayName.trim()||!text(v.title,120,2)||v.title!==v.title.trim()||!text(v.description,800,2))return null;
 if(v.priceMode==="FIXED"){if(typeof v.amount!=="number"||!Number.isSafeInteger(v.amount)||v.amount<1||v.amount>10000000||!["XAF","XOF"].includes(String(v.currency)))return null;}
 else if((v.priceMode!=="QUOTE"&&v.priceMode!=="FREE")||v.amount!==null||v.currency!==null)return null;
 return {providerKind:v.providerKind,displayName:v.displayName,title:v.title,description:v.description,priceMode:v.priceMode,amount:v.amount as Price["amount"],currency:v.currency as Price["currency"]};
}
export function parsePublicRequest(v:unknown):PublicRequest|null{
 return obj(v)&&exact(v,["action","query","countryCode"])&&v.action==="PUBLIC"&&text(v.query,80)&&typeof v.countryCode==="string"&&/^([A-Z]{2})?$/.test(v.countryCode)?{action:"PUBLIC",query:v.query,countryCode:v.countryCode}:null;
}
export function parsePrivateRequest(v:unknown):PrivateRequest|null{
 if(!obj(v))return null;
 if(v.action==="READ"&&exact(v,["action"]))return {action:"READ"};
 if(v.action==="PUBLISH"&&exact(v,["action","sharePublic",...fieldsKeys])&&v.sharePublic===true){const p=fields(v);return p?{action:"PUBLISH",sharePublic:true,...p}:null;}
 if(v.action==="HIDE"&&exact(v,["action","offerId","confirm"])&&uuid(v.offerId)&&v.confirm===true)return {action:"HIDE",offerId:v.offerId,confirm:true};
 if(v.action==="REQUEST"&&exact(v,["action","offerId","requesterName","message","confirm"])&&uuid(v.offerId)&&text(v.requesterName,120,2)&&v.requesterName.trim()===v.requesterName&&text(v.message,600,2)&&v.confirm===true)return {action:"REQUEST",offerId:v.offerId,requesterName:v.requesterName,message:v.message,confirm:true};
 if((v.action==="ACCEPT"||v.action==="DECLINE"||v.action==="CANCEL")&&exact(v,["action","requestId","confirm"])&&uuid(v.requestId)&&v.confirm===true)return {action:v.action,requestId:v.requestId,confirm:true};
 return null;
}
function offers(v:unknown,publicOnly:boolean):Offer[]|null{
 if(!Array.isArray(v)||v.length>50)return null;
 const rows:Offer[]=[],seen=new Set<string>();
 for(const x of v){
  if(!obj(x)||!uuid(x.id)||seen.has(x.id)||typeof x.countryCode!=="string"||! /^[A-Z]{2}$/.test(x.countryCode)||(x.status!=="ACTIVE"&&x.status!=="HIDDEN")||(publicOnly&&x.status!=="ACTIVE"))return null;
  const p=fields(x);if(!p||(p.priceMode==="FIXED"&&p.currency!==marketCurrency(x.countryCode)))return null;
  seen.add(x.id);rows.push({...p,id:x.id,countryCode:x.countryCode,status:x.status});
 }
 return rows;
}
function leads(v:unknown,max:number):Lead[]|null{
 if(!Array.isArray(v)||v.length>max)return null;
 const rows:Lead[]=[],seen=new Set<string>();
 for(const x of v){
  if(!obj(x)||!uuid(x.id)||seen.has(x.id)||!text(x.offerTitle,120,2)||!text(x.requesterName,120,2)||!text(x.message,600,2)||!["PENDING","ACCEPTED","DECLINED","CANCELLED"].includes(String(x.status))||typeof x.createdAt!=="string"||x.createdAt.length>40||!Number.isFinite(Date.parse(x.createdAt)))return null;
  seen.add(x.id);rows.push({id:x.id,offerTitle:x.offerTitle,requesterName:x.requesterName,message:x.message,status:x.status as Lead["status"],createdAt:x.createdAt});
 }
 return rows;
}
export function parsePublicSnapshot(v:unknown):PublicSnapshot|null{
 if(!obj(v)||v.paymentsEnabled!==false)return null;
 const o=offers(v.offers,true);return o?{offers:o,paymentsEnabled:false}:null;
}
export function parsePrivateSnapshot(v:unknown):PrivateSnapshot|null{
 if(!obj(v)||v.paymentsEnabled!==false)return null;
 const o=offers(v.offers,false),i=leads(v.incoming,100),x=leads(v.outgoing,50);
 return o&&i&&x?{offers:o,incoming:i,outgoing:x,paymentsEnabled:false}:null;
}
