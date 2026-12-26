export const KINDS=["SERVICE","TEAM","ROSTER","CATALOG","EVENT","PARTNERSHIP"] as const;
export const STATUSES=["DRAFT","WORKING","DONE","ARCHIVED"] as const;
export type EntryKind=typeof KINDS[number];
export type EntryStatus=typeof STATUSES[number];
export type Currency="XAF"|"XOF";
type PriceMode="QUOTE"|"FREE"|"FIXED";
export type EntryFields={kind:EntryKind;title:string;description:string;status:EntryStatus;priceMode:PriceMode|null;amount:number|null;currency:Currency|null};
export type Entry=EntryFields&{id:string;version:string;updatedAt:string};
export type BusinessRequest={action:"READ"}|({action:"CREATE"}&EntryFields)|({action:"UPDATE";id:string;version:string}&EntryFields)|{action:"DELETE";id:string;version:string;confirm:true};
export type BusinessSnapshot={countryCode:string;entries:Entry[];changedId:string|null;publicationEnabled:false;paymentsEnabled:false};
export function marketCurrency(country:string):Currency|null{
 return ["CF","CM","TD","CG","GA","GQ"].includes(country)?"XAF":["CI","SN","BJ","TG","BF","ML","NE","GW"].includes(country)?"XOF":null;
}
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const str=(v:unknown,n:number,min=0):v is string=>typeof v==="string"&&[...v].length>=min&&[...v].length<=n&&!/[\x00-\x1f\x7f-\x9f]/.test(v)&&![...v].some(c=>c.length===1&&/[\ud800-\udfff]/.test(c));
const keys=["kind","title","description","status","priceMode","amount","currency"];
function fields(v:Record<string,unknown>):EntryFields|null{
 if(!(KINDS as readonly unknown[]).includes(v.kind)||!(STATUSES as readonly unknown[]).includes(v.status)||!str(v.title,120,2)||v.title.trim()!==v.title||!str(v.description,800))return null;
 if(v.kind!=="SERVICE"){if(v.priceMode!==null||v.amount!==null||v.currency!==null)return null;}
 else if(v.priceMode==="FIXED"){if(!Number.isSafeInteger(v.amount)||typeof v.amount!=="number"||v.amount<1||v.amount>10_000_000||(v.currency!=="XAF"&&v.currency!=="XOF"))return null;}
 else if(v.priceMode==="FREE"||v.priceMode==="QUOTE"){if(v.amount!==null||v.currency!==null)return null;}
 else return null;
 return{kind:v.kind as EntryKind,title:v.title,description:v.description,status:v.status as EntryStatus,priceMode:v.priceMode as PriceMode|null,amount:v.amount as number|null,currency:v.currency as Currency|null};
}
export function parseOrganizationBusinessRequest(v:unknown):BusinessRequest|null{
 if(!obj(v))return null;
 if(v.action==="READ"&&exact(v,["action"]))return {action:"READ"};
 if(v.action==="DELETE"&&exact(v,["action","id","version","confirm"])&&uuid(v.id)&&uuid(v.version)&&v.confirm===true)return{action:"DELETE",id:v.id,version:v.version,confirm:true};
 if(v.action==="CREATE"&&exact(v,["action",...keys])){const p=fields(v);return p?{action:"CREATE",...p}:null;}
 if(v.action==="UPDATE"&&exact(v,["action","id","version",...keys])&&uuid(v.id)&&uuid(v.version)){const p=fields(v);return p?{action:"UPDATE",id:v.id,version:v.version,...p}:null;}
 return null;
}
export function parseOrganizationBusinessSnapshot(req:BusinessRequest,v:unknown):BusinessSnapshot|null{
 if(!obj(v)||v.publicationEnabled!==false||v.paymentsEnabled!==false||typeof v.countryCode!=="string"||!/^[A-Z]{2}$/.test(v.countryCode)||!Array.isArray(v.entries)||v.entries.length>300
 ||(req.action==="READ"?v.changedId!==null:!uuid(v.changedId)))return null;
 const entries:Entry[]=[],seen=new Set<string>(),counts:Record<EntryKind,number>={SERVICE:0,TEAM:0,ROSTER:0,CATALOG:0,EVENT:0,PARTNERSHIP:0};
 for(const item of v.entries){
  if(!obj(item)||!uuid(item.id)||seen.has(item.id)||!uuid(item.version)||typeof item.updatedAt!=="string"||item.updatedAt.length>40||!Number.isFinite(Date.parse(item.updatedAt)))return null;
  const p=fields(item);if(!p||++counts[p.kind]>50||p.priceMode==="FIXED"&&p.currency!==marketCurrency(v.countryCode))return null;
  seen.add(item.id);entries.push({...p,id:item.id,version:item.version,updatedAt:item.updatedAt});
 }
 if(req.action==="DELETE"&&(v.changedId!==req.id||seen.has(req.id)))return null;
 if(req.action==="CREATE"||req.action==="UPDATE"){
  const row=entries.find(x=>x.id===v.changedId);
  if(!row||keys.some(k=>row[k as keyof EntryFields]!==req[k as keyof EntryFields])||(req.action==="UPDATE"&&(row.id!==req.id||row.version===req.version)))return null;
 }
 return{countryCode:v.countryCode,entries,changedId:v.changedId as string|null,publicationEnabled:false,paymentsEnabled:false};
}
