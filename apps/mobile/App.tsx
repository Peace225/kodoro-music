import React,{useEffect,useMemo,useRef,useState,type ComponentProps} from "react";
import {ActivityIndicator,AppState,Platform,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View,useColorScheme} from "react-native";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import {StatusBar} from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import {useAudioPlayer,useAudioPlayerStatus,setAudioModeAsync} from "expo-audio";
import ListenerLibrary from "./src/ListenerLibrary";
import CatalogCollectionActions from "./src/CatalogCollectionActions";
import {mobileApi,type Session} from "./src/listener";
import {loadCatalog,localBase,previewAvailable,type Filter,type Market,type ReleaseDetail,type Track} from "./src/catalog";

type Palette={bg:string;card:string;line:string;text:string;muted:string;accent:string;soft:string;inverse:string};
const dark:Palette={bg:"#111014",card:"#201d24",line:"#37313b",text:"#fff7ee",muted:"#c5b9b4",accent:"#ff8b4d",soft:"#402720",inverse:"#1c120c"};
const light:Palette={bg:"#f8f3ec",card:"#fffdf8",line:"#e7d8cb",text:"#29211d",muted:"#75675d",accent:"#b5481f",soft:"#fce4d4",inverse:"#fffdf8"};
const markets:{value:Market;label:string}[]=[{value:"",label:"Toutes les scènes"},{value:"CF",label:"🇨🇫 Centrafrique"},{value:"CI",label:"🇨🇮 Côte d’Ivoire"}];
const filters:{value:Filter;label:string}[]=[{value:"",label:"Tout"},{value:"SINGLE",label:"Singles"},{value:"EP",label:"EP"},{value:"ALBUM",label:"Albums"}];
const tabNames=[{id:"home",label:"Accueil",icon:"home-outline"},{id:"search",label:"Explorer",icon:"search-outline"},{id:"library",label:"Bibliothèque",icon:"library-outline"}] as const;
type Tab=typeof tabNames[number]["id"];
type IconName=ComponentProps<typeof Ionicons>["name"];
const labels={SINGLE:"Single",EP:"EP",ALBUM:"Album"};
function credits(d:ReleaseDetail){return d.artists.map(a=>a.name).join(" · ")||"Artiste non renseigné";}
function publisher(d:ReleaseDetail){const m=d.release.slug.startsWith("local-")?d.release.description?.match(/^Publié par (.+) · Catalogue de test local$/):null;return m?.[1]||null;}
function Icon({name,color,size=22}:{name:IconName;color:string;size?:number}){return <Ionicons name={name} size={size} color={color}/>;}
function Art({big=false,p}:{big?:boolean;p:Palette}){
 return <View accessibilityLabel="Illustration musicale" style={{width:big?100:56,height:big?100:56,borderRadius:big?20:12,backgroundColor:p.soft,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:p.line}}>
  <Icon name="disc-outline" color={p.accent} size={big?74:40}/>
 </View>;
}
function Screen(){
 const deviceTheme=useColorScheme(),[choice,setChoice]=useState<"light"|"dark"|null>(null),isDark=(choice??deviceTheme??"dark")==="dark";
 const p=isDark?dark:light,s=useMemo(()=>styles(p),[p]);
 const [mobileSession,setMobileSession]=useState<Session|null>(null),[authReset,setAuthReset]=useState(0);
 const mobileAuthBase=mobileApi(__DEV__,Platform.OS==="android"||Platform.OS==="ios");
 function expireSession(){setMobileSession(null);setAuthReset(n=>n+1);}
 const [tab,setTab]=useState<Tab>("home"),[market,setMarket]=useState<Market>(""),[filter,setFilter]=useState<Filter>(""),[query,setQuery]=useState(""),[debounced,setDebounced]=useState(""),[revision,setRevision]=useState(0);
 const [state,setState]=useState<{key:string;items:ReleaseDetail[];error:boolean}|null>(null),[selected,setSelected]=useState<ReleaseDetail|null>(null),[artist,setArtist]=useState<string|null>(null);
 const base=localBase(__DEV__),key=market+":"+filter+":"+(tab==="search"?debounced:"")+":"+revision;
 const player=useAudioPlayer(null),status=useAudioPlayerStatus(player);
 const [playing,setPlaying]=useState<{track:Track;artist:string}|null>(null),[previewBusy,setPreviewBusy]=useState(false),[previewError,setPreviewError]=useState("");
 const previewRequest=useRef<AbortController|null>(null);
 useEffect(()=>{const t=setTimeout(()=>setDebounced(query.trim()),350);return()=>clearTimeout(t);},[query]);
 useEffect(()=>{void setAudioModeAsync({playsInSilentMode:true,shouldPlayInBackground:false,allowsRecording:false}).catch(()=>undefined);},[]);
 function stop(){
  previewRequest.current?.abort();previewRequest.current=null;
  try{player.pause();player.replace(null);}catch{/* player can be unloaded */}
  setPlaying(null);setPreviewBusy(false);
 }
 useEffect(()=>{
  const sub=AppState.addEventListener("change",value=>{if(value!=="active"){previewRequest.current?.abort();previewRequest.current=null;try{player.pause();player.replace(null);}catch{}setPlaying(null);setPreviewBusy(false);}else{setSelected(null);setRevision(n=>n+1);}});
  return()=>{sub.remove();previewRequest.current?.abort();};
 },[player]);
 useEffect(()=>{
  if(!playing)return;
  if(status.error||status.isLive||status.duration>30.5){try{player.pause();player.replace(null);}catch{}setPlaying(null);setPreviewError("Lecture indisponible.");}
  else if(status.currentTime>=30){try{player.pause();}catch{}}
 },[playing,status.currentTime,status.error,status.isLive,status.duration,player]);
 useEffect(()=>{
  if(tab==="library"||!base)return;
  const c=new AbortController(),timeout=setTimeout(()=>c.abort(),18000);
  void loadCatalog(base,market,filter,tab==="search"?debounced:"",c.signal).then(items=>{
   if(!c.signal.aborted)setState({key,items,error:false});
  }).catch(()=>{if(!c.signal.aborted)setState({key,items:[],error:true});}).finally(()=>clearTimeout(timeout));
  const timeoutState=setTimeout(()=>setState(prev=>prev?.key===key?prev:{key,items:[],error:true}),18500);
  return()=>{clearTimeout(timeout);clearTimeout(timeoutState);c.abort();};
 },[base,market,filter,tab,debounced,key]);
 const current=base&&state?.key===key?state:null,rows=current?.items??[];
 const visible=artist?rows.filter(d=>d.artists.some(a=>a.id===artist)):rows;
 const artistRows=[...new Map(rows.flatMap(r=>r.artists).map(a=>[a.id,a])).values()];
 async function startPreview(d:ReleaseDetail,track:Track){
  if(!base||!d.tracks.some(t=>t.id===track.id))return;
  stop();setPreviewError("");setPreviewBusy(true);
  const c=new AbortController();previewRequest.current=c;const timeout=setTimeout(()=>c.abort(),10000);
  const url=await previewAvailable(base,track.id,c.signal);clearTimeout(timeout);
  if(previewRequest.current!==c)return;
  previewRequest.current=null;setPreviewBusy(false);
  if(!url){setPreviewError("Extrait indisponible ou non autorisé.");return;}
  try{player.replace(url);setPlaying({track,artist:credits(d)});player.play();}catch{setPreviewError("Lecture indisponible.");setPlaying(null);}
 }
 function changeTab(id:Tab){stop();setPreviewError("");setSelected(null);setArtist(null);setTab(id);}
 function refresh(){stop();setSelected(null);setRevision(n=>n+1);}
 function open(d:ReleaseDetail){stop();setPreviewError("");setSelected(d);}
 function btn(label:string,icon:IconName,action:()=>void,disabled=false){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={action} style={({pressed})=>[s.cta,disabled&&s.disabled,pressed&&s.pressed]}>
   <Icon name={icon} color={p.inverse} size={18}/><Text style={s.ctaText}>{label}</Text>
  </Pressable>;
 }
 function card(d:ReleaseDetail){
  return <Pressable key={d.release.id} accessibilityRole="button" accessibilityLabel={"Découvrir "+d.release.title} onPress={()=>open(d)} style={({pressed})=>[s.row,pressed&&s.pressed]}>
   <Art p={p}/><View style={s.grow}><Text numberOfLines={2} style={s.bold}>{d.release.title}</Text><Text numberOfLines={1} style={s.muted}>{credits(d)}</Text><Text style={s.tiny}>{labels[d.release.type]} · {d.release.track_count} piste(s)</Text></View>
   <Icon name="chevron-forward" color={p.muted} size={19}/>
  </Pressable>;
 }
 return <SafeAreaView style={s.safe} edges={["top","bottom"]}>
  <StatusBar style={isDark?"light":"dark"}/>
  <View style={s.header}><View style={s.brandmark}><Icon name="musical-notes" color={p.inverse} size={24}/></View><View style={s.grow}><Text style={s.brand}>KÖDÖRÖ</Text><Text style={s.brandSub}>M U S I C</Text></View><Pressable accessibilityRole="button" accessibilityLabel={isDark?"Activer le mode clair":"Activer le mode sombre"} onPress={()=>setChoice(isDark?"light":"dark")} style={s.square}><Icon name={isDark?"sunny-outline":"moon-outline"} color={p.accent}/></Pressable></View>
  <ScrollView style={s.grow} contentContainerStyle={s.scroll} refreshControl={tab!=="library"?<RefreshControl refreshing={!!base&&!current} onRefresh={refresh} tintColor={p.accent}/>:undefined}>
   <ListenerLibrary active={!!base&&tab==="library"} p={p} onDiscover={()=>changeTab("home")} onSession={setMobileSession} authReset={authReset}/>
   {!base?<View style={s.panel}><Icon name="shield-checkmark-outline" color={p.accent} size={36}/><Text style={s.h2}>Version de développement</Text><Text style={s.muted}>Le service mobile de production n’est pas encore activé.</Text></View>:
   tab==="library"?null:
   selected?<View style={s.stack}>
    <Pressable accessibilityRole="button" onPress={()=>{stop();setSelected(null);}} style={s.inline}><Icon name="arrow-back" color={p.accent} size={19}/><Text style={s.accent}>Retour au catalogue</Text></Pressable>
    <View style={s.panel}><Art big p={p}/><Text style={s.kicker}>{labels[selected.release.type].toUpperCase()}</Text><Text style={s.h1}>{selected.release.title}</Text><Text style={s.muted}>{credits(selected)}</Text>{publisher(selected)&&<Text style={s.accent}>Publié par {publisher(selected)}</Text>}<CatalogCollectionActions base={mobileAuthBase} session={mobileSession} kind="RELEASE" id={selected.release.id} p={p} onConnect={()=>changeTab("library")} onUnauthorized={expireSession}/></View>
    <Text style={s.h2}>Titres de la sortie</Text>
    {selected.tracks.length===0?<Text style={s.muted}>Aucune piste publique disponible.</Text>:selected.tracks.map(t=><View key={t.id} style={s.row}><Icon name="musical-note-outline" color={p.accent}/><View style={s.grow}><Text style={s.bold}>{t.title}</Text><Text style={s.tiny}>Extrait public · 30 s max.</Text><CatalogCollectionActions base={mobileAuthBase} session={mobileSession} kind="RECORDING" id={t.id} p={p} onConnect={()=>changeTab("library")} onUnauthorized={expireSession}/></View><Pressable accessibilityRole="button" accessibilityLabel={"Écouter l’extrait gratuit de "+t.title} disabled={previewBusy} style={s.square} onPress={()=>void startPreview(selected,t)}><Icon name="play-circle" color={p.accent} size={32}/></Pressable></View>)}
   </View>:
   <View style={s.stack}>
    <View><Text style={s.kicker}>CENTRAFRIQUE · CÔTE D’IVOIRE</Text><Text style={s.h1}>{tab==="home"?"Nos rythmes.\nNos talents.":"Explorer la musique"}</Text><Text style={s.muted}>{tab==="home"?"La musique africaine, au cœur de la découverte.":"Recherche les titres publiés du catalogue."}</Text></View>
    {tab==="search"&&<View style={s.search}><Icon name="search-outline" color={p.accent}/><TextInput accessibilityLabel="Rechercher un titre" autoCapitalize="none" placeholder="Titre, artiste…" placeholderTextColor={p.muted} maxLength={100} style={s.input} value={query} onChangeText={v=>{setQuery(v);setArtist(null);}}/></View>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>{markets.map(m=><Pressable accessibilityRole="button" accessibilityState={{selected:market===m.value}} key={m.value} onPress={()=>{stop();setMarket(m.value);setArtist(null);}} style={[s.chip,market===m.value&&s.chipActive]}><Text style={market===m.value?s.accent:s.muted}>{m.label}</Text></Pressable>)}</ScrollView>
    <View style={s.chips}>{filters.map(f=><Pressable accessibilityRole="button" accessibilityState={{selected:filter===f.value}} key={f.value} onPress={()=>{stop();setFilter(f.value);setArtist(null);}} style={[s.chip,filter===f.value&&s.chipActive]}><Text style={filter===f.value?s.accent:s.muted}>{f.label}</Text></Pressable>)}</View>
    {!current?<View style={s.panel}><ActivityIndicator color={p.accent}/><Text style={s.muted}>Chargement des sorties…</Text></View>:current.error?<View style={s.panel}><Icon name="cloud-offline-outline" color={p.accent} size={36}/><Text style={s.h2}>Catalogue indisponible</Text><Text style={s.muted}>Vérifie le serveur Web local et la connexion USB Android.</Text>{btn("Réessayer","refresh",refresh)}</View>:rows.length===0?<View style={s.panel}><Icon name="musical-notes-outline" color={p.accent} size={40}/><Text style={s.h2}>Aucun titre disponible</Text><Text style={s.muted}>Les sorties apparaissent après validation et publication.</Text></View>:<>
     {tab==="home"&&!artist&&<View style={s.hero}><View style={s.inline}><Art big p={p}/><View style={s.grow}><Text style={s.kicker}>NOUVELLE SORTIE</Text><Text style={s.h2}>{rows[0].release.title}</Text><Text style={s.muted}>{credits(rows[0])}</Text></View></View>{publisher(rows[0])&&<Text style={s.accent}>Publié par {publisher(rows[0])}</Text>}{btn("Découvrir la sortie","arrow-forward",()=>open(rows[0]))}</View>}
     {tab==="home"&&artistRows.length>0&&<><View style={s.inline}><Text style={[s.h2,s.grow]}>Artistes à découvrir</Text>{artist&&<Pressable onPress={()=>setArtist(null)}><Text style={s.accent}>Tout voir</Text></Pressable>}</View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>{artistRows.map(a=><Pressable key={a.id} accessibilityRole="button" accessibilityState={{selected:a.id===artist}} onPress={()=>{stop();setArtist(artist===a.id?null:a.id);}} style={s.artist}><View style={[s.avatar,a.id===artist&&s.chipActive]}><Text style={s.initials}>{a.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]?.toUpperCase()).join("")}</Text></View><Text numberOfLines={2} style={s.artistName}>{a.name}</Text></Pressable>)}</ScrollView></>}
     <Text style={s.h2}>{artist?"Sorties de l’artiste":tab==="search"?"Résultats":"Nouveaux sons"}</Text>
     {visible.map(card)}
    </>}
   </View>}
   {previewBusy&&<Text accessibilityLiveRegion="polite" style={s.muted}>Vérification de l’extrait…</Text>}
   {!!previewError&&<Text accessibilityLiveRegion="polite" style={s.accent}>{previewError}</Text>}
  </ScrollView>
  {playing&&<View style={s.player}><View style={s.grow}><Text numberOfLines={1} style={s.bold}>{playing.track.title}</Text><Text numberOfLines={1} style={s.tiny}>Extrait · {Math.min(30,Math.floor(status.currentTime||0))} s / 30 s max.</Text></View><Pressable accessibilityRole="button" accessibilityLabel={status.playing?"Pause":"Reprendre"} onPress={()=>{if(status.playing){player.pause();}else if(status.currentTime>=30||status.didJustFinish){void player.seekTo(0).then(()=>player.play()).catch(()=>setPreviewError("Lecture indisponible."));}else player.play();}} style={s.square}><Icon name={status.playing?"pause-circle":"play-circle"} size={30} color={p.accent}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Fermer l’extrait" onPress={stop} style={s.square}><Icon name="close" color={p.muted}/></Pressable></View>}
  <View style={s.tabs}>{tabNames.map(t=><Pressable accessibilityRole="tab" accessibilityState={{selected:t.id===tab}} key={t.id} onPress={()=>changeTab(t.id)} style={s.tab}><Icon name={t.icon} color={t.id===tab?p.accent:p.muted}/><Text style={t.id===tab?s.tabActive:s.tabLabel}>{t.label}</Text></Pressable>)}</View>
 </SafeAreaView>;
}
export default function App(){return <SafeAreaProvider><Screen/></SafeAreaProvider>;}
function styles(p:Palette){return StyleSheet.create({
 safe:{flex:1,backgroundColor:p.bg},header:{flexDirection:"row",alignItems:"center",paddingHorizontal:18,paddingVertical:12,borderBottomWidth:1,borderColor:p.line,gap:10},
 brandmark:{width:44,height:44,borderRadius:13,backgroundColor:p.accent,alignItems:"center",justifyContent:"center"},
 brand:{fontSize:21,fontWeight:"900",color:p.text,letterSpacing:.3},brandSub:{fontSize:9,fontWeight:"800",color:p.accent},grow:{flex:1,minWidth:0},
 square:{minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center",borderRadius:13,backgroundColor:p.card,borderWidth:1,borderColor:p.line},
 scroll:{padding:18,paddingBottom:24,gap:14},stack:{gap:16},kicker:{fontSize:10,fontWeight:"900",letterSpacing:1.7,color:p.accent,marginBottom:4},
 h1:{fontSize:31,lineHeight:35,fontWeight:"900",letterSpacing:-.7,color:p.text},h2:{fontSize:20,fontWeight:"800",color:p.text},bold:{fontSize:15,fontWeight:"700",color:p.text},
 muted:{fontSize:13,lineHeight:19,color:p.muted},tiny:{fontSize:11,lineHeight:16,color:p.muted},accent:{fontSize:13,fontWeight:"700",color:p.accent},
 chips:{flexDirection:"row",alignItems:"center",gap:8},chip:{paddingHorizontal:13,minHeight:39,justifyContent:"center",borderRadius:22,borderWidth:1,borderColor:p.line,backgroundColor:p.card},chipActive:{borderColor:p.accent,backgroundColor:p.soft},
 panel:{backgroundColor:p.card,borderRadius:19,borderWidth:1,borderColor:p.line,padding:19,gap:12},hero:{backgroundColor:p.soft,borderRadius:22,borderWidth:1,borderColor:p.line,padding:16,gap:12},
 cta:{minHeight:46,padding:11,borderRadius:12,backgroundColor:p.accent,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8},ctaText:{fontSize:14,fontWeight:"800",color:p.inverse},disabled:{opacity:.45},pressed:{opacity:.78},
 inline:{flexDirection:"row",alignItems:"center",gap:10},row:{flexDirection:"row",alignItems:"center",backgroundColor:p.card,padding:11,borderColor:p.line,borderWidth:1,borderRadius:14,gap:12},
 artist:{width:88,alignItems:"center",gap:6},avatar:{width:70,height:70,borderRadius:36,backgroundColor:p.card,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:p.line},initials:{fontSize:24,color:p.accent,fontWeight:"800"},artistName:{color:p.text,fontSize:12,fontWeight:"700",textAlign:"center"},
 search:{flexDirection:"row",alignItems:"center",gap:9,padding:12,borderRadius:14,backgroundColor:p.card,borderWidth:1,borderColor:p.line},input:{flex:1,fontSize:15,color:p.text,padding:3},
 player:{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:16,paddingVertical:8,borderTopWidth:1,borderColor:p.line,backgroundColor:p.card},
 tabs:{flexDirection:"row",justifyContent:"space-around",borderTopWidth:1,borderColor:p.line,backgroundColor:p.card,paddingVertical:6},tab:{flex:1,alignItems:"center",justifyContent:"center",gap:5,minHeight:52},tabLabel:{fontSize:11,color:p.muted},tabActive:{fontSize:11,fontWeight:"700",color:p.accent}
});}
