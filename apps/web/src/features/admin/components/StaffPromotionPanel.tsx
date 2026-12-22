"use client";
import {useEffect,useRef,useState} from "react";
import {Inbox,Sparkles,ShieldCheck} from "lucide-react";
import {parseStaffPromotionAction,parseStaffPromotionResponse,type StaffPromotionAction,type StaffPromotionPage} from "../services/staff-promotion-contract";
import styles from "./StaffDashboard.module.css";
const names={ASSISTED_PUBLICATION:"Publication assistée",BOOST_7D:"Boost 7 jours",CAMPAIGN_30D:"Campagne 30 jours"} as const;
const decisions={PENDING:"En attente",ACCEPTED:"Retenue",DECLINED:"Refusée"} as const;
const sponsor={NONE:"Non sélectionné",PREPARED:"Sponsoring préparé",WITHDRAWN:"Sponsoring retiré"} as const;
const money=(n:number)=>n.toLocaleString("fr-FR")+" FCFA";
export function StaffPromotionPanel({scope}:{scope:"MARKETING"|"EDITORIAL"}){
 const [mode,setMode]=useState<"LIST_REQUESTS"|"LIST_PROJECTS">("LIST_REQUESTS");
 const [page,setPage]=useState<StaffPromotionPage|null>(null),[query,setQuery]=useState(""),[applied,setApplied]=useState(""),[notes,setNotes]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const active=useRef<AbortController|null>(null);
 const list=(next=mode,search=applied,offset=page?.offset??0):StaffPromotionAction=>next==="LIST_REQUESTS"?{action:next,scope,query:search,offset}:{action:next,query:search,offset};
 async function request(a:StaffPromotionAction,c:AbortController){
  const res=await fetch("/api/local-staff/promotion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
  if(!res.ok)throw Error(res.status===409?"État modifié ou décision déjà enregistrée. Actualise la liste.":res.status===403?"Ton rôle ne permet pas cette action.":"Service promotion indisponible.");
  const response=parseStaffPromotionResponse(a,await res.json());if(!response)throw Error("Réponse non confirmée.");return response;
 }
 async function run(a:StaffPromotionAction){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");setNotice("");
  try{
   const result=await request(a,c);if(c.signal.aborted)return;
   if("kind" in result){setPage(result);if("query" in a)setApplied(a.query);}
   else{setNotice("Décision privée enregistrée et journalisée. Aucun débit ni activation.");const refreshed=await request(list(),c);if(!c.signal.aborted&&"kind" in refreshed)setPage(refreshed);}
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Opération non confirmée.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"LIST_REQUESTS",scope,query:"",offset:0});return()=>{active.current?.abort();active.current=null;};},[scope]);
 function switchMode(next:"LIST_REQUESTS"|"LIST_PROJECTS"){if(busy||next===mode)return;setMode(next);setPage(null);setQuery("");setApplied("");void run(list(next,"",0));}
 function decide(value:unknown,message:string){const a=parseStaffPromotionAction(value);if(a&&window.confirm(message))void run(a);}
 return <section className={styles.panel} aria-label={scope==="MARKETING"?"Gestion marketing":"Demandes de publication assistée"}>
  <div className={styles.sectionTitle}><div><h2>{scope==="MARKETING"?"Promotion et sponsoring":"Publications officielles"}</h2><p>Décisions administratives privées, tarifs des artistes préservés.</p></div><span className={styles.mutedBadge}>Aucun paiement</span></div>
  {scope==="MARKETING"&&<div className={styles.officialToolbar}><button type="button" className={mode==="LIST_REQUESTS"?styles.primaryButton:styles.logout} disabled={busy} onClick={()=>switchMode("LIST_REQUESTS")}>Demandes promotionnelles</button><button type="button" className={mode==="LIST_PROJECTS"?styles.primaryButton:styles.logout} disabled={busy} onClick={()=>switchMode("LIST_PROJECTS")}>Projets à sponsoriser</button></div>}
  {error&&<p role="alert" className={styles.error}>{error}</p>}{notice&&<p role="status" className={styles.goodBadge}>{notice}</p>}
  <form className={styles.accountSearch} onSubmit={e=>{e.preventDefault();void run(list(mode,query.trim(),0));}}>
   <label>Artiste ou sortie<input value={query} onChange={e=>setQuery(e.target.value)} maxLength={80} placeholder="Rechercher…"/></label>
   <button type="submit" className={styles.primaryButton} disabled={busy}>Rechercher</button>
   <button type="button" className={styles.iconButton} disabled={busy} onClick={()=>void run(list())}>Actualiser</button>
  </form>
  {busy&&<p className={styles.feedback} role="status">Chargement…</p>}
  {page?.items.length===0&&!busy&&<div className={styles.empty}><span className={styles.emptyIcon}><Inbox size={22}/></span><strong>Aucun résultat.</strong><p>Les projets des artistes approuvés apparaîtront ici.</p></div>}
  <div className={styles.staffTable}>
   {page?.kind==="LIST_REQUESTS"&&page.items.map(r=><article key={r.requestId} className={styles.accountRow}>
    <div><strong>{r.title}</strong><p>{r.artist} · {names[r.service]}</p><p>Tarif de la demande : {money(r.amount)}</p></div>
    <span className={r.decision==="ACCEPTED"?styles.goodBadge:styles.mutedBadge}>{decisions[r.decision]}</span>
    {r.note&&<p>Réponse : {r.note}</p>}
    {r.decision==="PENDING"&&<div className={styles.promotionDecision}>
     <label>Note de décision<input aria-label={"Note "+r.title} maxLength={500} value={notes[r.requestId]??""} onChange={e=>setNotes({...notes,[r.requestId]:e.target.value})} placeholder="Obligatoire en cas de refus"/></label>
     <button type="button" className={styles.primaryButton} disabled={busy} onClick={()=>decide({action:"DECIDE",requestId:r.requestId,decision:"ACCEPTED",note:notes[r.requestId]?.trim()||null},"Retenir cette demande, sans encaissement ni activation ?")}>Retenir la demande</button>
     <button type="button" className={styles.logout} disabled={busy||(notes[r.requestId]??"").trim().length<3} onClick={()=>decide({action:"DECIDE",requestId:r.requestId,decision:"DECLINED",note:notes[r.requestId]?.trim()},"Refuser cette demande et transmettre le motif dans l’espace artiste ?")}>Refuser</button>
    </div>}
   </article>)}
   {page?.kind==="LIST_PROJECTS"&&page.items.map(r=><article key={r.releaseId} className={styles.accountRow}>
    <div><strong>{r.title}</strong><p>{r.artist} · Sponsoring officiel : 0 FCFA</p></div>
    <span className={r.sponsor==="PREPARED"?styles.goodBadge:styles.mutedBadge}>{sponsor[r.sponsor]}</span>
    {r.sponsor!=="PREPARED"?<div className={styles.promotionDecision}><label>Référence d’accord interne<input aria-label={"Référence sponsoring "+r.title} maxLength={160} value={notes[r.releaseId]??""} onChange={e=>setNotes({...notes,[r.releaseId]:e.target.value})} placeholder="Référence de la sélection"/></label><button type="button" className={styles.primaryButton} disabled={busy||(notes[r.releaseId]??"").trim().length<3} onClick={()=>decide({action:"SPONSOR_PREPARE",releaseId:r.releaseId,reference:notes[r.releaseId]?.trim()},"Préparer le sponsoring officiel gratuit de cette sortie ?")}>Sélectionner pour sponsoring</button></div>:
     <button type="button" className={styles.logout} disabled={busy} onClick={()=>decide({action:"SPONSOR_WITHDRAW",releaseId:r.releaseId},"Retirer cette sélection de sponsoring non activée ?")}>Retirer la sélection</button>}
   </article>)}
  </div>
  {page&&<div className={styles.accountPager}><button type="button" className={styles.iconButton} disabled={busy||page.offset===0} onClick={()=>void run(list(mode,applied,Math.max(0,page.offset-50)))}>Précédent</button><span>Page {Math.floor(page.offset/50)+1}</span><button type="button" className={styles.iconButton} disabled={busy||!page.hasMore||page.offset>=10000} onClick={()=>void run(list(mode,applied,page.offset+50))}>Suivant</button></div>}
  <div className={styles.note}><ShieldCheck size={19}/><div><strong>{scope==="MARKETING"?"Sponsoring officiel gratuit":"Publication assistée, droits protégés"}</strong><p>Une décision prépare le service. Aucun paiement, aucune campagne et aucune publication publique ne sont activés.</p></div></div>
 </section>;
}
