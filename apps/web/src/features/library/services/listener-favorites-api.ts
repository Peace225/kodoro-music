import { parseFavoritePage,parseFavoriteStatus,type FavoriteKind } from "./listener-favorites-contract";
export class ListenerFavoritesApiError extends Error{
 constructor(public readonly status:number){super("Listener favorites request failed");this.name="ListenerFavoritesApiError";}
}
async function request(payload:object,signal?:AbortSignal):Promise<unknown>{
 let res:Response;
 try{res=await fetch("/api/local-listener/favorites",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",
  headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(payload),signal});}
 catch{throw new ListenerFavoritesApiError(0);}
 if(!res.ok)throw new ListenerFavoritesApiError(res.status);
 try{return await res.json();}catch{throw new ListenerFavoritesApiError(502);}
}
function required<T>(value:T|null):T{if(value===null)throw new ListenerFavoritesApiError(502);return value;}
export async function listListenerFavorites(kind:FavoriteKind,page=1,limit=20,signal?:AbortSignal){
 return required(parseFavoritePage(await request({action:"list",kind,page,limit},signal),kind,limit));
}
export async function getListenerFavoriteStatus(kind:FavoriteKind,targetId:string,signal?:AbortSignal){
 return required(parseFavoriteStatus(await request({action:"status",kind,targetId},signal)));
}
export async function setListenerFavorite(kind:FavoriteKind,targetId:string,enabled:boolean,signal?:AbortSignal){
 const result=required(parseFavoriteStatus(await request({action:"set",kind,targetId,enabled},signal)));
 if(result.isFavorite!==enabled)throw new ListenerFavoritesApiError(502);
 return result;
}
