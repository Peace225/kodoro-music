"use client";
import {useEffect,useRef,useState} from "react";
import {Disc3} from "lucide-react";
import {OfficialConfirmDialog} from "./OfficialWorkflowFeedback";
import {parseLocalPublicationResponse,type LocalPublicationAction} from "../services/local-publication-contract";
import styles from "./StaffDashboard.module.css";

type PublishAction=Extract<LocalPublicationAction,{action:"PUBLISH_LOCAL"}>;
export function OfficialPublishControl({trackId,title,revision,disabled}:{trackId:string;title:string;revision:string;disabled:boolean}){
 const active=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false),[intent,setIntent]=useState<PublishAction|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function request(a:LocalPublicationAction,c:AbortController){
  const res=await fetch("/api/local-staff/local-publication",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
  if(!res.ok)throw Error(res.status===409?"Le titre a changé ou est déjà publié. Réessaie après actualisation.":res.status===403?"Seul le super-administrateur peut publier.":"Service de publication locale indisponible.");
  const result=parseLocalPublicationResponse(a,await res.json());
  if(!result)throw Error("Réponse de publication non confirmée.");
  return result;
 }
 async function run(action?:PublishAction){
  if(active.current||disabled)return;
  const c=new AbortController();active.current=c;setBusy(true);setError("");
  try{
   if(action){
    if(action.sourceId!==trackId||action.revision!==revision)throw Error("La version du titre a changé. Actualise le catalogue.");
    const result=await request(action,c);
    if(c.signal.aborted)return;
    if("kind" in result)throw Error("Publication non confirmée.");
    setDone(true);return;
   }
   const query=[...title].slice(0,80).join("").trim();
   // Resolve the exact source ID. A title alone is not a publication identity.
   for(let offset=0;offset<=10000;offset+=50){
    const result=await request({action:"LIST",query,offset},c);
    if(c.signal.aborted)return;
    if(!("kind" in result))throw Error("Liste de publication non confirmée.");
    const match=result.items.find(t=>t.sourceKind==="OFFICIAL_TRACK"&&t.sourceId===trackId);
    if(match){
     if(match.status==="ACTIVE"&&match.revision===revision){setDone(true);return;}
     if(match.status!=="READY"||match.revision!==revision||!match.sourceHash)throw Error("Ce titre ou sa version n’est pas prêt pour publication. Vérifie la revue dans Publication locale.");
     setIntent({action:"PUBLISH_LOCAL",sourceKind:"OFFICIAL_TRACK",sourceId:trackId,revision,sourceHash:match.sourceHash,confirm:"PUBLIER-LOCAL"});return;
    }
    if(!result.hasMore)break;
   }
   throw Error("Ce titre n’est pas encore éligible à la publication locale. Vérifie sa revue et actualise.");
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Publication non confirmée.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 return <div>
  {done?<div className={styles.staffActions}><span className={styles.goodBadge} role="status">Publié en local</span><a className={styles.iconButton} href="/">Voir à l’accueil</a></div>:<button type="button" className={styles.primaryButton} disabled={disabled||busy||!!intent} onClick={()=>void run()}><Disc3 size={17}/>{busy?"Vérification…":"Publier"}</button>}
  {error&&<p className={styles.error} role="alert">{error}</p>}
  {intent&&<OfficialConfirmDialog busy={busy||disabled} intent={{title:"Publier ce morceau ?",trackTitle:title,description:"Les métadonnées seront visibles sur l’accueil et dans le catalogue local de test. L’extrait et l’offre restent à configurer. Aucun paiement réel ni mise en production.",confirmLabel:"Confirmer la publication",tone:"approve"}} onCancel={()=>setIntent(null)} onConfirm={()=>{const a=intent;setIntent(null);void run(a);}}/>}
 </div>;
}
