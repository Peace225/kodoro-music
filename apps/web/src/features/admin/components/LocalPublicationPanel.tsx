"use client";
import {useEffect,useRef,useState} from "react";
import {ShieldCheck,Disc3} from "lucide-react";
import Link from "next/link";
import {parseLocalPublicationResponse,type LocalPublicationAction,type LocalPublicationPage,type LocalPublicationItem} from "../services/local-publication-contract";
import {LocalPreviewControls} from "./LocalPreviewControls";
import {LocalOfferControls} from "./LocalOfferControls";
import styles from "./StaffDashboard.module.css";
const labels={READY:"Prêt pour le test",ACTIVE:"Visible en local",STALE:"Masqué : source modifiée"} as const;
export function LocalPublicationPanel(){
 const [data,setData]=useState<LocalPublicationPage|null>(null),[query,setQuery]=useState(""),[applied,setApplied]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const active=useRef<AbortController|null>(null);
 async function ask(a:LocalPublicationAction,c:AbortController){
  const res=await fetch("/api/local-staff/local-publication",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
  if(!res.ok)throw Error(res.status===409?"Ce titre a changé ou est déjà publié. Actualise la liste.":res.status===403?"Seul le super-administrateur peut intervenir.":"Catalogue de test indisponible.");
  const value=parseLocalPublicationResponse(a,await res.json());if(!value)throw Error("Réponse non confirmée.");return value;
 }
 async function run(a:LocalPublicationAction){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");setNotice("");
  try{
   const value=await ask(a,c);if(c.signal.aborted)return;
   if("kind" in value){setData(value);if(a.action==="LIST")setApplied(a.query);}
   else{setNotice(a.action==="WITHDRAW"?"Titre retiré du catalogue de test.":"Titre visible dans le catalogue local.");const page=await ask({action:"LIST",query:applied,offset:data?.offset??0},c);if(!c.signal.aborted&&"kind" in page)setData(page);}
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Opération non confirmée.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"LIST",query:"",offset:0});return()=>{active.current?.abort();active.current=null;};},[]);
 const search=(offset=0,search=applied)=>void run({action:"LIST",query:search,offset});
 function publish(t:LocalPublicationItem){
  if(t.status!=="READY"||!t.revision||!t.sourceHash)return;
  if(window.confirm("Afficher « "+t.title+" » uniquement dans le catalogue local de test ? Aucune vente ni lecture publique."))void run({action:"PUBLISH_LOCAL",sourceKind:t.sourceKind,sourceId:t.sourceId,revision:t.revision,sourceHash:t.sourceHash,confirm:"PUBLIER-LOCAL"});
 }
 return <section className={styles.panel} aria-label="Publication locale de test">
  <div className={styles.sectionTitle}><div><h2>Publication locale de test</h2><p>Les dossiers entièrement validés peuvent apparaître dans le catalogue de développement.</p></div><span className={styles.mutedBadge}>Super-admin · Local</span></div>
  <div className={styles.note}><ShieldCheck size={20}/><div><strong>Production verrouillée</strong><p>Seules les métadonnées approuvées sont visibles pour le test. Aucun audio public et aucun paiement réel ne sont activés.</p></div></div>
  {error&&<p role="alert" className={styles.error}>{error}</p>}{notice&&<p role="status" className={styles.goodBadge}>{notice}</p>}{busy&&<p role="status" className={styles.feedback}>Vérification…</p>}
  <form className={styles.accountSearch} onSubmit={e=>{e.preventDefault();search(0,query.trim());}}><label>Titre<input value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/></label><button type="submit" className={styles.primaryButton} disabled={busy}>Rechercher</button><Link className={styles.logout} href="/catalog">Voir le catalogue</Link></form>
  {data?.items.length===0&&!busy&&<div className={styles.empty}><span className={styles.emptyIcon}><Disc3 size={24}/></span><strong>Aucun titre validé pour la publication.</strong><p>Les sorties artistes et titres officiels validés apparaîtront automatiquement ici.</p></div>}
  <div className={styles.staffTable}>{data?.items.map(t=><article className={styles.accountRow} key={t.sourceKind+t.sourceId}><div><strong>{t.title}</strong><p>{t.sourceKind==="OFFICIAL_TRACK"?"Catalogue officiel":"Sortie artiste"}{t.artist?" · "+t.artist:""}</p>{t.publisher&&<p>Éditeur : {t.publisher}</p>}</div><span className={t.status==="ACTIVE"?styles.goodBadge:styles.mutedBadge}>{labels[t.status]}</span>
   {t.status==="READY"?<button type="button" className={styles.primaryButton} disabled={busy} onClick={()=>publish(t)}>Publier en local</button>:<button type="button" className={styles.logout} disabled={busy} onClick={()=>{if(t.publicationId&&window.confirm("Masquer ce titre dans le catalogue local ?"))void run({action:"WITHDRAW",publicationId:t.publicationId});}}>Retirer du catalogue</button>}
  {t.status==="ACTIVE"&&t.publicationId&&<div key={t.publicationId}><LocalOfferControls publicationId={t.publicationId}/><LocalPreviewControls publicationId={t.publicationId}/></div>}</article>)}</div>
  {data&&<div className={styles.accountPager}><button className={styles.iconButton} disabled={busy||data.offset===0} onClick={()=>search(data.offset-50)}>Précédent</button><span>Page {Math.floor(data.offset/50)+1}</span><button className={styles.iconButton} disabled={busy||!data.hasMore||data.offset>=10000} onClick={()=>search(data.offset+50)}>Suivant</button></div>}
 </section>;
}
