import React,{useEffect,useRef,useState,useCallback} from "react";
import {ActivityIndicator,Alert,AppState,Pressable,Text,TextInput,View,Switch} from "react-native";
import {favoriteList,ListenerError,listeningHistory,playlist,setFavorite,type Session} from "./listener";
import type {FavoriteKind,FavoritePage} from "./favorites-contract";
import type {PlaylistDetail,PlaylistSummary,PlaylistRequest} from "./playlists-contract";
import type {HistorySnapshot} from "./history-contract";
export type Palette={bg:string;card:string;line:string;text:string;muted:string;accent:string;soft:string;inverse:string};
type Area="favorites"|"playlists"|"history";
type Shared={base:string;session:Session;p:Palette;onUnauthorized:()=>void};
export function useCollectionTask(session:Session,onUnauthorized:()=>void){
 const op=useRef<AbortController|null>(null),mounted=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const authExpired=useRef(onUnauthorized);authExpired.current=onUnauthorized;
 const cancel=useCallback(()=>{op.current?.abort();op.current=null;setBusy(false);},[]);
 useEffect(()=>{mounted.current=true;const sub=AppState.addEventListener("change",state=>{if(state!=="active")cancel();});return()=>{mounted.current=false;sub.remove();op.current?.abort();op.current=null;};},[cancel,session.token]);
 const perform=useCallback(async(job:(sig:AbortSignal)=>Promise<void>)=>{
  if(!mounted.current||op.current)return;
  const c=new AbortController();op.current=c;setBusy(true);setError("");
  const t=setTimeout(()=>c.abort(),15000);
  try{await job(c.signal);}catch(e){
   if(op.current===c){if(e instanceof ListenerError&&e.status===401)authExpired.current();
    setError(e instanceof ListenerError&&e.status===404?"Ce titre ou cette playlist n’est plus disponible.":e instanceof ListenerError&&e.status===409?"Limite atteinte ou données modifiées. Actualise.":"Synchronisation impossible. Réessaie.");}
  }finally{clearTimeout(t);if(op.current===c){op.current=null;setBusy(false);}}
 },[]);
 return {busy,error,perform,cancel};
}
function Button({p,label,onPress,disabled=false,secondary=false}:{p:Palette;label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{minHeight:42,padding:10,borderRadius:11,backgroundColor:secondary?p.soft:p.accent,opacity:disabled?.45:1,alignItems:"center",justifyContent:"center"}}><Text style={{color:secondary?p.accent:p.inverse,fontWeight:"800"}}>{label}</Text></Pressable>;
}
export default function LibraryExtras({area,base,session,p,onUnauthorized}:{area:Area}&Shared){
 const task=useCollectionTask(session,onUnauthorized);
 const [kind,setKind]=useState<FavoriteKind>("RECORDING"),[favorites,setFavorites]=useState<FavoritePage|null>(null),[page,setPage]=useState(1);
 const [lists,setLists]=useState<PlaylistSummary[]|null>(null),[detail,setDetail]=useState<PlaylistDetail|null>(null),[name,setName]=useState(""),[rename,setRename]=useState("");
 const [hist,setHist]=useState<HistorySnapshot|null>(null);
 const currentKey=useRef(area+":"+session.token);currentKey.current=area+":"+session.token;
 const reqKey=area+":"+session.token;
 const live=(sig:AbortSignal)=>!sig.aborted&&currentKey.current===reqKey;
 const refresh=useCallback(()=>{void task.perform(async sig=>{
  if(area==="favorites"){const r=await favoriteList(base,session,kind,1,sig);if(live(sig)){setFavorites(r);setPage(1);}}
  if(area==="playlists"){const r=await playlist(base,session,{action:"LIST"},sig);if(live(sig)){setLists(r.items);setDetail(null);}}
  if(area==="history"){const r=await listeningHistory(base,session,{action:"READ"},sig);if(live(sig))setHist(r);}
 });},[area,base,session.token,kind,task.perform]);
 useEffect(()=>{task.cancel();setFavorites(null);setLists(null);setDetail(null);setHist(null);setRename("");setName("");refresh();return task.cancel;},[refresh,task.cancel]);
 useEffect(()=>{const sub=AppState.addEventListener("change",state=>{if(state==="active")refresh();});return()=>sub.remove();},[refresh]);
 const txt={color:p.text,fontSize:15},muted={color:p.muted,fontSize:13,lineHeight:19},panel={backgroundColor:p.card,borderWidth:1,borderColor:p.line,borderRadius:18,padding:16,gap:12},field={color:p.text,backgroundColor:p.bg,borderColor:p.line,borderWidth:1,borderRadius:10,padding:11};
 const btn=(label:string,onPress:()=>void,disabled=task.busy,secondary=false)=><Button p={p} label={label} onPress={onPress} disabled={disabled} secondary={secondary}/>;
 function favoriteMore(){if(!favorites?.hasMore)return;const n=page+1;void task.perform(async sig=>{const r=await favoriteList(base,session,kind,n,sig);if(!live(sig))return;setPage(n);setFavorites(prev=>{
  if(!prev||prev.kind!==r.kind)return r;
  if(prev.kind==="RECORDING"&&r.kind==="RECORDING")return {...r,items:[...new Map([...prev.items,...r.items].map(i=>[i.id,i])).values()]};
  if(prev.kind==="RELEASE"&&r.kind==="RELEASE")return {...r,items:[...new Map([...prev.items,...r.items].map(i=>[i.id,i])).values()]};
  return r;
 });});}
 function removeFavorite(id:string){void task.perform(async sig=>{await setFavorite(base,session,kind,id,false,sig);const r=await favoriteList(base,session,kind,1,sig);if(live(sig)){setFavorites(r);setPage(1);}});}
 function open(id:string){void task.perform(async sig=>{const r=await playlist(base,session,{action:"GET",playlistId:id},sig);if(live(sig)){setDetail(r);setRename(r.name);}});}
 function mutate(input:PlaylistRequest,openId?:string){void task.perform(async sig=>{
  await playlist(base,session,input,sig);
  if(openId){const r=await playlist(base,session,{action:"GET",playlistId:openId},sig);if(live(sig)){setDetail(r);setRename(r.name);}}
  const list=await playlist(base,session,{action:"LIST"},sig);if(live(sig)){setLists(list.items);if(!openId)setDetail(null);if(input.action==="CREATE")setName("");}
 });}
 function updateHistory(input:{action:"PREFERENCE";enabled:boolean}|{action:"CLEAR"}){void task.perform(async sig=>{const r=await listeningHistory(base,session,input,sig);if(live(sig))setHist(r);});}
 return <View style={panel}>
  <Text style={{...txt,fontSize:21,fontWeight:"800"}}>{area==="favorites"?"Mes favoris":area==="playlists"?"Mes playlists":"Historique d’écoute"}</Text>
  {btn("Actualiser",refresh,task.busy,true)}
  {area==="favorites"?<>
   <View style={{flexDirection:"row",gap:8}}>{(["RECORDING","RELEASE"] as const).map(v=><View key={v} style={{flex:1}}>{btn(v==="RECORDING"?"Morceaux":"Sorties",()=>setKind(v),task.busy,kind!==v)}</View>)}</View>
   {!favorites?<Text style={muted}>Chargement…</Text>:favorites.items.length===0?<Text style={muted}>Aucun favori de ce type.</Text>:favorites.items.map(item=><View key={item.id} style={{gap:7,paddingBottom:8,borderBottomWidth:1,borderColor:p.line}}><Text style={txt}>{item.title}</Text>{btn("Retirer des favoris",()=>removeFavorite(item.id),task.busy,true)}</View>)}
   {favorites?.hasMore&&btn("Charger plus",favoriteMore)}
  </>:area==="playlists"?detail?<>
   <Text style={{...txt,fontWeight:"800"}}>{detail.name}</Text><TextInput accessibilityLabel="Renommer la playlist" maxLength={100} placeholderTextColor={p.muted} value={rename} onChangeText={setRename} style={field}/>
   {btn("Renommer",()=>mutate({action:"RENAME",playlistId:detail.id,name:rename},detail.id),task.busy||!rename.trim()||rename===detail.name)}
   {detail.tracks.length===0?<Text style={muted}>Aucun morceau ; ajoute des morceaux depuis le catalogue.</Text>:detail.tracks.map((t,i)=><View key={t.id} style={{gap:7,borderBottomWidth:1,borderColor:p.line,paddingBottom:8}}><Text style={txt}>{i+1}. {t.title}</Text>
    <View style={{flexDirection:"row",gap:8}}><View style={{flex:1}}>{btn("Monter",()=>mutate({action:"MOVE",playlistId:detail.id,recordingId:t.id,position:i},detail.id),task.busy||i===0,true)}</View><View style={{flex:1}}>{btn("Descendre",()=>mutate({action:"MOVE",playlistId:detail.id,recordingId:t.id,position:i+2},detail.id),task.busy||i===detail.tracks.length-1,true)}</View></View>
    {btn("Retirer",()=>mutate({action:"REMOVE",playlistId:detail.id,recordingId:t.id},detail.id),task.busy,true)}</View>)}
   {btn("Supprimer la playlist",()=>Alert.alert("Supprimer cette playlist ?","Cette action ne supprime pas les achats.",[{text:"Annuler",style:"cancel"},{text:"Supprimer",style:"destructive",onPress:()=>mutate({action:"DELETE",playlistId:detail.id})}]),task.busy,true)}
   {btn("Retour aux playlists",()=>setDetail(null),task.busy,true)}
  </>:<>
   <TextInput accessibilityLabel="Nom de la nouvelle playlist" maxLength={100} placeholder="Nouvelle playlist…" placeholderTextColor={p.muted} value={name} onChangeText={setName} style={field}/>
   {btn("Créer la playlist",()=>mutate({action:"CREATE",name}),task.busy||!name.trim())}
   {!lists?<Text style={muted}>Chargement…</Text>:lists.length===0?<Text style={muted}>Aucune playlist.</Text>:lists.map(l=><Pressable accessibilityRole="button" disabled={task.busy} key={l.id} onPress={()=>open(l.id)} style={{padding:12,borderRadius:10,backgroundColor:p.bg,borderColor:p.line,borderWidth:1}}><Text style={txt}>{l.name}</Text><Text style={muted}>{l.trackCount} morceau(x)</Text></Pressable>)}
  </>:<>
   {hist?<><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={{...txt,flex:1}}>Activer l’historique privé</Text><Switch accessibilityLabel="Activer l’historique privé" disabled={task.busy} value={hist.enabled} onValueChange={enabled=>updateHistory({action:"PREFERENCE",enabled})}/></View>
   {hist.enabled?hist.items.length===0?<Text style={muted}>Aucune écoute enregistrée par le serveur.</Text>:hist.items.map(i=><View key={i.id} style={{gap:4,paddingVertical:6}}><Text style={txt}>{i.title}</Text><Text style={muted}>{new Date(i.playedAt).toLocaleDateString("fr-FR")}</Text></View>):<Text style={muted}>Historique désactivé.</Text>}
   <Text style={muted}>Synchronisation du relevé serveur. Les écoutes mobiles automatiques ne sont pas encore comptabilisées.</Text>
   {btn("Effacer l’historique",()=>Alert.alert("Effacer l’historique ?","Les écoutes enregistrées seront supprimées.",[{text:"Annuler",style:"cancel"},{text:"Effacer",style:"destructive",onPress:()=>updateHistory({action:"CLEAR"})}]),task.busy||hist.items.length===0,true)}
   </>:<Text style={muted}>Chargement…</Text>}
  </>}
  {task.busy&&<ActivityIndicator color={p.accent}/>}
  {!!task.error&&<Text accessibilityLiveRegion="polite" style={{...txt,color:p.accent}}>{task.error}</Text>}
 </View>;
}
