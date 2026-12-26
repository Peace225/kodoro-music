/** Only public, approved catalog data can enter the application. */
export type Market = ""|"CF"|"CI";
export type ReleaseType = "SINGLE"|"EP"|"ALBUM";
export type Filter = ""|ReleaseType;
export type Release = {id:string;slug:string;title:string;type:ReleaseType;description:string|null;track_count:number};
export type Credit = {id:string;name:string;slug:string};
export type Track = {id:string;title:string};
export type ReleaseDetail = {release:Release;artists:Credit[];tracks:Track[]};
type Row = Record<string,unknown>;
const record=(v:unknown):v is Row=>!!v&&typeof v==="object"&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const slug=(v:unknown):v is string=>typeof v==="string"&&v.length<=180&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const label=(v:unknown,max=300):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const type=(v:unknown):v is ReleaseType=>v==="SINGLE"||v==="EP"||v==="ALBUM";

export function localBase(development:boolean):string|null{
  // Deliberately fail closed in any release build. No production endpoint exists yet.
  return development?"http://127.0.0.1:3001/api/local-catalog":null;
}

export function parseRelease(v:unknown):Release{
  if(!record(v)||!uuid(v.id)||!slug(v.slug)||!label(v.title)||!type(v.type)||
    !(v.description===null||typeof v.description==="string"&&v.description.length<=2000)||
    typeof v.track_count!=="number"||!Number.isSafeInteger(v.track_count)||v.track_count<1)throw Error("Catalogue invalide");
  return {id:v.id,slug:v.slug,title:v.title,type:v.type,description:v.description,track_count:v.track_count};
}
function page(v:unknown):unknown[]{
  if(!record(v)||!Array.isArray(v.items)||v.items.length>50||!record(v.pagination))throw Error("Catalogue invalide");
  return v.items;
}
export function parseReleasePage(v:unknown):Release[]{
  const seen=new Set<string>();
  return page(v).map(parseRelease).filter(r=>{if(seen.has(r.id))throw Error("Catalogue invalide");seen.add(r.id);return true;});
}
export function parseDetail(v:unknown,expected:Release):ReleaseDetail{
  if(!record(v))throw Error("Catalogue invalide");
  const release=parseRelease(v.release);
  if(release.id!==expected.id||release.slug!==expected.slug||release.type!==expected.type)throw Error("Sortie modifiée");
  const arts=page(v.artists).map(a=>{
    if(!record(a)||!uuid(a.artist_id)||!slug(a.slug)||!label(a.stage_name))throw Error("Artiste invalide");
    return {id:a.artist_id,slug:a.slug,name:a.stage_name};
  });
  const tracks=page(v.tracks).map(t=>{
    if(!record(t)||t.release_id!==release.id||!uuid(t.recording_id)||!label(t.title))throw Error("Piste invalide");
    return {id:t.recording_id,title:t.title};
  });
  return {release,artists:[...new Map(arts.map(a=>[a.id,a])).values()],tracks:[...new Map(tracks.map(t=>[t.id,t])).values()]};
}
export function releaseURL(base:string,market:Market,filter:Filter,query:string){
  if(base!==localBase(true)||!["","CF","CI"].includes(market)||!["","SINGLE","EP","ALBUM"].includes(filter))throw Error("Route indisponible");
  const q=query.trim();
  if(q.length>100||/[\u0000-\u001f\u007f]/.test(q))throw Error("Recherche invalide");
  const params=new URLSearchParams({page:"1",limit:"20"});
  if(market)params.set("country",market);
  if(filter)params.set("type",filter);
  if(q.length>=2)params.set("q",q);
  return base+"/releases?"+params;
}
export function previewURL(base:string,recordingId:string){
  if(base!==localBase(true)||!uuid(recordingId))throw Error("Extrait invalide");
  return base+"/preview?"+new URLSearchParams({recordingId});
}
export async function previewAvailable(base:string,recordingId:string,signal:AbortSignal,fetcher:typeof fetch=fetch){
  const url=previewURL(base,recordingId);
  try{
    const r=await fetcher(url,{method:"HEAD",credentials:"omit",cache:"no-store",redirect:"error",signal});
    const n=Number(r.headers.get("content-length"));
    return !signal.aborted&&r.status===200&&r.headers.get("content-type")==="audio/mpeg"&&Number.isSafeInteger(n)&&n>0&&n<=500000?url:null;
  }catch{return null;}
}
async function json(url:string,signal:AbortSignal,fetcher:typeof fetch){
  const r=await fetcher(url,{method:"GET",headers:{Accept:"application/json"},credentials:"omit",cache:"no-store",redirect:"error",signal});
  if(r.status===404)return null;
  if(r.status!==200)throw Error("Catalogue indisponible");
  return r.json() as Promise<unknown>;
}
export async function loadCatalog(base:string,market:Market,filter:Filter,query:string,signal:AbortSignal,fetcher:typeof fetch=fetch){
  const listing=await json(releaseURL(base,market,filter,query),signal,fetcher);
  if(listing===null)throw Error("Catalogue indisponible");
  const releases=parseReleasePage(listing);
  const result:ReleaseDetail[]=[];
  // A bounded queue avoids opening many connections on lower-cost phones or APIs.
  for(let i=0;i<releases.length;i+=4){
    const batch=await Promise.all(releases.slice(i,i+4).map(async r=>{
      if(filter&&r.type!==filter)throw Error("Filtre incohérent");
      const data=await json(base+"/releases/"+r.slug+"?page=1&limit=20",signal,fetcher);
      return data===null?null:parseDetail(data,r);
    }));
    if(signal.aborted)throw Error("Requête annulée");
    for(const d of batch)if(d)result.push(d);
  }
  return result;
}
