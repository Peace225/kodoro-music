"use client";
import {useEffect,useRef,useState} from "react";
import {CheckCircle2,ShieldCheck,UsersRound} from "lucide-react";
import {parseStaffAccountsResponse,parseStaffAccountsAction,SUSPENSION_REASONS,REJECTION_REASONS,type StaffAccountsAction,type StaffAccountsPage} from "../services/staff-accounts-contract";
import styles from "./StaffDashboard.module.css";
const names:Record<string,string>={ACTIVE:"Actif",SUSPENDED:"Suspendu",DISABLED:"Désactivé",PENDING:"En attente",APPROVED:"Accès studio approuvé",REJECTED:"Demande refusée",SECURITY_CONCERN:"Risque de sécurité",POLICY_VIOLATION:"Manquement aux règles",OTHER_REVIEW:"Autre motif de contrôle",INCOMPLETE_APPLICATION:"Dossier incomplet",RIGHTS_REVIEW:"Droits à vérifier"};
const formatDate=(v:string)=>new Date(v).toLocaleDateString("fr-FR");
type PageKind="LIST_USERS"|"LIST_ARTISTS";
export function StaffAccountsPanel({kind}:{kind:PageKind}){
 const isArtist=kind==="LIST_ARTISTS";
 const [state,setState]=useState<StaffAccountsPage|null>(null),[query,setQuery]=useState(""),[applied,setApplied]=useState(""),[reasons,setReasons]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState("");
 const active=useRef<AbortController|null>(null);
 async function request(action:StaffAccountsAction,c:AbortController){
  const response=await fetch("/api/local-staff/accounts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:c.signal});
  if(!response.ok)throw Error(response.status===403?"Ton rôle ne permet pas cette opération.":response.status===409?"L’état a changé. Actualise la liste.":response.status===404?"Compte introuvable ou hors périmètre.":"Service administratif indisponible.");
  const result=parseStaffAccountsResponse(action,await response.json());if(!result)throw Error("Réponse non confirmée.");
  return result;
 }
 async function run(action:StaffAccountsAction,search=applied,offset=state?.offset??0){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError("");setSuccess("");
  try{
   const result=await request(action,c);if(c.signal.aborted)return;
   if("kind" in result){setState(result);setApplied(search);}
   else{
    setSuccess("Décision enregistrée et journalisée.");
    const page=await request({action:kind,query:search,offset},c);
    if(!c.signal.aborted&&"kind" in page)setState(page);
   }
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Impossible de confirmer l’opération.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:kind,query:"",offset:0},"",0);return()=>{active.current?.abort();active.current=null;};},[kind]);
 const decision=(action:unknown,message:string)=>{const parsed=parseStaffAccountsAction(action);if(parsed&&window.confirm(message))void run(parsed);};
 const find=(offset=0,search=applied)=>void run({action:kind,query:search,offset},search,offset);
 return <section className={styles.panel} aria-label={isArtist?"Validation des demandes artistes":"Gestion des comptes auditeurs"}>
  <div className={styles.sectionTitle}><div><h2>{isArtist?"Demandes d’accès artiste":"Comptes auditeurs"}</h2><p>{isArtist?"Approuve l’accès au studio privé après examen de la demande.":"Annuaire des comptes auditeurs inscrits par téléphone."}</p></div><span className={styles.mutedBadge}>Équipe autorisée</span></div>
  {error&&<p role="alert" className={styles.error}>{error}</p>}{success&&<p className={styles.goodBadge} role="status"><CheckCircle2 size={15}/>{success}</p>}
  <form className={styles.accountSearch} onSubmit={e=>{e.preventDefault();find(0,query.trim());}}>
   <label>{isArtist?"Nom d’artiste":"Identifiant ou nom affiché"}<input value={query} onChange={e=>setQuery(e.target.value)} maxLength={80} placeholder="Rechercher…" /></label>
   <button type="submit" className={styles.primaryButton} disabled={busy}>Rechercher</button>
   <button type="button" className={styles.iconButton} disabled={busy} onClick={()=>{setQuery("");find(0,"");}}>Réinitialiser</button>
  </form>
  {busy&&<p role="status" className={styles.feedback}>Vérification…</p>}
  {!busy&&state?.items.length===0&&<div className={styles.empty}><span className={styles.emptyIcon}><UsersRound size={24}/></span><strong>{isArtist?"Aucune demande trouvée.":"Aucun compte trouvé."}</strong></div>}
  <div className={styles.staffTable}>
  {state?.kind==="LIST_ARTISTS"&&state.items.map(item=><article className={styles.accountRow} key={item.requestId}>
   <div><strong>{item.stageName}</strong><p>{item.countryCode} · Reçue le {formatDate(item.submittedAt)}</p><p>Compte : {names[item.accountStatus]}</p></div>
   <span className={item.status==="APPROVED"?styles.goodBadge:styles.mutedBadge}>{names[item.status]}</span>
   {item.status==="PENDING"&&item.accountStatus==="ACTIVE"&&<div className={styles.staffActions}>
    <button className={styles.primaryButton} type="button" disabled={busy} onClick={()=>decision({action:"APPROVE_ARTIST",requestId:item.requestId,reason:"APPLICATION_ACCEPTED"},"Approuver uniquement l’accès privé de "+item.stageName+" au studio ?")}>Approuver le studio</button>
    <select aria-label={"Motif de refus "+item.stageName} value={reasons[item.requestId]??"INCOMPLETE_APPLICATION"} disabled={busy} onChange={e=>setReasons({...reasons,[item.requestId]:e.target.value})}>{REJECTION_REASONS.map(r=><option key={r} value={r}>{names[r]}</option>)}</select>
    <button className={styles.logout} type="button" disabled={busy} onClick={()=>decision({action:"REJECT_ARTIST",requestId:item.requestId,reason:reasons[item.requestId]??"INCOMPLETE_APPLICATION"},"Refuser cette demande d’accès ?")}>Refuser</button>
   </div>}
   {item.reviewedAt&&<p>Décision du {formatDate(item.reviewedAt)}</p>}
  </article>)}
  {state?.kind==="LIST_USERS"&&state.items.map(item=><article className={styles.accountRow} key={item.userId}>
   <div><strong>{item.displayName||item.username}</strong>{item.displayName&&<p>{item.username}</p>}<p>{item.countryCode??"Pays non renseigné"} · Inscrit le {formatDate(item.createdAt)}</p></div>
   <span className={item.status==="ACTIVE"?styles.goodBadge:styles.mutedBadge}>{names[item.status]}</span>
   {item.status==="ACTIVE"&&<div className={styles.staffActions}>
    <select aria-label={"Motif de suspension "+item.username} value={reasons[item.userId]??"SECURITY_CONCERN"} disabled={busy} onChange={e=>setReasons({...reasons,[item.userId]:e.target.value})}>{SUSPENSION_REASONS.map(r=><option key={r} value={r}>{names[r]}</option>)}</select>
    <button className={styles.logout} type="button" disabled={busy} onClick={()=>decision({action:"SUSPEND_USER",userId:item.userId,reason:reasons[item.userId]??"SECURITY_CONCERN"},"Suspendre ce compte et révoquer ses sessions ? Aucune donnée n’est supprimée.")}>Suspendre</button>
   </div>}
   {item.status==="SUSPENDED"&&item.suspensionReason&&<div className={styles.staffActions}><span>{names[item.suspensionReason]}</span><button className={styles.primaryButton} type="button" disabled={busy} onClick={()=>decision({action:"REACTIVATE_USER",userId:item.userId,reason:"RESOLVED"},"Réactiver ce compte ? Une nouvelle connexion sera nécessaire.")}>Réactiver</button></div>}
   {item.status==="SUSPENDED"&&!item.suspensionReason&&<p>Suspension hors de ce service. Réactivation non autorisée ici.</p>}
  </article>)}
  </div>
  {state&&<div className={styles.accountPager}><button type="button" className={styles.iconButton} disabled={busy||state.offset===0} onClick={()=>find(Math.max(0,state.offset-50))}>Précédent</button><span>Page {Math.floor(state.offset/50)+1}</span><button type="button" className={styles.iconButton} disabled={busy||!state.hasMore||state.offset>=10000} onClick={()=>find(state.offset+50)}>Suivant</button></div>}
  <div className={styles.note}><ShieldCheck size={19}/><div><strong>{isArtist?"Accès studio uniquement":"Suspension réversible"}</strong><p>{isArtist?"L’approbation ne crée aucun rôle public et ne publie aucune musique.":"Aucune information bancaire, aucun numéro de téléphone ni identifiant d’accès n’est affiché. Les comptes privilégiés sont exclus."}</p></div></div>
 </section>;
}
