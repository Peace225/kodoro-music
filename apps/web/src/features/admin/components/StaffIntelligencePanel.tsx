"use client";
import {useEffect,useRef,useState} from "react";
import {AudioLines,ShieldCheck,RefreshCw,Sparkles} from "lucide-react";
import {parseIntelligenceSnapshot,type IntelligenceSnapshot} from "../services/staff-intelligence-contract";
import styles from "./StaffSupervisionPanel.module.css";
function Metric({label,value}:{label:string;value:string}){return <div className={styles.metric}><span>{label}</span><strong>{BigInt(value).toLocaleString("fr-FR")}</strong></div>;}
export function StaffIntelligencePanel(){
 const [data,setData]=useState<IntelligenceSnapshot|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const request=useRef<AbortController|null>(null);
 async function load(){
  if(request.current)return;
  const c=new AbortController();request.current=c;setBusy(true);setError("");setData(null);
  try{
   const response=await fetch("/api/local-staff/intelligence",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({action:"READ"}),cache:"no-store",redirect:"error",signal:c.signal});
   if(!response.ok)throw Error("Indisponible");
   const clean=parseIntelligenceSnapshot(await response.json());
   if(!clean)throw Error("Réponse invalide");
   if(!c.signal.aborted)setData(clean);
  }catch{if(!c.signal.aborted)setError("Signaux indisponibles. Aucun résultat non vérifié affiché.");}
  finally{if(request.current===c)request.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void load();return()=>{request.current?.abort();request.current=null;};},[]);
 return <div className={styles.root} aria-label="KÖDÖRÖ AI · Centre de confiance">
  <section className={styles.hero}><div><span className={styles.badge}><Sparkles size={16}/>SUPER-ADMIN · DÉMONSTRATION LOCALE</span><h2>KÖDÖRÖ AI · Centre de confiance</h2><p>Deux moteurs de contrôle, basés sur les données vérifiables et les règles locales. Aucun modèle IA entraîné n’est activé.</p>{data&&<small>Dernier contrôle : {new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Abidjan"}).format(new Date(data.checkedAt))}</small>}</div><button type="button" className={styles.button} disabled={busy} onClick={()=>void load()}><RefreshCw size={18}/>Actualiser les signaux</button></section>
  {busy&&<p role="status" className={styles.panel}>Vérification des fichiers et du registre…</p>}{error&&<p role="alert" className={styles.panel}>{error}</p>}
  {data&&<div className={styles.columns}>
   <section className={styles.panel}><header><AudioLines size={22}/><h2>Audio Intelligence</h2></header><p>Analyse technique existante et doublons exacts SHA-256 des sources privées courantes, sans exposer de fichier ni d’empreinte.</p>
    <div className={styles.metrics}><Metric label="Sources artistes" value={data.audio.artistFiles}/><Metric label="Sources officielles" value={data.audio.officialFiles}/><Metric label="Analyse actuelle en attente" value={data.audio.pending}/><Metric label="Rapports périmés" value={data.audio.stale}/><Metric label="Technique conforme" value={data.audio.passed}/><Metric label="À examiner ou corriger" value={data.audio.review}/><Metric label="Groupes de fichiers identiques" value={data.audio.duplicateGroups}/><Metric label="Fichiers concernés" value={data.audio.duplicateFiles}/></div>
    <p>{data.audio.duplicateGroups!=="0"?"Des fichiers identiques nécessitent une revue humaine.":"Aucun groupe de fichiers identiques détecté dans ce périmètre."} Une correspondance ne prouve ni un plagiat ni une infraction. Analyse musicale par modèle et rapprochement d’empreintes acoustiques : à qualifier.</p></section>
   <section className={styles.panel}><header><ShieldCheck size={22}/><h2>Fraud Intelligence</h2></header><p>Intégrité de la simulation uniquement. Ces signaux sont des incohérences à examiner, jamais une accusation contre un compte.</p>
    <div className={styles.metrics}><Metric label="Achats simulés contrôlés" value={data.fraud.simulations}/><Metric label="Débits non nuls" value={data.fraud.chargedRows}/><Metric label="Montants ou devises invalides" value={data.fraud.invalidAmountRows}/><Metric label="Droits ou offres incohérents" value={data.fraud.offerMismatchRows}/><Metric label="Reçus réels liés à une simulation" value={data.fraud.receiptLinkedRows}/><Metric label="Droits révoqués (état normal)" value={data.fraud.revokedRights}/></div>
    {data.fraud.chargedRows!=="0"||data.fraud.invalidAmountRows!=="0"||data.fraud.offerMismatchRows!=="0"||data.fraud.receiptLinkedRows!=="0"?<p role="alert">Anomalie d’intégrité : interrompre les tests d’achat et examiner le registre. Aucune sanction automatique.</p>:<p>Aucun signal d’intégrité détecté dans le périmètre contrôlé. La fraude aux écoutes et les paiements réels ne sont pas évalués ici.</p>}
    <p>Paiements, retraits et sanctions automatiques désactivés. Aucun modèle de fraude activé.</p></section>
  </div>}
 </div>;
}
