"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {releaseReview,ReleaseReviewApiError} from "../services/release-review-api";
import type {ReviewAction,ReviewSnapshot,RightBasis} from "../services/release-review-contract";

const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const field="rounded-xl border border-current bg-[#1b1b21] px-3 py-2 text-white";
const labels={
 DRAFT:"À préparer",PENDING:"En attente de revue",APPROVED_METADATA:"Dossier contrôlé et validé",
 CHANGES_REQUIRED:"Corrections demandées",WITHDRAWN:"Dossier retiré",STALE:"Modifié : à soumettre de nouveau",
} as const;

function TrackRightsForm({track,releaseId,busy,onSave}:{
 track:ReviewSnapshot["tracks"][number];releaseId:string;busy:boolean;onSave:(action:ReviewAction)=>void;
}){
 const [basis,setBasis]=useState<RightBasis|"">(track.rights?.basis??"");
 const [streaming,setStreaming]=useState(track.rights?.streaming??false);
 const [sale,setSale]=useState(track.rights?.sale??false);
 const [reference,setReference]=useState(track.rights?.reference??"");
 return <form className="space-y-3 rounded-xl border border-current p-4" onSubmit={e=>{
  e.preventDefault();
  if(!basis||!(streaming||sale)||(basis==="LICENSE"&&reference.trim().length<3))return;
  onSave({action:"DECLARE",releaseId,draftId:track.id,basis,streaming,sale,reference});
 }}>
  <h3 className="font-semibold">{track.title}</h3>
  <p className="text-sm">{track.rights?"Déclaration enregistrée":"Déclaration manquante"}</p>
  <p className="text-sm">{track.audioStatus==="TECHNICAL_PASSED"?"Audio techniquement conforme":"Audio à déposer ou à faire analyser avant revue"}</p>
  <label className="grid gap-2">Base de la déclaration
   <select className={field} value={basis} disabled={busy} required onChange={e=>setBasis(e.target.value as RightBasis|"")}>
    <option value="">Choisir</option><option value="ORIGINAL">Œuvre et master sous mon contrôle</option>
    <option value="LICENSE">Autorisation ou licence externe</option>
   </select>
  </label>
  <div className="flex flex-wrap gap-4">
   <label><input type="checkbox" checked={streaming} disabled={busy} onChange={e=>setStreaming(e.target.checked)}/> Écoute en ligne autorisée</label>
   <label><input type="checkbox" checked={sale} disabled={busy} onChange={e=>setSale(e.target.checked)}/> Vente ou téléchargement autorisés</label>
  </div>
  <label className="grid gap-2">Référence de l’autorisation {basis==="LICENSE"?"(obligatoire)":"(facultative)"}
   <input className={field} value={reference} maxLength={300} required={basis==="LICENSE"}
    disabled={busy} onChange={e=>setReference(e.target.value)} placeholder="Ex. : référence de contrat, sans document ni donnée sensible"/>
  </label>
  <button type="submit" className={btn} disabled={busy||!basis||!(streaming||sale)||(basis==="LICENSE"&&reference.trim().length<3)}>Enregistrer la déclaration</button>
 </form>;
}

