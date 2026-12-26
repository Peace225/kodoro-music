import React,{useCallback,useEffect,useRef,useState} from "react";
import {ActivityIndicator,AppState,Platform,Pressable,Text,TextInput,View} from "react-native";
import {useAudioPlayer,useAudioPlayerStatus} from "expo-audio";
import {completeOtp,ListenerError,logout,mobileApi,PRIVACY,privateSource,purchases,readSession,requestOtp,TERMS,TEST_PHONE,tracks,type Session} from "./listener";
import LibraryExtras from "./LibraryExtras";
import ListenerProfile from "./ListenerProfile";
import type {DeletionResult} from "./settings-contract";
import type {Purchase} from "./purchases-contract";
import type {PurchasedTrack} from "./purchased-tracks-contract";
type Palette={bg:string;card:string;line:string;text:string;muted:string;accent:string;soft:string;inverse:string};
type Challenge={id:string;end:number;resend:number};
const fmt=(n:number)=>Math.max(0,Math.floor(n/60))+":"+String(Math.max(0,Math.floor(n%60))).padStart(2,"0");
function explain(e:unknown){return e instanceof ListenerError?({400:"Requête ou code invalide. Demande un nouveau code si nécessaire.",401:"Ta session a expiré. Reconnecte-toi.",403:"Accès refusé.",404:"Ce service local est indisponible.",409:"Connexion non terminée.",429:"Trop de tentatives. Patiente.",502:"Réponse du service non valide.",503:"Le simulateur local est indisponible."} as Record<number,string>)[e.status]??"Service indisponible.": "Connexion locale indisponible. Vérifie l’API et le port 4000.";}
export default function ListenerLibrary({active,p,onDiscover,onSession,authReset}:{active:boolean;p:Palette;onDiscover:()=>void;onSession:(session:Session|null)=>void;authReset:number}){
 const base=mobileApi(__DEV__,Platform.OS==="android"||Platform.OS==="ios");
 const [area,setArea]=useState<"purchases"|"favorites"|"playlists"|"history"|"profile">("purchases");
 const [deleted,setDeleted]=useState<DeletionResult|null>(null);
 const [session,setSession]=useState<Session|null>(null),sr=useRef<Session|null>(null);
 const [accepted,setAccepted]=useState(false),[challenge,setChallenge]=useState<Challenge|null>(null),[code,setCode]=useState(""),[clock,setClock]=useState(Date.now());
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[items,setItems]=useState<Purchase[]|null>(null),[next,setNext]=useState<string|null>(null);
 const [selected,setSelected]=useState<Purchase|null>(null),[trackList,setTracks]=useState<PurchasedTrack[]>([]),[playing,setPlaying]=useState<PurchasedTrack|null>(null);
 const op=useRef<AbortController|null>(null),activeRef=useRef(active);activeRef.current=active;
 const player=useAudioPlayer(null,{downloadFirst:false}),status=useAudioPlayerStatus(player);
 const stop=useCallback(()=>{try{player.pause();player.replace(null);}catch{}setPlaying(null);},[player]);
 const clear=useCallback(()=>{sr.current=null;setSession(null);onSession(null);setArea("purchases");setItems(null);setNext(null);setSelected(null);setTracks([]);setCode("");setChallenge(null);setAccepted(false);stop();},[stop,onSession]);
 function assign(s:Session){sr.current=s;setSession(s);onSession(s);setDeleted(null);}
 function cancel(){op.current?.abort();op.current=null;setBusy(false);}
 useEffect(()=>{if(authReset>0){cancel();clear();}},[authReset,clear]);
 const run=useCallback(async (job:(signal:AbortSignal)=>Promise<void>)=>{
  if(op.current||!activeRef.current)return;
  const ctrl=new AbortController();op.current=ctrl;setBusy(true);setError("");
  const timer=setTimeout(()=>ctrl.abort(),15000);
  try{await job(ctrl.signal);}
  catch(e){if(op.current===ctrl){if(e instanceof ListenerError&&e.status===401)clear();setError(explain(e));}}
  finally{clearTimeout(timer);if(op.current===ctrl){op.current=null;setBusy(false);}}
 },[clear]);
 const live=(sig:AbortSignal)=>!sig.aborted&&activeRef.current;
 const refresh=useCallback(()=>{const s=sr.current;if(!s)return;stop();setSelected(null);setTracks([]);setItems(null);setNext(null);
  void run(async sig=>{const valid=await readSession(base,s,sig);if(sig.aborted||!activeRef.current)return;assign(valid);const result=await purchases(base,valid,null,sig);if(!sig.aborted&&activeRef.current){setItems(result.items);setNext(result.nextCursor);}});
 },[base,run,stop,onSession]);
 useEffect(()=>{if(active){refresh();}else{cancel();stop();setSelected(null);setTracks([]);setCode("");setChallenge(null);setAccepted(false);}return()=>{op.current?.abort();op.current=null;};},[active,refresh,stop]);
 useEffect(()=>{const sub=AppState.addEventListener("change",state=>{if(state!=="active"){cancel();stop();setCode("");setChallenge(null);setItems(null);setSelected(null);setTracks([]);}else if(activeRef.current)refresh();});return()=>sub.remove();},[refresh,stop]);
 useEffect(()=>{if(!active)return;const t=setInterval(()=>{setClock(Date.now());if(sr.current&&Date.parse(sr.current.expiresAt)<=Date.now()){cancel();clear();}},1000);return()=>clearInterval(t);},[active,clear]);
 useEffect(()=>{if(playing&&(status.error||status.isLive)){stop();setError("Lecture privée indisponible.");}},[playing,status.error,status.isLive,stop]);
 if(!active)return null;
 const text={color:p.text,fontSize:15},muted={color:p.muted,fontSize:13,lineHeight:19},heading={color:p.text,fontSize:26,fontWeight:"800" as const},panel={backgroundColor:p.card,borderWidth:1,borderColor:p.line,borderRadius:18,padding:16,gap:12},input={borderWidth:1,borderColor:p.line,color:p.text,backgroundColor:p.bg,borderRadius:12,padding:12,fontSize:16};
 const btn=(label:string,act:()=>void,disabled=false,secondary=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={act} style={{padding:13,borderRadius:12,minHeight:45,backgroundColor:secondary?p.soft:p.accent,opacity:disabled?.45:1,alignItems:"center"}}><Text style={{color:secondary?p.accent:p.inverse,fontWeight:"800"}}>{label}</Text></Pressable>;
 function issue(){if(!accepted)return;void run(async sig=>{const c=await requestOtp(base,accepted,sig);if(live(sig)){const now=Date.now();setClock(now);setCode("");setChallenge({id:c.challengeId,end:now+c.expiresInSeconds*1000,resend:now+c.resendAfterSeconds*1000});}});}
 function complete(){if(!challenge||Date.now()>=challenge.end||code.length!==6)return;void run(async sig=>{const s=await completeOtp(base,challenge.id,code,accepted,sig);if(!live(sig))return;assign(s);setCode("");setChallenge(null);const result=await purchases(base,s,null,sig);if(live(sig)){setItems(result.items);setNext(result.nextCursor);}});}
 function open(purchase:Purchase){if(!session)return;stop();setSelected(null);setTracks([]);void run(async sig=>{const result=await tracks(base,session,purchase,sig);if(live(sig)){setSelected(purchase);setTracks(result);}});}
 function play(t:PurchasedTrack){if(!session||!selected)return;stop();void run(async sig=>{const source=await privateSource(base,session,selected,t,trackList,sig);if(live(sig)&&sr.current?.token===session.token){player.replace(source);setPlaying(t);player.play();}});}
 function more(){if(!session||!next)return;void run(async sig=>{const result=await purchases(base,session,next,sig);if(live(sig)){setItems(prev=>[...new Map([...(prev??[]),...result.items].map(i=>[i.id,i])).values()]);setNext(result.nextCursor===next?null:result.nextCursor);}});}
 function signout(){if(!session)return;const previous=session;stop();void run(async sig=>{try{await logout(base,previous,sig);}finally{if(live(sig))clear();}});}
 return <View style={{gap:14}}>
  <Text style={heading}>Ma bibliothèque</Text>
  {deleted&&<View style={panel}><Text style={text}>Compte de test supprimé.</Text>{deleted.avatarCleanupPending&&<Text style={muted}>Nettoyage de la photo encore en attente.</Text>}{btn("Fermer",()=>setDeleted(null),false,true)}</View>}
  {!base?<View style={panel}><Text style={muted}>Authentification mobile de production non activée.</Text></View>:!session?<View style={panel}>
   <Text style={{...text,fontWeight:"800"}}>{challenge?"Saisir le code de connexion":"Connexion auditeur"}</Text><Text style={muted}>Environnement de test local uniquement. Aucun SMS réel ni paiement.</Text>
   <Text style={text}>{TEST_PHONE}</Text>
   {!challenge?<><Text style={text}>{TERMS.title}</Text><Text style={muted}>{TERMS.content}</Text><Text style={text}>{PRIVACY.title}</Text><Text style={muted}>{PRIVACY.content}</Text>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted}} disabled={busy} onPress={()=>setAccepted(a=>!a)}><Text style={{...text,color:p.accent}}>{accepted?"☑":"☐"} J’accepte les deux documents de test.</Text></Pressable>
    {btn("Recevoir le code",issue,busy||!accepted)}</>:<>
    <Text style={muted}>Le code est dans le terminal API local. Ne le partage pas.</Text>
    <TextInput accessibilityLabel="Code de connexion à six chiffres" keyboardType="number-pad" textContentType="oneTimeCode" value={code} editable={!busy} maxLength={6} onChangeText={v=>setCode(v.replace(/\D/g,""))} style={input}/>
    <Text style={muted}>{clock>=challenge.end?"Code expiré":"Expire dans "+fmt(Math.ceil((challenge.end-clock)/1000))}</Text>
    {btn("Se connecter",complete,busy||code.length!==6||clock>=challenge.end)}{btn("Renvoyer le code",issue,busy||clock<challenge.resend,true)}
   </>}
  </View>:<>
   <View style={panel}><Text style={text}>Compte : {session.username}</Text><Text style={muted}>Session locale, conservée uniquement en mémoire. Les achats sont ceux du compte sur le serveur.</Text>{btn("Se déconnecter",signout,busy,true)}</View>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{([["purchases","Achats"],["favorites","Favoris"],["playlists","Playlists"],["history","Historique"],["profile","Profil"]] as const).map(([a,label])=><Pressable key={a} accessibilityRole="tab" accessibilityState={{selected:area===a}} disabled={busy} onPress={()=>{stop();setSelected(null);setTracks([]);setArea(a);}} style={{padding:10,borderRadius:20,borderWidth:1,borderColor:area===a?p.accent:p.line,backgroundColor:area===a?p.soft:p.card}}><Text style={{color:area===a?p.accent:p.text,fontWeight:"700"}}>{label}</Text></Pressable>)}</View>
   {area==="profile"?<ListenerProfile key={session.userId} base={base} session={session} p={p} onUnauthorized={clear} onUpdated={next=>{if(sr.current&&sr.current.userId===next.userId&&sr.current.username!==next.username)assign({...sr.current,username:next.username});}} onDeleted={result=>{clear();setDeleted(result);}}/>:area!=="purchases"?<LibraryExtras key={session.userId+":"+area} area={area} base={base} session={session} p={p} onUnauthorized={clear}/>:selected?<View style={panel}><Text style={heading}>{selected.title}</Text>{btn("Retour à mes achats",()=>{stop();setSelected(null);setTracks([]);},busy,true)}{trackList.map(t=><View key={t.recordingId} style={{gap:8}}><Text style={text}>{t.trackNumber}. {t.title}</Text>{btn("Écouter",()=>play(t),busy)}</View>)}
   {playing&&<View style={panel}><Text style={text}>{playing.title}</Text><Text style={muted}>Écoute privée · {fmt(status.currentTime||0)}</Text>{btn(status.playing?"Pause":"Reprendre",()=>{if(status.playing)player.pause();else if(status.didJustFinish)void player.seekTo(0).then(()=>player.play()).catch(()=>stop());else player.play();})}{btn("Fermer le lecteur",stop,false,true)}</View>}
   </View>:<View style={panel}><Text style={{...text,fontWeight:"800"}}>Mes achats</Text>{btn("Actualiser",refresh,busy,true)}
    {items===null?<Text style={muted}>Chargement de la bibliothèque…</Text>:items.length===0?<Text style={muted}>Aucun achat disponible pour ce compte.</Text>:items.map(i=><View key={i.id} style={{gap:8,paddingVertical:8,borderBottomWidth:1,borderColor:p.line}}><Text style={text}>{i.title}</Text><Text style={muted}>{i.releaseType} · {i.simulation?"Achat de test ("+i.simulatedAmount+" FCFA simulés)":"Achat enregistré"}</Text>{i.simulation?btn("Voir les titres",()=>open(i),busy):<Text style={muted}>Lecture non activée dans ce prototype.</Text>}</View>)}
    {next&&btn("Charger plus",more,busy,true)}
   </View>}
  </>}
  {busy&&<ActivityIndicator color={p.accent}/>}
  {!!error&&<Text accessibilityLiveRegion="polite" style={{...text,color:p.accent}}>{error}</Text>}
  {btn("Découvrir les titres",onDiscover,busy,true)}
 </View>;
}
