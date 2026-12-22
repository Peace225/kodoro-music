export type ReleaseKind="SINGLE"|"EP"|"ALBUM";
export type ReleasePlan={id:string;title:string;kind:ReleaseKind;trackIds:string[]};
export type Workspace={stageName:string;countryCode:string;biography:string;drafts:{id:string;title:string}[];releases:ReleasePlan[]};
export type ArtistAccountRequest={action:"READ"}|{action:"PROFILE";biography:string}|
 {action:"SAVE_RELEASE";id?:string;title:string;kind:ReleaseKind;trackIds:string[]}|
 {action:"REMOVE_RELEASE";id:string};
const obj=(x:unknown):x is Record<string,unknown>=>typeof x==="object"&&x!==null&&!Array.isArray(x);
const id=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const kind=(x:unknown):x is ReleaseKind=>x==="SINGLE"||x==="EP"||x==="ALBUM";
const keys=(x:Record<string,unknown>,...allowed:string[])=>Object.keys(x).every(k=>allowed.includes(k));
export const trackLimit=(x:ReleaseKind)=>x==="SINGLE"?1:x==="EP"?6:30;

function tracks(value:unknown,type:ReleaseKind):string[]|null{
 if(!Array.isArray(value)||value.length>trackLimit(type)||!value.every(id))return null;
 const normalized=value.map(x=>x.toLowerCase());
 return new Set(normalized).size===normalized.length?normalized:null;
}
const validUnicode=(value:string)=>![...value].some(char=>char.length===1&&/[\ud800-\udfff]/.test(char));
function name(value:unknown,max=160):string|null{
 if(typeof value!=="string")return null;
 const v=value.trim();
 return validUnicode(v)&&[...v].length>=2&&[...v].length<=max&&!/[\x00-\x1f\x7f-\x9f]/.test(v)?v:null;
}
function bio(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const v=value.replace(/\r\n?/g,"\n").trim();
 return validUnicode(v)&&[...v].length<=500&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(v)?v:null;
}
export function parseArtistAccountRequest(x:unknown):ArtistAccountRequest|null{
 if(!obj(x))return null;
 if(x.action==="READ"&&keys(x,"action"))return{action:"READ"};
 if(x.action==="PROFILE"&&keys(x,"action","biography")){
  const biography=bio(x.biography);
  return biography===null?null:{action:"PROFILE",biography};
 }
 if(x.action==="REMOVE_RELEASE"&&keys(x,"action","id")&&id(x.id))return{action:"REMOVE_RELEASE",id:x.id.toLowerCase()};
 if(x.action==="SAVE_RELEASE"&&keys(x,"action","id","title","kind","trackIds")&&kind(x.kind)){
  const title=name(x.title),trackIds=tracks(x.trackIds,x.kind);
  if(!title||!trackIds||("id" in x&&!id(x.id)))return null;
  return{action:"SAVE_RELEASE",title,kind:x.kind,trackIds,...(id(x.id)?{id:x.id.toLowerCase()}:{})};
 }
 return null;
}
export function parseArtistWorkspace(x:unknown):Workspace|null{
 if(!obj(x)||typeof x.countryCode!=="string"||!/^[A-Z]{2}$/.test(x.countryCode)||
    !Array.isArray(x.drafts)||x.drafts.length>30||!Array.isArray(x.releases)||x.releases.length>30)return null;
 const stageName=name(x.stageName,120),biography=bio(x.biography);
 if(!stageName||biography===null)return null;
 const drafts:Workspace["drafts"]=[],releases:ReleasePlan[]=[];
 const known=new Set<string>(),seen=new Set<string>();
 for(const d of x.drafts){
  if(!obj(d)||!id(d.id))return null;
  const key=d.id.toLowerCase(),title=name(d.title);
  if(!title||known.has(key))return null;
  known.add(key);drafts.push({id:key,title});
 }
 for(const r of x.releases){
  if(!obj(r)||!id(r.id)||!kind(r.kind))return null;
  const key=r.id.toLowerCase(),title=name(r.title),trackIds=tracks(r.trackIds,r.kind);
  if(!title||!trackIds||trackIds.some(t=>!known.has(t))||seen.has(key))return null;
  seen.add(key);releases.push({id:key,title,kind:r.kind,trackIds});
 }
 return{stageName,countryCode:x.countryCode,biography,drafts,releases};
}
