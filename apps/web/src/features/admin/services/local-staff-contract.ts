export const staffKey=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{43}$/.test(v);
export const staffLabel=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_.-]{3,50}$/.test(v);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==="string"&&[...v].length>=2&&[...v].length<=max&&!/[\u0000-\u001f\u007f-\u009f]/.test(v);
export const SERVICES={ASSISTED_PUBLICATION:{days:null},BOOST_7D:{days:7},CAMPAIGN_30D:{days:30}} as const;
export type StaffService=keyof typeof SERVICES;
const service=(x:unknown):x is StaffService=>x==="ASSISTED_PUBLICATION"||x==="BOOST_7D"||x==="CAMPAIGN_30D";
export const STAFF_ROLES=["ARTIST_MANAGER","AUDIO_MANAGER","EDITORIAL_MANAGER","MARKETING_MANAGER","FINANCE_MANAGER"] as const;
export type ManagedRole=typeof STAFF_ROLES[number];
export type StaffRole=ManagedRole|"SUPER_ADMIN"|"UNASSIGNED";
export const managedRole=(v:unknown):v is ManagedRole=>STAFF_ROLES.some(r=>r===v);
export const staffRole=(v:unknown):v is StaffRole=>managedRole(v)||v==="SUPER_ADMIN"||v==="UNASSIGNED";
export type StaffMember={label:string;role:StaffRole;enabled:boolean};
export const ROLE_NAMES:Record<StaffRole,string>={SUPER_ADMIN:"Super-administrateur",ARTIST_MANAGER:"Responsable artistes",AUDIO_MANAGER:"Responsable audio",EDITORIAL_MANAGER:"Responsable éditorial",MARKETING_MANAGER:"Responsable marketing",FINANCE_MANAGER:"Responsable financier",UNASSIGNED:"Non attribué"};
export type StaffAction={action:"CREATE"|"ASSIGN";label:string;role:ManagedRole}|{action:"DISABLE"|"ROTATE";label:string};
export function parseStaffAction(v:unknown):StaffAction|null{
 if(!record(v)||!staffLabel(v.label)||v.label.toLowerCase()==="kodoro-admin")return null;
 if((v.action==="CREATE"||v.action==="ASSIGN")&&Object.keys(v).length===3&&managedRole(v.role))return {action:v.action,label:v.label,role:v.role};
 if((v.action==="DISABLE"||v.action==="ROTATE")&&Object.keys(v).length===2)return {action:v.action,label:v.label};
 return null;
}
export function parseStaffMember(v:unknown):StaffMember|null{
 return record(v)&&staffLabel(v.label)&&staffRole(v.role)&&typeof v.enabled==="boolean"?{label:v.label,role:v.role,enabled:v.enabled}:null;
}
export const validServiceAmount=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=100000;
export type StaffTariff={service:StaffService;amount:number;days:number|null;revision:string};
export type TariffAction={action:"UPDATE_TARIFF";service:StaffService;amount:number;expectedRevision:string};
export function parseTariffAction(v:unknown):TariffAction|null{
 return record(v)&&Object.keys(v).length===4&&v.action==="UPDATE_TARIFF"&&service(v.service)&&validServiceAmount(v.amount)&&uuid(v.expectedRevision)?{action:v.action,service:v.service,amount:v.amount,expectedRevision:v.expectedRevision}:null;
}
export function parseStaffTariff(v:unknown):StaffTariff|null{
 return record(v)&&service(v.service)&&validServiceAmount(v.amount)&&v.days===SERVICES[v.service].days&&uuid(v.revision)?{service:v.service,amount:v.amount,days:SERVICES[v.service].days,revision:v.revision}:null;
}
export type StaffDashboard={label:string;role:Exclude<StaffRole,"UNASSIGNED">;staffMembers:StaffMember[];currency:"XAF";services:StaffTariff[];
 requests:{requestId:string;releaseId:string;artist:string;title:string;service:StaffService;amount:number;decision:"PENDING"|"ACCEPTED"|"DECLINED"}[];
 drafts:{draftId:string;artist:string;title:string;hasAudio:boolean}[];
 priceEditingEnabled:boolean;audioUploadEnabled:false;publicationEnabled:false};
export function parseStaffLogin(v:unknown):{accessKey:string}|null{
 return record(v)&&Object.keys(v).length===1&&staffKey(v.accessKey)?{accessKey:v.accessKey}:null;
}
export function parseStaffDashboard(v:unknown):StaffDashboard|null{
 if(!record(v)||!staffLabel(v.label)||!staffRole(v.role)||v.role==="UNASSIGNED"||!Array.isArray(v.staffMembers)||v.staffMembers.length>100||v.currency!=="XAF"||v.priceEditingEnabled!==(v.role==="SUPER_ADMIN")||v.audioUploadEnabled!==false||v.publicationEnabled!==false||
  !Array.isArray(v.services)||v.services.length!==(v.role==="SUPER_ADMIN"||v.role==="FINANCE_MANAGER"?3:0)||!Array.isArray(v.requests)||v.requests.length>50||!Array.isArray(v.drafts)||v.drafts.length>50)return null;
 const staffMembers:StaffMember[]=[];
 if(v.role!=="SUPER_ADMIN"&&v.staffMembers.length)return null;
 for(const item of v.staffMembers){const member=parseStaffMember(item);if(!member||staffMembers.some(m=>m.label===member.label))return null;staffMembers.push(member);}
 if(v.role==="SUPER_ADMIN"&&!staffMembers.some(m=>m.label===v.label&&m.role==="SUPER_ADMIN"&&m.enabled))return null;
 if(!["SUPER_ADMIN","ARTIST_MANAGER","EDITORIAL_MANAGER","MARKETING_MANAGER"].includes(v.role)&&v.requests.length)return null;
 if(!["SUPER_ADMIN","ARTIST_MANAGER","AUDIO_MANAGER"].includes(v.role)&&v.drafts.length)return null;
 const seen=new Set<StaffService>(),services:StaffDashboard["services"]=[],requests:StaffDashboard["requests"]=[],drafts:StaffDashboard["drafts"]=[];
 for(const s of v.services){
  const tariff=parseStaffTariff(s);if(!tariff||seen.has(tariff.service))return null;
  seen.add(tariff.service);services.push(tariff);
 }
 for(const q of v.requests){
  if(!record(q)||!uuid(q.requestId)||!uuid(q.releaseId)||!text(q.artist,120)||!text(q.title,160)||!service(q.service)||
   (v.role==="EDITORIAL_MANAGER"&&q.service!=="ASSISTED_PUBLICATION")||(v.role==="MARKETING_MANAGER"&&q.service==="ASSISTED_PUBLICATION")||!validServiceAmount(q.amount)||(q.decision!=="PENDING"&&q.decision!=="ACCEPTED"&&q.decision!=="DECLINED"))return null;
  requests.push({requestId:q.requestId,releaseId:q.releaseId,artist:q.artist,title:q.title,service:q.service,amount:q.amount,decision:q.decision});
 }
 for(const d of v.drafts){
  if(!record(d)||!uuid(d.draftId)||!text(d.artist,120)||!text(d.title,160)||typeof d.hasAudio!=="boolean")return null;
  drafts.push({draftId:d.draftId,artist:d.artist,title:d.title,hasAudio:d.hasAudio});
 }
 return {label:v.label,role:v.role,staffMembers,currency:"XAF",services,requests,drafts,priceEditingEnabled:v.role==="SUPER_ADMIN",audioUploadEnabled:false,publicationEnabled:false};
}
