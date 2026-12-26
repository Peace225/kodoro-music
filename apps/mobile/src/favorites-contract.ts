export type FavoriteKind="RECORDING"|"RELEASE";
export type FavoriteStatus={isFavorite:boolean};
type Base={id:string;title:string;favoritedAt:string};
export type FavoriteRecording=Base&{durationSeconds:number|null;genreName:string|null};
export type FavoriteRelease=Base&{slug:string;type:"SINGLE"|"EP"|"ALBUM"};
export type FavoritePage={kind:"RECORDING";items:FavoriteRecording[];hasMore:boolean}
  |{kind:"RELEASE";items:FavoriteRelease[];hasMore:boolean};
export function isRecord(v:unknown):v is Record<string,unknown>{return typeof v==="object"&&v!==null&&!Array.isArray(v);}
export function isKind(v:unknown):v is FavoriteKind{return v==="RECORDING"||v==="RELEASE";}
export function isTargetId(v:unknown):v is string{return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);}
export function isPage(v:unknown,max:number):v is number{return typeof v==="number"&&Number.isSafeInteger(v)&&v>=1&&v<=max;}
export function exactKeys(v:Record<string,unknown>,keys:string[]){return Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));}
export function parseFavoriteStatus(v:unknown):FavoriteStatus|null{return isRecord(v)&&typeof v.isFavorite==="boolean"?{isFavorite:v.isFavorite}:null;}
function base(v:unknown):Base|null{
 if(!isRecord(v)||!isTargetId(v.id)||typeof v.title!=="string"||v.title.length>250||typeof v.favoritedAt!=="string"||!Number.isFinite(Date.parse(v.favoritedAt)))return null;
 return {id:v.id,title:v.title,favoritedAt:v.favoritedAt};
}
export function parseFavoritePage(v:unknown,kind:FavoriteKind,limit:number):FavoritePage|null{
 if(!isRecord(v)||v.kind!==kind||!Array.isArray(v.items)||v.items.length>limit||typeof v.hasMore!=="boolean")return null;
 const seen=new Set<string>();
 const releases:FavoriteRelease[]=[],recordings:FavoriteRecording[]=[];
 for(const item of v.items){
  if(!isRecord(item))return null;
  const b=base(item);if(!b||seen.has(b.id))return null;seen.add(b.id);
  if(kind==="RELEASE"){
   if(typeof item.slug!=="string"||item.slug.length>180||(item.type!=="ALBUM"&&item.type!=="SINGLE"&&item.type!=="EP"))return null;
   releases.push({...b,slug:item.slug,type:item.type});
  }else{
   if(!(item.durationSeconds===null||typeof item.durationSeconds==="number"&&Number.isSafeInteger(item.durationSeconds)&&item.durationSeconds>=0)||
      !(item.genreName===null||typeof item.genreName==="string"))return null;
   recordings.push({...b,durationSeconds:item.durationSeconds,genreName:item.genreName});
  }
 }
 return kind==="RELEASE"?{kind,items:releases,hasMore:v.hasMore}:{kind,items:recordings,hasMore:v.hasMore};
}
