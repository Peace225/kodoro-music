"use client";
import {useEffect,useRef,useState} from "react";
import {parseLocalOffer,type LocalOffer,type LocalOfferAction} from "../../library/services/local-test-purchase-contract";
import styles from "./StaffDashboard.module.css";
export function LocalOfferControls({publicationId}:{publicationId:string}){
 const [offer,setOffer]=useState<LocalOffer|null>(null),[attested,setAttested]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const active=useRef<AbortController|null>(null);
 async function run(a:LocalOfferAction){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");
  try{
   const res=await fetch("/api/local-staff/local-offer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
   if(c.signal.aborted)return;
   if(!res.ok){setError(res.status===409?"Droits de vente et d’écoute ou tarif artiste non validés.":"Offre simulée indisponible.");return;}
   const clean=parseLocalOffer(await res.json(),a);
   if(!clean){setError("Réponse non confirmée.");return;}setOffer(clean);setAttested(false);
  }catch{if(!c.signal.aborted)setError("Offre simulée indisponible.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ",publicationId});return()=>{active.current?.abort();active.current=null;};},[publicationId]);
 return <div className={styles.localOffer}>
  <strong>Offre d’achat simulé</strong>
  {error&&<p role="alert" className={styles.error}>{error}</p>}
  {offer&&!offer.eligible&&<p>Vérifie les droits de vente et d’écoute ainsi que le tarif XAF de l’artiste.</p>}
  {offer?.eligible&&<p>Prix simulé : {offer.amount?.toLocaleString("fr-FR")} FCFA · débit réel 0 FCFA.</p>}
  {offer?.enabled?<button type="button" className={styles.logout} disabled={busy} onClick={()=>{if(window.confirm("Fermer l’offre de test pour les futurs achats ?"))void run({action:"DISABLE",publicationId});}}>Désactiver l’offre test</button>:
   offer?.eligible&&<><label><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)}/> Je confirme les droits nécessaires à cette simulation locale.</label><button type="button" className={styles.primaryButton} disabled={busy||!attested} onClick={()=>void run({action:"ENABLE",publicationId,rightsAttested:true})}>Activer l’achat simulé</button></>}
 </div>;
}
