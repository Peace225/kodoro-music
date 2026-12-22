"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {artistWorkspace,ArtistAccountApiError} from "../services/artist-account-api";
import {trackLimit,type ArtistAccountRequest,type ReleaseKind,type ReleasePlan,type Workspace} from "../services/artist-account-contract";

const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const field="rounded-xl border border-current bg-[#1b1b21] px-3 py-2 text-white";
const types={SINGLE:"Single",EP:"EP",ALBUM:"Album"} as const;
const empty={title:"",kind:"SINGLE" as ReleaseKind,trackIds:[] as string[]};

function ArtistWorkspaceForm(){
 const [snapshot,setSnapshot]=useState<Workspace|null>(null);
 const [biography,setBiography]=useState("");
 const [title,setTitle]=useState(empty.title);
 const [kind,setKind]=useState<ReleaseKind>(empty.kind);
 const [trackIds,setTrackIds]=useState<string[]>([]);
 const [pick,setPick]=useState("");
 const [edit,setEdit]=useState<string|null>(null);
 const [remove,setRemove]=useState<string|null>(null);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [code,setCode]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);

 function fill(plan?:ReleasePlan){
  setEdit(plan?.id??null);setTitle(plan?.title??empty.title);
  setKind(plan?.kind??empty.kind);setTrackIds(plan?[...plan.trackIds]:[]);setPick("");
 }
 async function run(action:ArtistAccountRequest,success=""){
  if(active.current)return;
  const control=new AbortController();
  active.current=control;setBusy(true);setCode(null);setError("");setNotice("");
  try{
   const data=await artistWorkspace(action,control.signal);
   if(control.signal.aborted)return;
   setSnapshot(data);
   if(action.action==="READ"||action.action==="PROFILE")setBiography(data.biography);
   if(action.action==="SAVE_RELEASE"||(action.action==="REMOVE_RELEASE"&&edit===action.id))fill();
   setRemove(null);setNotice(success);
  }catch(e){
   if(control.signal.aborted)return;
   const status=e instanceof ArtistAccountApiError?e.status:0;
   setCode(status);
   if(status===401||status===403)setSnapshot(null);
   setError(status===400?"Vérifie les champs et les pistes sélectionnées."
     :status===404?"Ce projet n’est plus disponible."
     :status===409?"Limite de 30 projets de sortie atteinte."
     :"Impossible de confirmer l’opération. Recharge la page avant de réessayer.");
  }finally{
   if(active.current===control)active.current=null;
   if(!control.signal.aborted)setBusy(false);
  }
 }
 useEffect(()=>{void run({action:"READ"});return()=>{active.current?.abort();active.current=null;};},[]);
 function move(index:number,direction:number){
  setTrackIds(list=>{
   const next=[...list],position=index+direction,entry=next[index],other=next[position];
   if(entry===undefined||other===undefined)return list;
   next[index]=other;next[position]=entry;return next;
  });
 }

 if(code===401)return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
 if(code===403)return <Link href="/artist-studio/access" className="underline">Une demande artiste approuvée est nécessaire.</Link>;
 if(!snapshot)return error?<div className="space-y-3"><p role="alert">{error}</p>
  <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"READ"})}>Réessayer</button></div>
  :<p role="status">Chargement du compte artiste…</p>;

 const names=new Map(snapshot.drafts.map(d=>[d.id,d.title]));
 const remaining=snapshot.drafts.filter(d=>!trackIds.includes(d.id));
 return <div className="space-y-8">
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  <section aria-labelledby="artist-workspace-profile" className="space-y-4 rounded-xl border border-current p-4">
   <h2 id="artist-workspace-profile" className="text-xl font-semibold">Profil artiste</h2>
   <p><strong>{snapshot.stageName}</strong> · {snapshot.countryCode} · Accès artiste approuvé</p>
   <form className="space-y-3" onSubmit={e=>{e.preventDefault();void run({action:"PROFILE",biography},"Biographie enregistrée.");}}>
    <label className="grid gap-2">Biographie (500 caractères maximum)
     <textarea className={field} rows={4} maxLength={500} value={biography} onChange={e=>setBiography(e.target.value)} disabled={busy}/>
    </label>
    <button className={btn} type="submit" disabled={busy||biography===snapshot.biography}>Enregistrer la biographie</button>
   </form>
  </section>
  <section aria-labelledby="artist-payment-destination" className="space-y-3 rounded-xl border border-current p-4">
   <h2 id="artist-payment-destination" className="text-xl font-semibold">Compte de versement</h2>
   <div className="flex flex-wrap gap-4"><Link href="/artist-studio/workspace/mobile-money" className="underline">Configurer Mobile Money</Link>
   <Link href="/artist-studio/workspace/revenues" className="underline">Mes revenus artiste</Link></div>
   <p>Préparation privée et facultative. Aucun versement n’est activé.</p>
  </section>
  <section aria-labelledby="artist-workspace-releases" className="space-y-4 rounded-xl border border-current p-4">
   <h2 id="artist-workspace-releases" className="text-xl font-semibold">Sorties en préparation</h2>
   <p>Enregistre un single, un EP ou un album. Tu peux organiser les pistes sans avoir déposé de fichier audio.</p>
   {snapshot.releases.length>0&&<ul className="space-y-3">{snapshot.releases.map(plan=>
    <li key={plan.id} className="flex flex-wrap items-center gap-3">
     <span>{plan.title} · {types[plan.kind]} · {plan.trackIds.length} piste(s)</span>
     <Link className="underline" href={"/artist-studio/workspace/reviews/"+encodeURIComponent(plan.id)}>Droits et revue</Link>
     <Link className="underline" href={"/artist-studio/workspace/commerce/"+encodeURIComponent(plan.id)}>Prix et préparation</Link>
     <Link className="underline" href={"/artist-studio/workspace/promotion/"+encodeURIComponent(plan.id)}>Promotion</Link>
     <button type="button" disabled={busy} className={btn} onClick={()=>{fill(plan);setRemove(null);}}>Modifier {plan.title}</button>
     {remove===plan.id?<div role="group" aria-label={"Confirmer le retrait de "+plan.title} className="flex gap-2">
      <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"REMOVE_RELEASE",id:plan.id},"Projet retiré. Les pistes ont été conservées.")}>Confirmer</button>
      <button type="button" className={btn} disabled={busy} onClick={()=>setRemove(null)}>Annuler</button>
     </div>:<button type="button" className={btn} disabled={busy} onClick={()=>setRemove(plan.id)}>Retirer le projet</button>}
    </li>)}</ul>}
   <form className="space-y-3" onSubmit={e=>{
    e.preventDefault(); if(title.trim().length<2||trackIds.length>trackLimit(kind))return;
    void run({action:"SAVE_RELEASE",...(edit?{id:edit}:{}),title,kind,trackIds},edit?"Projet mis à jour.":"Projet enregistré en privé.");
   }}>
    <h3 className="font-semibold">{edit?"Modifier le projet":"Nouveau projet de sortie"}</h3>
    <label className="grid gap-2">Titre du projet
     <input className={field} required minLength={2} maxLength={160} value={title} disabled={busy} onChange={e=>setTitle(e.target.value)}/>
    </label>
    <label className="grid gap-2">Format
     <select className={field} value={kind} disabled={busy} onChange={e=>setKind(e.target.value as ReleaseKind)}>
      <option value="SINGLE">Single</option><option value="EP">EP</option><option value="ALBUM">Album</option>
     </select>
    </label>
    {trackIds.length>0&&<ol className="list-decimal space-y-2 pl-6">{trackIds.map((id,index)=>
     <li key={id} className="space-x-2"><span>{names.get(id)??"Piste retirée du studio"}</span>
      <button type="button" className={btn} disabled={busy||index===0} onClick={()=>move(index,-1)}>Monter</button>
      <button type="button" className={btn} disabled={busy||index===trackIds.length-1} onClick={()=>move(index,1)}>Descendre</button>
      <button type="button" className={btn} disabled={busy} onClick={()=>setTrackIds(values=>values.filter(v=>v!==id))}>Retirer la piste</button>
     </li>)}</ol>}
    {snapshot.drafts.length===0
     ?<p>Pas encore de piste. <Link className="underline" href="/artist-studio/workspace">Créer un brouillon de piste</Link> est facultatif pour enregistrer ce projet.</p>
     :<div className="flex flex-wrap gap-3">
       <label className="grid gap-2">Piste à ajouter
        <select className={field} value={pick} onChange={e=>setPick(e.target.value)} disabled={busy||remaining.length===0}>
         <option value="">Choisir une piste</option>{remaining.map(d=><option key={d.id} value={d.id}>{d.title}</option>)}
        </select>
       </label>
       <button type="button" className={btn} disabled={busy||!remaining.some(d=>d.id===pick)||trackIds.length>=trackLimit(kind)}
        onClick={()=>{setTrackIds(list=>[...list,pick]);setPick("");}}>Ajouter la piste</button>
      </div>}
    <p>{trackIds.length} / {trackLimit(kind)} pistes maximum pour ce format.</p>
    <button type="submit" className={btn} disabled={busy||title.trim().length<2||trackIds.length>trackLimit(kind)||trackIds.some(id=>!names.has(id))}>Enregistrer le projet</button>
    {edit&&<button type="button" disabled={busy} className={btn} onClick={()=>fill()}>Annuler la modification</button>}
   </form>
  </section>
 </div>;
}
export function ArtistAccountPage(){
 const account=useListenerAccount();
 return <main className="mx-auto max-w-3xl space-y-5 px-5 py-10">
  <Link className="underline" href="/artist-studio/workspace">Retour aux brouillons privés</Link>
  <h1 className="text-3xl font-bold">Profil et sorties artiste</h1>
  <p>Tout reste privé. Enregistrer un projet ne le met ni en ligne ni en vente.</p>
  {account?.status==="authenticated"&&account.profile?.userId?<ArtistWorkspaceForm key={account.profile.userId}/>
   :account?.status==="loading"?<p role="status">Vérification de la session…</p>
   :account?.status==="guest"?<Link className="underline" href="/login">Connecte-toi pour ouvrir le compte artiste</Link>
   :<p>Le compte artiste est indisponible dans cet environnement.</p>}
 </main>;
}
