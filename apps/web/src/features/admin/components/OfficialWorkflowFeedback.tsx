"use client";

import {useEffect,useId,useRef} from "react";
import {AudioLines,CheckCircle2,Clock3,FileCheck2,ShieldCheck,TriangleAlert} from "lucide-react";
import styles from "./OfficialWorkflowFeedback.module.css";
import type {OfficialAction,OfficialQuality} from "../services/official-catalog-contract";

export type OfficialConfirmation={
 action:OfficialAction;
 title:string;
 trackTitle:string;
 description:string;
 confirmLabel:string;
 tone:"approve"|"warning"|"danger";
};

export function OfficialConfirmDialog({intent,onCancel,onConfirm,busy}:{intent:Omit<OfficialConfirmation,"action">;onCancel:()=>void;onConfirm:()=>void;busy:boolean}){
 const ref=useRef<HTMLDialogElement>(null),cancelRef=useRef<HTMLButtonElement>(null),fired=useRef(false);
 const titleId=useId(),textId=useId();
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(typeof dialog.showModal==="function"){if(!dialog.open)dialog.showModal();}
  else dialog.setAttribute("open","");
  cancelRef.current?.focus();
  return ()=>{
   if(dialog.open&&typeof dialog.close==="function")dialog.close();
   else dialog.removeAttribute("open");
   if(previous?.isConnected)previous.focus();
  };
 },[]);
 const Icon=intent.tone==="approve"?ShieldCheck:TriangleAlert;
 return <dialog ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={textId}
   className={styles.dialog} data-tone={intent.tone} onCancel={e=>{e.preventDefault();if(!busy)onCancel();}}>
  <div className={styles.dialogInner}>
   <span className={styles.dialogIcon}><Icon size={28} strokeWidth={1.8}/></span>
   <div className={styles.kicker}>KÖDÖRÖ MUSIC · ADMINISTRATION</div>
   <h2 id={titleId}>{intent.title}</h2>
   <div className={styles.titleCard}><AudioLines size={20} aria-hidden="true"/><span>{intent.trackTitle}</span></div>
   <p id={textId}>{intent.description}</p>
   <div className={styles.actionRow}>
    <button ref={cancelRef} type="button" className={styles.cancel} disabled={busy} onClick={onCancel}>Annuler</button>
    <button type="button" className={styles.confirm} disabled={busy} onClick={()=>{if(!fired.current&&!busy){fired.current=true;onConfirm();}}}>{intent.confirmLabel}</button>
   </div>
  </div>
 </dialog>;
}

export function OfficialAnalysisProgress({uploading,quality}:{uploading:boolean;quality:OfficialQuality|null}){
 // The API confirms receipt and the final report only; never invent a percentage or worker phase.
 const done=quality!==null&&!uploading;
 const stages=[
  {label:"Fichier audio",detail:uploading?"Transfert en cours":"Dépôt confirmé",status:uploading?"active":"done",icon:FileCheck2},
  {label:"Contrôle sonore",detail:uploading?"À venir":done?"Analyse terminée":"En attente du rapport",status:uploading?"waiting":done?"done":"active",icon:AudioLines},
  {label:"Rapport qualité",detail:done?"Rapport disponible":"À venir",status:done?"done":"waiting",icon:ShieldCheck},
 ];
 return <section aria-label="Progression de l’analyse audio" className={styles.progress}>
  <div className={styles.progressHeading}>
   <span className={styles.progressIcon}>{done?<CheckCircle2 size={22}/>:<Clock3 size={22}/>}</span>
   <div><strong>{uploading?"Dépôt audio en cours":done?"Analyse terminée":"Analyse sonore en attente"}</strong>
    <p>{uploading?"Transfert du fichier privé vers le serveur.":done?"Les mesures techniques sont disponibles ci-dessous.":"Le moteur local traite les dépôts automatiquement. Le résultat s’actualise dès qu’il est disponible."}</p>
   </div>
   <span className={styles.progressBadge} data-done={done}>{done?"Terminé":uploading?"Transfert":"Suivi automatique"}</span>
  </div>
  <ol className={styles.steps} aria-label="Étapes du contrôle">
   {stages.map(stage=>{const Icon=stage.status==="done"?CheckCircle2:stage.icon;return <li key={stage.label} data-state={stage.status} aria-current={stage.status==="active"?"step":undefined}>
    <Icon size={18} aria-hidden="true"/><div><strong>{stage.label}</strong><small>{stage.detail}</small></div>
   </li>;})}
  </ol>
  {!done&&<><div role="progressbar" aria-label={uploading?"Transfert du fichier audio":"Analyse sonore automatique (durée indéterminée)"} className={styles.indeterminate}><span/></div><p className={styles.hint}>Le pourcentage exact n’est pas fourni par le moteur. Le suivi affiche les étapes confirmées.</p></>}
  {done&&<div className={styles.completedBar} aria-hidden="true"/>}
 </section>;
}
