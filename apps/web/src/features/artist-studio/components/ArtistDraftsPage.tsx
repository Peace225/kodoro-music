"use client";

import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { artistDraftRequest,ArtistDraftApiError } from "../services/artist-drafts-api";
import type { ArtistDraft,ArtistDraftRequest } from "../services/artist-drafts-contract";
const button="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";

function Drafts(){
  const [rows,setRows]=useState<ArtistDraft[]|null>(null);
  const [title,setTitle]=useState("");
  const [confirm,setConfirm]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState<number|null>(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const active=useRef<AbortController|null>(null);
  async function run(input:ArtistDraftRequest){
    if(active.current)return;
    const controller=new AbortController();
    active.current=controller;setBusy(true);setNotice("");setError("");setStatus(null);
    let success="";
    try{
      if(input.action==="CREATE"){
        await artistDraftRequest(input,controller.signal);
        if(controller.signal.aborted)return;
        setTitle("");success="Brouillon créé.";
      }else if(input.action==="DISCARD"){
        await artistDraftRequest(input,controller.signal);
        if(controller.signal.aborted)return;
        setConfirm(null);success="Brouillon supprimé.";
      }
      if(controller.signal.aborted)return;
      const data=await artistDraftRequest({action:"LIST"},controller.signal);
      if(!controller.signal.aborted){setRows(data.items);setNotice(success);}
    }catch(problem){
      if(controller.signal.aborted)return;
      const code=problem instanceof ArtistDraftApiError?problem.status:0;
      if(code===401||code===403){setRows(null);setStatus(code);}
      else{
        if(input.action==="LIST"||success)setRows(null);
        setError(code===409?"Tu as atteint la limite de 30 brouillons.":code===400?"Vérifie le titre du brouillon.":"Impossible de synchroniser les brouillons. Réessaie.");
      }
    }finally{
      if(active.current===controller)active.current=null;
      if(!controller.signal.aborted)setBusy(false);
    }
  }
  useEffect(()=>{void run({action:"LIST"});return()=>{active.current?.abort();active.current=null;};},[]);

  if(status===401)return <Link className="underline" href="/login">Session expirée. Reconnecte-toi.</Link>;
  if(status===403)return <p>Les brouillons sont réservés aux demandes approuvées. <Link className="underline" href="/artist-studio/access">Voir ma demande</Link></p>;
  if(!rows)return error?<div><p role="alert">{error}</p><button type="button" className={button} onClick={()=>void run({action:"LIST"})} disabled={busy}>Réessayer</button></div>
    :<p role="status">Vérification de l’accès artiste…</p>;
  return <div className="space-y-4">
    {notice&&<p role="status">{notice}</p>}
    {error&&<p role="alert">{error}</p>}
    <form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();if(title.trim().length>=2)void run({action:"CREATE",title});}}>
      <label className="flex flex-col gap-2">Titre de travail
        <input className="rounded-xl border border-current bg-transparent px-4 py-2" required minLength={2} maxLength={160}
          value={title} onChange={event=>setTitle(event.target.value)} disabled={busy}/>
      </label>
      <button className={button} type="submit" disabled={busy||title.trim().length<2}>Créer un brouillon</button>
    </form>
    {rows.length===0?<p>Pas encore de brouillon.</p>:<ul className="divide-y divide-current">
      {rows.map(draft=><li key={draft.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <strong>{draft.title}</strong>
        <Link href={"/artist-studio/workspace/audio/" + encodeURIComponent(draft.id)} className="underline">Dépôt audio</Link>
        {confirm===draft.id?<div role="group" aria-label={"Supprimer "+draft.title} className="flex flex-wrap gap-2">
          <span>Le fichier audio lié sera aussi supprimé.</span>
          <button type="button" className={button} disabled={busy} onClick={()=>void run({action:"DISCARD",draftId:draft.id})}>Confirmer</button>
          <button type="button" className={button} disabled={busy} onClick={()=>setConfirm(null)}>Annuler</button>
        </div>:<button type="button" className={button} disabled={busy} aria-label={"Supprimer le brouillon "+draft.title} onClick={()=>setConfirm(draft.id)}>Supprimer</button>}
      </li>)}
    </ul>}
  </div>;
}

export function ArtistDraftsPage(){
  const account=useListenerAccount();
  return <main className="mx-auto max-w-3xl space-y-4 px-5 py-10">
    <Link className="underline" href="/dashboard">Retour au dashboard artiste</Link>
    <h1 className="text-3xl font-bold">Mes brouillons privés</h1>
    <Link className="underline" href="/artist-studio/workspace/account">Mon profil et mes sorties</Link>
    <p>Ces brouillons ne sont pas dans le catalogue. Le dépôt est privé. Le contrôle audio se fait depuis chaque dépôt. Aucun brouillon ne devient public automatiquement.</p>
    {account?.status==="authenticated"&&account.profile?.userId?<Drafts key={account.profile.userId}/>
      :account?.status==="loading"?<p role="status">Vérification de ta session…</p>
      :account?.status==="guest"?<Link href="/login" className="underline">Connecte-toi pour accéder au studio</Link>
      :<p>Le studio privé est indisponible dans cet environnement.</p>}
  </main>;
}
