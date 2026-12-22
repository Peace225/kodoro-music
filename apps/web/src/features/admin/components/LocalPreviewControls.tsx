"use client";
import {useEffect,useRef,useState} from "react";
import {parsePreviewStatus,type PreviewStatus,type PreviewAction} from "../../catalog/services/public-preview-contract";
import styles from "./StaffDashboard.module.css";
export function LocalPreviewControls({publicationId}:{publicationId:string}){
 const [open,setOpen]=useState(false);
 return <div className={styles.localOffer}><button type="button" className={styles.logout} onClick={()=>setOpen(v=>!v)} aria-expanded={open}>{open?"Fermer les extraits":"Gérer les extraits"}</button>{open&&<PermissionPanel key={publicationId} publicationId={publicationId}/>}</div>;
}
function PermissionPanel({publicationId}:{publicationId:string}){
 const [status,setStatus]=useState<PreviewStatus|null>(null),[reference,setReference]=useState(""),[attested,setAttested]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const active=useRef<AbortController|null>(null);
 async function run(a:PreviewAction){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");
  try{
   const res=await fetch("/api/local-staff/local-preview-permission",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
   if(c.signal.aborted)return;
   const clean=res.ok?parsePreviewStatus(await res.json(),a):null;
   if(!clean){setError("Autorisation d’extrait indisponible.");return;}setStatus(clean);setAttested(false);setReference("");
  }catch{if(!c.signal.aborted)setError("Autorisation d’extrait indisponible.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ",publicationId});return()=>{active.current?.abort();active.current=null;};},[publicationId]);
 return <div className={styles.localOffer}>
  <strong>Extrait gratuit avant achat</strong>
  {error&&<p role="alert" className={styles.error}>{error}</p>}
  {status?.enabled?<><p>{status.readyTracks} / {status.totalTracks} extrait(s) prêts · 30 secondes maximum.</p>
   <button type="button" className={styles.logout} disabled={busy} onClick={()=>void run({action:"READ",publicationId})}>Actualiser les extraits</button>
   <button type="button" className={styles.logout} disabled={busy} onClick={()=>{if(window.confirm("Retirer l’autorisation de diffusion des extraits ?"))void run({action:"DISABLE",publicationId});}}>Désactiver les extraits</button></>:
   status&&<><label>Référence de l’autorisation de diffusion d’extraits<input value={reference} onChange={e=>setReference(e.target.value)} maxLength={160}/></label>
   <label><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)}/> Je confirme les droits de diffusion gratuite de courts extraits de toutes les pistes de cette sortie.</label>
   <button type="button" className={styles.primaryButton} disabled={busy||!attested||reference.trim().length<3} onClick={()=>void run({action:"ENABLE",publicationId,rightsAttested:true,rightsReference:reference.trim()})}>Autoriser les extraits</button></>}
 </div>;
}