function ReviewForm({releaseId}:{releaseId:string}){
 const [view,setView]=useState<ReviewSnapshot|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [problem,setProblem]=useState("");
 const [code,setCode]=useState<number|null>(null);
 const [confirm,setConfirm]=useState(false);
 const active=useRef<AbortController|null>(null);
 async function run(action:ReviewAction,message=""){
  if(active.current)return;
  const controller=new AbortController();
  active.current=controller;setBusy(true);setCode(null);setNotice("");setProblem("");
  try{
   const result=await releaseReview(action,controller.signal);
   if(!controller.signal.aborted){
    setView(result);setConfirm(false);
    setNotice(action.action==="SUBMIT"&&result.status==="APPROVED_METADATA"?"Ce dossier est déjà validé.":message);
   }
  }catch(e){
   if(controller.signal.aborted)return;
   const status=e instanceof ReleaseReviewApiError?e.status:0;
   setCode(status);
   if(status===401||status===403||status===404)setView(null);
   setProblem(status===409?"Complète les droits et le contrôle audio, ou applique les corrections demandées avant de renvoyer."
     :status===400?"Vérifie la déclaration.":"Impossible de confirmer l’opération. Recharge la page avant de réessayer.");
  }finally{
   if(active.current===controller)active.current=null;
   if(!controller.signal.aborted)setBusy(false);
  }
 }
 useEffect(()=>{void run({action:"READ",releaseId});return()=>{active.current?.abort();active.current=null;};},[releaseId]);
 if(code===401)return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
 if(code===403)return <Link href="/artist-studio/access" className="underline">L’accès artiste doit être approuvé.</Link>;
 if(code===404)return <p>Ce projet n’est pas disponible pour ton compte.</p>;
 if(!view)return problem?<div className="space-y-2"><p role="alert">{problem}</p><button type="button" className={btn} onClick={()=>void run({action:"READ",releaseId})}>Réessayer</button></div>
   :<p role="status">Chargement du dossier…</p>;
 const declared=view.tracks.length>0&&view.tracks.every(t=>t.rights!==null);
 const common=declared&&(view.tracks.every(t=>t.rights?.streaming)||view.tracks.every(t=>t.rights?.sale));
 const audioReady=view.tracks.length>0&&view.tracks.every(t=>t.audioStatus==="TECHNICAL_PASSED");
 const reviewActive=!["DRAFT","WITHDRAWN"].includes(view.status);
 return <div className="space-y-5">
  <section className="space-y-2">
   <h2 className="text-xl font-semibold">{view.title}</h2>
   <p><strong>{labels[view.status]}</strong> · {view.kind}</p>
   {view.note&&<p className="whitespace-pre-wrap">Note de revue : {view.note}</p>}
  </section>
  {notice&&<p role="status">{notice}</p>}{problem&&<p role="alert">{problem}</p>}
  {view.tracks.length===0?<p>Ajoute d’abord une piste au projet. L’audio devra être contrôlé avant la soumission.</p>
    :view.tracks.map(track=><TrackRightsForm key={track.id+JSON.stringify(track.rights)} track={track} releaseId={releaseId} busy={busy}
      onSave={action=>void run(action,"Déclaration enregistrée.")}/>)}
  {!audioReady&&view.tracks.length>0&&<p>Chaque piste doit réussir le contrôle audio avant la revue.</p>}
  {declared&&!common&&<p>Choisis au moins un usage autorisé commun à toutes les pistes de la sortie.</p>}
  <div className="space-y-3">
   <button className={btn} type="button" disabled={busy||!common||!audioReady||view.status==="PENDING"||view.status==="APPROVED_METADATA"||view.status==="CHANGES_REQUIRED"}
     onClick={()=>void run({action:"SUBMIT",releaseId},"Dossier envoyé pour revue.")}>Soumettre le dossier</button>
   {reviewActive&&(confirm?<div role="group" aria-label="Confirmer le retrait du dossier" className="flex gap-2">
    <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"WITHDRAW",releaseId},"Dossier retiré de la revue.")}>Confirmer le retrait</button>
    <button type="button" className={btn} disabled={busy} onClick={()=>setConfirm(false)}>Annuler</button>
   </div>:<button type="button" className={btn} disabled={busy} onClick={()=>setConfirm(true)}>Retirer de la revue</button>)}
  </div>
 </div>;
}
export function ReleaseReviewPage({releaseId}:{releaseId:string}){
 const account=useListenerAccount();
 return <main className="mx-auto max-w-3xl space-y-5 px-5 py-10">
  <Link className="underline" href="/artist-studio/workspace/account">Retour à mes sorties</Link>
  <h1 className="text-3xl font-bold">Déclarations de droits et revue</h1>
  <p>Déclare les usages autorisés pour chaque piste. La revue porte sur ce dossier privé ; elle ne publie ni ne met en vente la sortie.</p>
  {account?.status==="authenticated"&&account.profile?.userId?<ReviewForm key={account.profile.userId+":"+releaseId} releaseId={releaseId}/>
   :account?.status==="loading"?<p role="status">Vérification de la session…</p>
   :account?.status==="guest"?<Link className="underline" href="/login">Connecte-toi pour gérer le dossier</Link>
   :<p>La revue est indisponible dans cet environnement.</p>}
 </main>;
}
