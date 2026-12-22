"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {releaseCommerce,ReleaseCommerceApiError} from "../services/release-commerce-api";
import {validAmount,type CommerceAction,type CommerceSnapshot} from "../services/release-commerce-contract";

const field="rounded-xl border border-current bg-[#1b1b21] px-3 py-2 text-white";
const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
function Plan({releaseId}:{releaseId:string}){
 const [snapshot,setSnapshot]=useState<CommerceSnapshot|null>(null);
 const [mode,setMode]=useState<CommerceSnapshot["mode"]>("UNDECIDED");
 const [amount,setAmount]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [code,setCode]=useState<number|null>(null);
 const active=useRef<AbortController|null>(null);

 async function run(action:CommerceAction){
  if(active.current)return;
  const controller=new AbortController();active.current=controller;
  setBusy(true);setError("");setNotice("");setCode(null);
  try{
   const result=await releaseCommerce(action,controller.signal);
   if(!controller.signal.aborted){
    setSnapshot(result);setMode(result.mode);setAmount(result.amount===null?"":String(result.amount));
    if(action.action==="SAVE")setNotice("Préparation commerciale enregistrée.");
   }
  }catch(e){
   if(controller.signal.aborted)return;
   const status=e instanceof ReleaseCommerceApiError?e.status:0;
   setCode(status);
   if([401,403,404].includes(status))setSnapshot(null);
   setError(status===400?"Le prix doit être un montant entier de 1 à 1 000 000 FCFA.":"Impossible de confirmer le plan commercial. Réessaie.");
  }finally{
   if(active.current===controller)active.current=null;
   if(!controller.signal.aborted)setBusy(false);
  }
 }
 useEffect(()=>{void run({action:"READ",releaseId});return()=>{active.current?.abort();active.current=null;};},[releaseId]);
 if(code===401)return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
 if(code===403)return <Link href="/artist-studio/access" className="underline">L’accès artiste doit être approuvé.</Link>;
 if(code===404)return <p>Ce projet n’est pas disponible pour ton compte.</p>;
 if(!snapshot)return error?<div><p role="alert">{error}</p><button type="button" className={btn} onClick={()=>void run({action:"READ",releaseId})}>Réessayer</button></div>
   :<p role="status">Chargement du plan commercial…</p>;

 const numeric=/^[0-9]{1,7}$/.test(amount)?Number(amount):0;
 const rows=[
  {label:"Prix de vente prévu",done:snapshot.mode==="PAID",empty:snapshot.mode==="NONE"?"Vente non prévue":"À définir"},
  {label:"Dossier de droits revu pour cette version",done:snapshot.metadataReviewed,empty:"À valider"},
  {label:"Droits de vente déclarés pour toutes les pistes",done:snapshot.saleRightsDeclared,empty:"À compléter"},
  {label:"Fichiers audio déposés",done:snapshot.audioDeposited,empty:"En attente"},
  {label:"Contrôle qualité audio",done:snapshot.audioChecked,empty:"En attente"},
 ];
 return <div className="space-y-5">
  <h2 className="text-xl font-semibold">{snapshot.title}</h2>
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  <form className="space-y-4 rounded-xl border border-current p-4" onSubmit={e=>{
   e.preventDefault();
   if(mode==="NONE")void run({action:"SAVE",releaseId,mode:"NONE"});
   else if(mode==="PAID"&&validAmount(numeric))void run({action:"SAVE",releaseId,mode:"PAID",amount:numeric});
  }}>
   <label className="grid gap-2">Mode prévu
    <select className={field} value={mode} disabled={busy} onChange={e=>setMode(e.target.value as CommerceSnapshot["mode"])}>
     <option value="UNDECIDED" disabled>À définir</option><option value="NONE">Pas de vente prévue</option><option value="PAID">Vente prévue</option>
    </select>
   </label>
   {mode==="PAID"&&<label className="grid gap-2">Prix prévu (FCFA)
    <input className={field} inputMode="numeric" pattern="[0-9]{1,7}" required value={amount}
     disabled={busy} onChange={e=>setAmount(e.target.value)}/>
   </label>}
   <button className={btn} type="submit" disabled={busy||mode==="UNDECIDED"||(mode==="PAID"&&!validAmount(numeric))}>Enregistrer le plan commercial</button>
  </form>
  <section aria-labelledby="ready-checks" className="space-y-3">
   <h2 id="ready-checks" className="text-xl font-semibold">Vérifications avant mise en vente</h2>
   <ul className="space-y-2">{rows.map(row=><li key={row.label}>{row.label} : <strong>{row.done?"Renseigné":row.empty}</strong></li>)}</ul>
   <p><strong>Ventes désactivées.</strong> Ces vérifications ne constituent pas une autorisation de publication.</p>
   <Link className="underline" href={"/artist-studio/workspace/reviews/"+encodeURIComponent(releaseId)}>Ouvrir le dossier de droits</Link>
  </section>
 </div>;
}
export function ReleaseCommercePage({releaseId}:{releaseId:string}){
 const account=useListenerAccount();
 return <main className="mx-auto max-w-3xl space-y-5 px-5 py-10">
  <Link className="underline" href="/artist-studio/workspace/account">Retour à mes sorties</Link>
  <h1 className="text-3xl font-bold">Prix prévu et préparation</h1>
  <p>Plan privé. Le prix n’est pas affiché dans le catalogue et aucun paiement ne peut être déclenché ici.</p>
  {account?.status==="authenticated"&&account.profile?.userId?<Plan key={account.profile.userId+":"+releaseId} releaseId={releaseId}/>
   :account?.status==="loading"?<p role="status">Vérification de la session…</p>
   :account?.status==="guest"?<Link className="underline" href="/login">Connecte-toi pour préparer cette sortie</Link>
   :<p>La préparation commerciale est indisponible dans cet environnement.</p>}
 </main>;
}
