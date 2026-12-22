"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {releaseCommerce,ReleaseCommerceApiError} from "../services/release-commerce-api";
import {type CommerceAction,type CommerceSnapshot} from "../services/release-commerce-contract";

import {estimateSale,PAYOUT_MIN_XAF,PRICING_XAF} from "../services/commerce-pricing-policy";

const field="rounded-xl border border-current bg-[#1b1b21] px-3 py-2 text-white";
const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
function Plan({releaseId}:{releaseId:string}){
 const [snapshot,setSnapshot]=useState<CommerceSnapshot|null>(null);
 const [mode,setMode]=useState<CommerceSnapshot["mode"]>("UNDECIDED");
 const [fee,setFee]=useState("0"),[tax,setTax]=useState("0");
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
    setSnapshot(result);setMode(result.mode);
    if(action.action==="SAVE")setNotice("Préparation commerciale enregistrée.");
   }
  }catch(e){
   if(controller.signal.aborted)return;
   const status=e instanceof ReleaseCommerceApiError?e.status:0;
   setCode(status);
   if([401,403,404].includes(status))setSnapshot(null);
   setError(status===400?"Le tarif a changé ou le projet a été modifié. Actualise le plan.":"Impossible de confirmer le plan commercial. Réessaie.");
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

 const integer=(v:string)=>/^(0|[1-9][0-9]{0,6})$/.test(v)?Number(v):NaN;
 const quote=estimateSale(snapshot.releaseType,integer(fee),integer(tax));
 const rows=[
  {label:"Prix de vente prévu",done:snapshot.mode==="PAID"&&!snapshot.priceNeedsConfirmation,empty:snapshot.priceNeedsConfirmation?"À reconfirmer":snapshot.mode==="NONE"?"Vente non prévue":"À définir"},
  {label:"Dossier de droits revu pour cette version",done:snapshot.metadataReviewed,empty:"À valider"},
  {label:"Droits de vente déclarés pour toutes les pistes",done:snapshot.saleRightsDeclared,empty:"À compléter"},
  {label:"Fichiers audio déposés",done:snapshot.audioDeposited,empty:"En attente"},
  {label:"Contrôle qualité audio",done:snapshot.audioChecked,empty:"En attente"},
 ];
 return <div className="space-y-5">
  <h2 className="text-xl font-semibold">{snapshot.title}</h2>
  {notice&&<p role="status">{notice}</p>}{error&&<div className="space-y-2"><p role="alert">{error}</p>
   <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"READ",releaseId})}>Actualiser le plan</button></div>}
  <form className="space-y-4 rounded-xl border border-current p-4" onSubmit={e=>{
   e.preventDefault();
   if(mode==="NONE")void run({action:"SAVE",releaseId,mode:"NONE"});
   else if(mode==="PAID")void run({action:"SAVE",releaseId,mode:"PAID",amount:snapshot.recommendedAmount});
  }}>
   <label className="grid gap-2">Mode prévu
    <select className={field} value={mode} disabled={busy} onChange={e=>setMode(e.target.value as CommerceSnapshot["mode"])}>
     <option value="UNDECIDED" disabled>À définir</option><option value="NONE">Pas de vente prévue</option><option value="PAID">Vente prévue</option>
    </select>
   </label>
   {snapshot.priceNeedsConfirmation&&<p role="status">Ancien plan : {snapshot.amount??"sans prix"} {snapshot.currency}. Reconfirme ton plan ; aucun montant n’a été converti automatiquement.</p>}
   <p>Grille de lancement provisoire : single {PRICING_XAF.SINGLE} F · EP {PRICING_XAF.EP} F · album {PRICING_XAF.ALBUM} F (XAF).</p>
   {mode==="PAID"&&<p>Prix prévu : <strong>{snapshot.recommendedAmount} FCFA (XAF)</strong></p>}
   <button className={btn} type="submit" disabled={busy||mode==="UNDECIDED"}>Enregistrer le plan commercial</button>
  </form>
  {mode==="PAID"&&<section className="space-y-3 rounded-xl border border-current p-4" aria-labelledby="commission-estimate">
   <h2 id="commission-estimate" className="text-xl font-semibold">Simulation par vente</h2>
   <p>Aucun revenu réel. Frais et taxes uniquement à titre d’exemple. La plateforme prend 20 % du montant net après ces coûts, arrondis au franc inférieur.</p>
   <label className="grid gap-1">Frais d’encaissement simulés (XAF)<input className={field} inputMode="numeric" value={fee} onChange={e=>setFee(e.target.value)}/></label>
   <label className="grid gap-1">Taxes sur la vente simulées (XAF)<input className={field} inputMode="numeric" value={tax} onChange={e=>setTax(e.target.value)}/></label>
   {quote?<dl className="grid gap-2 sm:grid-cols-2">
    <div><dt>Prix total</dt><dd>{quote.gross} F</dd></div>
    <div><dt>Montant net à répartir</dt><dd>{quote.net} F</dd></div>
    <div><dt>KÖDÖRÖ (20 %)</dt><dd>{quote.platform} F</dd></div>
    <div><dt>Artiste (solde net)</dt><dd>{quote.artist} F</dd></div>
   </dl>:<p role="alert">Saisis des francs entiers, sans dépasser le prix total.</p>}
   <p>Seuil proposé pour demander un versement : {PAYOUT_MIN_XAF} F disponibles. Versements et Mobile Money non activés.</p>
  </section>}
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
