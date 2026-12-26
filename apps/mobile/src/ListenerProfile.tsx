import React,{useEffect,useRef,useState,useCallback} from "react";
import {ActivityIndicator,Alert,AppState,Pressable,Text,TextInput,View} from "react-native";
import {confirmDeletion,language,profile,removeAvatar,requestDeletion,revokeOthers,saveProfile,type Session} from "./listener";
import {LISTENER_LANGUAGES,type DeletionResult,type ListenerLanguage} from "./settings-contract";
import type {ListenerProfile as Profile} from "./profile-contract";
import {useCollectionTask,type Palette} from "./LibraryExtras";
type Fields={username:string;displayName:string;countryCode:string;biography:string};
const blank={username:"",displayName:"",countryCode:"",biography:""};
type Props={base:string;session:Session;p:Palette;onUnauthorized:()=>void;onUpdated:(p:Profile)=>void;onDeleted:(r:DeletionResult)=>void};
export default function ListenerProfile({base,session,p,onUnauthorized,onUpdated,onDeleted}:Props){
 const task=useCollectionTask(session,onUnauthorized);
 const [data,setData]=useState<Profile|null>(null),[fields,setFields]=useState<Fields>(blank),[notice,setNotice]=useState("");
 const [challenge,setChallenge]=useState<{id:string;endsAt:number;resendAt:number}|null>(null),[clock,setClock]=useState(Date.now()),[otp,setOtp]=useState(""),[confirm,setConfirm]=useState("");
 const [showDelete,setShowDelete]=useState(false);
 const sessionRef=useRef(session);sessionRef.current=session;
 const alive=(sig:AbortSignal)=>!sig.aborted&&sessionRef.current.token===session.token;
 function apply(p:Profile){setData(p);setFields({username:p.username,displayName:p.displayName??"",countryCode:p.countryCode??"",biography:p.biography??""});onUpdated(p);}
 const refresh=useCallback(()=>{void task.perform(async sig=>{const next=await profile(base,session,sig);if(alive(sig))apply(next);});},[base,session.token,task.perform]);
 useEffect(()=>{refresh();return task.cancel;},[refresh,task.cancel]);
 useEffect(()=>{if(!challenge)return;const t=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(t);},[challenge]);
 useEffect(()=>{const sub=AppState.addEventListener("change",state=>{if(state!=="active"){setOtp("");setConfirm("");setChallenge(null);setShowDelete(false);}});return()=>sub.remove();},[]);
 const txt={color:p.text,fontSize:15},muted={color:p.muted,fontSize:13,lineHeight:19},panel={backgroundColor:p.card,borderWidth:1,borderColor:p.line,borderRadius:18,padding:16,gap:12},field={color:p.text,backgroundColor:p.bg,borderColor:p.line,borderWidth:1,borderRadius:10,padding:11,fontSize:15};
 const btn=(label:string,act:()=>void,disabled=task.busy,secondary=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={act} style={{minHeight:44,justifyContent:"center",alignItems:"center",padding:11,borderRadius:11,backgroundColor:secondary?p.soft:p.accent,opacity:disabled?.45:1}}><Text style={{fontWeight:"800",color:secondary?p.accent:p.inverse}}>{label}</Text></Pressable>;
 function change(k:keyof Fields,v:string){setFields(f=>({...f,[k]:v}));setNotice("");}
 function save(){setNotice("");void task.perform(async sig=>{const next=await saveProfile(base,session,{username:fields.username,displayName:fields.displayName||null,countryCode:fields.countryCode||null,biography:fields.biography||null},sig);if(alive(sig)){apply(next);setNotice("Profil enregistré.");}});}
 function setLang(v:ListenerLanguage){setNotice("");void task.perform(async sig=>{const result=await language(base,session,v,sig);if(alive(sig)){setData(d=>d?{...d,preferredLanguage:result.preferredLanguage}:null);setNotice("Préférence de langue enregistrée.");}});}
 function revoke(){setNotice("");Alert.alert("Déconnecter les autres appareils ?","Cette session mobile restera active. Tes autres sessions, y compris le Web, seront révoquées.",[{text:"Annuler",style:"cancel"},{text:"Déconnecter",style:"destructive",onPress:()=>void task.perform(async sig=>{const r=await revokeOthers(base,session,true,sig);if(alive(sig))setNotice(r.revoked===0?"Aucune autre session active.":r.revoked+" autre(s) session(s) déconnectée(s).");})}]);}
 function erasePhoto(){Alert.alert("Supprimer la photo ?","Elle sera supprimée du profil synchronisé.",[{text:"Annuler",style:"cancel"},{text:"Supprimer",style:"destructive",onPress:()=>void task.perform(async sig=>{const next=await removeAvatar(base,session,true,sig);if(alive(sig)){setData(next);setNotice("Photo supprimée.");}})}]);}
 function resetDeletion(){setShowDelete(false);setChallenge(null);setOtp("");setConfirm("");}
 function issue(){setNotice("");Alert.alert("Demander un code de suppression ?","Le code est réservé au compte fictif local. Aucun SMS réel n'est envoyé.",[{text:"Annuler",style:"cancel"},{text:"Demander le code",style:"destructive",onPress:()=>void task.perform(async sig=>{const result=await requestDeletion(base,session,true,sig);if(alive(sig)){const now=Date.now();setClock(now);setChallenge({id:result.challengeId,endsAt:now+result.expiresInSeconds*1000,resendAt:now+result.resendAfterSeconds*1000});setOtp("");setConfirm("");setNotice("Code disponible dans le terminal du simulateur API.");}})}]);}
 function eraseAccount(){if(!challenge||Date.now()>=challenge.endsAt||otp.length!==6||confirm!=="SUPPRIMER")return;
  Alert.alert("Suppression définitive du compte de test", "Cette action supprime le compte éligible et termine ses sessions. Elle est irréversible. Les comptes protégés sont refusés par le serveur.",[{text:"Annuler",style:"cancel"},{text:"Supprimer définitivement",style:"destructive",onPress:()=>void task.perform(async sig=>{const result=await confirmDeletion(base,session,challenge.id,otp,confirm,sig);if(alive(sig)){resetDeletion();onDeleted(result);}})}]);
 }
 const valid=/^[a-z0-9_.-]{3,50}$/.test(fields.username.trim().toLowerCase())&&(!fields.countryCode||/^[A-Za-z]{2}$/.test(fields.countryCode))&&fields.displayName.length<=120&&fields.biography.length<=500;
 return <View style={{gap:12}}>
  <View style={panel}><Text style={{...txt,fontWeight:"800",fontSize:22}}>Mon profil</Text>{btn("Actualiser",refresh,task.busy,true)}
   {!data?<Text style={muted}>Chargement du compte…</Text>:<>
    <View style={{width:66,height:66,borderRadius:33,backgroundColor:p.soft,alignItems:"center",justifyContent:"center"}}><Text style={{fontSize:25,fontWeight:"900",color:p.accent}}>{(data.displayName||data.username).slice(0,2).toUpperCase()}</Text></View>
    <Text style={muted}>Compte auditeur local · {data.isPublic?"Profil public":"Profil privé"}</Text>
    <Text style={txt}>Nom d’affichage</Text><TextInput accessibilityLabel="Nom d’affichage" maxLength={120} editable={!task.busy} value={fields.displayName} onChangeText={v=>change("displayName",v)} style={field}/>
    <Text style={txt}>Nom d’utilisateur</Text><TextInput accessibilityLabel="Nom d’utilisateur" autoCapitalize="none" maxLength={50} editable={!task.busy} value={fields.username} onChangeText={v=>change("username",v)} style={field}/>
    <Text style={txt}>Pays (code à deux lettres)</Text><View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>{(["CF","CI",""] as const).map(c=><Pressable key={c} accessibilityRole="button" disabled={task.busy} onPress={()=>change("countryCode",c)} style={{padding:9,borderRadius:10,backgroundColor:fields.countryCode===c?p.soft:p.bg,borderWidth:1,borderColor:p.line}}><Text style={txt}>{c==="CF"?"🇨🇫 Centrafrique":c==="CI"?"🇨🇮 Côte d’Ivoire":"Non renseigné"}</Text></Pressable>)}</View>
    <TextInput accessibilityLabel="Code pays" autoCapitalize="characters" maxLength={2} editable={!task.busy} value={fields.countryCode} onChangeText={v=>change("countryCode",v.toUpperCase())} style={field}/>
    <Text style={txt}>Biographie</Text><TextInput accessibilityLabel="Biographie" multiline maxLength={500} editable={!task.busy} value={fields.biography} onChangeText={v=>change("biography",v)} style={{...field,minHeight:82,textAlignVertical:"top"}}/>
    <Text style={muted}>Téléphone vérifié (test) : •••• {data.phoneE164.slice(-4)}. Non modifiable ici.</Text>
    {btn("Enregistrer le profil",save,task.busy||!valid)}
    <Text style={muted}>{data.hasAvatar?"Photo de profil existante.":"Aucune photo de profil."} L’ajout de photo est disponible sur le Web ; sélection native non activée à cette étape.</Text>
    {data.hasAvatar&&btn("Supprimer la photo",erasePhoto,task.busy,true)}
   </>}
  </View>
  {data&&<><View style={panel}><Text style={{...txt,fontWeight:"800",fontSize:19}}>Préférences</Text>
   <Text style={muted}>Langue préférée du compte. L’interface mobile reste en français pour ce prototype.</Text>
   {LISTENER_LANGUAGES.map(l=><Pressable accessibilityRole="radio" accessibilityState={{checked:data.preferredLanguage===l.value}} disabled={task.busy} key={l.value} onPress={()=>setLang(l.value)} style={{padding:11,borderRadius:10,backgroundColor:data.preferredLanguage===l.value?p.soft:p.bg,borderWidth:1,borderColor:p.line}}><Text style={txt}>{data.preferredLanguage===l.value?"● ":"○ "}{l.label}</Text></Pressable>)}
   <Text style={muted}>L'historique peut être activé, désactivé ou effacé depuis l'onglet Historique.</Text>
  </View><View style={panel}><Text style={{...txt,fontWeight:"800",fontSize:19}}>Sécurité du compte</Text>
   <Text style={muted}>La session est conservée uniquement en mémoire. La révocation des autres sessions ne retire pas tes achats.</Text>{btn("Déconnecter les autres appareils",revoke,task.busy,true)}
  </View><View style={panel}><Text style={{...txt,fontWeight:"800",fontSize:19}}>Suppression du compte de test</Text>
   {!showDelete?btn("Gérer la suppression",()=>setShowDelete(true),task.busy,true):<>
    <Text style={muted}>Action irréversible. Ne pas supprimer un compte contenant des données ou des achats que tu souhaites garder. Les comptes protégés sont refusés par le serveur.</Text>
    {!challenge?btn("Demander le code de suppression",issue,task.busy,true):<>
      <Text style={muted}>{clock>=challenge.endsAt?"Code expiré":"Code valable encore "+Math.ceil((challenge.endsAt-clock)/1000)+" s."}</Text>
      <TextInput accessibilityLabel="Code de suppression à six chiffres" keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6} editable={!task.busy} value={otp} onChangeText={v=>setOtp(v.replace(/\D/g,""))} style={field}/>
      <TextInput accessibilityLabel="Saisir SUPPRIMER pour confirmer" autoCapitalize="characters" placeholder="SUPPRIMER" placeholderTextColor={p.muted} maxLength={9} editable={!task.busy} value={confirm} onChangeText={setConfirm} style={field}/>
      {btn("Supprimer définitivement",eraseAccount,task.busy||otp.length!==6||confirm!=="SUPPRIMER"||clock>=challenge.endsAt)}
      {btn("Renvoyer le code",issue,task.busy||clock<challenge.resendAt,true)}
    </>}
    {btn("Annuler la suppression",resetDeletion,task.busy,true)}
   </>}
  </View></>}
  {task.busy&&<ActivityIndicator color={p.accent}/>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={{...txt,color:p.accent}}>{notice}</Text>}
  {!!task.error&&<Text accessibilityLiveRegion="polite" style={{...txt,color:p.accent}}>{task.error}</Text>}
 </View>;
}
