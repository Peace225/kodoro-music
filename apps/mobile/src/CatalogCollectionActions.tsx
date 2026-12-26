import React,{useEffect,useState} from "react";
import {Pressable,Text,View} from "react-native";
import {favoriteStatus,playlist,setFavorite,type Session} from "./listener";
import {useCollectionTask,type Palette} from "./LibraryExtras";
import type {FavoriteKind} from "./favorites-contract";
import type {PlaylistSummary} from "./playlists-contract";
export default function CatalogCollectionActions({base,session,kind,id,p,onConnect,onUnauthorized}:{base:string|null;session:Session|null;kind:FavoriteKind;id:string;p:Palette;onConnect:()=>void;onUnauthorized:()=>void}){
 if(!session||!base)return <Pressable accessibilityRole="button" onPress={onConnect}><Text style={{color:p.accent,fontWeight:"700",fontSize:12}}>Connecte-toi pour gérer ta bibliothèque</Text></Pressable>;
 return <Actions key={session.userId+":"+session.expiresAt+":"+id} base={base} session={session} kind={kind} id={id} p={p} onUnauthorized={onUnauthorized}/>;
}
function Actions({base,session,kind,id,p,onUnauthorized}:{base:string;session:Session;kind:FavoriteKind;id:string;p:Palette;onUnauthorized:()=>void}){
 const task=useCollectionTask(session,onUnauthorized);
 const [favorite,setFav]=useState<boolean|null>(null),[lists,setLists]=useState<PlaylistSummary[]|null>(null),[notice,setNotice]=useState("");
 useEffect(()=>{return task.cancel;},[task.cancel]);
 const small=(label:string,onPress:()=>void)=><Pressable accessibilityRole="button" onPress={onPress} disabled={task.busy} style={{padding:9,borderRadius:10,backgroundColor:p.soft,opacity:task.busy?.5:1}}><Text style={{color:p.accent,fontSize:12,fontWeight:"800"}}>{label}</Text></Pressable>;
 function toggle(){setNotice("");void task.perform(async sig=>{
  // Fetch the actual state at each explicit action, no optimistic local toggle.
  const status=await favoriteStatus(base,session,kind,id,sig);
  if(sig.aborted)return;
  const result=await setFavorite(base,session,kind,id,!status.isFavorite,sig);
  if(!sig.aborted)setFav(result.isFavorite);
 });}
 function choose(){setNotice("");if(lists!==null){setLists(null);return;}
  void task.perform(async sig=>{const result=await playlist(base,session,{action:"LIST"},sig);if(!sig.aborted)setLists(result.items);});
 }
 function add(list:PlaylistSummary){void task.perform(async sig=>{
  await playlist(base,session,{action:"ADD",playlistId:list.id,recordingId:id},sig);
  if(!sig.aborted){setNotice("Morceau ajouté à "+list.name+".");setLists(null);}
 });}
 return <View style={{gap:6}}>
  <View style={{flexDirection:"row",gap:7,flexWrap:"wrap"}}>{small(favorite===null?"Gérer le favori":favorite?"♥ Retirer le favori":"♡ Ajouter aux favoris",toggle)}{kind==="RECORDING"&&small(lists===null?"＋ Playlist":"Fermer les playlists",choose)}</View>
  {lists!==null&&(lists.length===0?<Text style={{color:p.muted,fontSize:12}}>Crée une playlist dans Bibliothèque.</Text>:lists.map(l=><Pressable accessibilityRole="button" disabled={task.busy} key={l.id} onPress={()=>add(l)} style={{padding:8,borderColor:p.line,borderBottomWidth:1}}><Text style={{color:p.text}}>{l.name}</Text></Pressable>))}
  {!!notice&&<Text style={{color:p.accent,fontSize:12}}>{notice}</Text>}
  {!!task.error&&<Text accessibilityLiveRegion="polite" style={{color:p.accent,fontSize:12}}>{task.error}</Text>}
 </View>;
}
