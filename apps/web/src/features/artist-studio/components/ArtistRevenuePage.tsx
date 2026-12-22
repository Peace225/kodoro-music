"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {artistRevenue,RevenueError} from "../services/artist-revenue-api";
import type {RevenueItem,RevenueSnapshot} from "../services/artist-revenue-contract";

const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const format=(v:string|number|bigint)=>BigInt(v).toLocaleString("fr-FR")+" FCFA";
const labels={PENDING:"En attente",AVAILABLE:"Réglée",REVERSED:"Annulée / remboursée"} as const;
const kinds={SINGLE:"Single",EP:"EP",ALBUM:"Album"} as const;
const date=new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeZone:"Africa/Bangui"});

function RevenueStatement(){
 const [snapshot,setSnapshot]=useState<RevenueSnapshot|null>(null),[items,setItems]=useState<RevenueItem[]>([]);
 const [busy,setBusy]=useState(true),[problem,setProblem]=useState<number|null>(null);
 const active=useRef<AbortController|null>(null);
 async function load(before:string|null){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setProblem(null);
  try{
   const result=await artistRevenue(before,c.signal);
   if(c.signal.aborted)return;
   setSnapshot(result);setItems(old=>before===null?result.items:old.concat(result.items.filter(row=>!old.some(v=>v.id===row.id))));
  }catch(e){
   if(c.signal.aborted)return;
   const code=e instanceof RevenueError?e.status:503;
   setProblem(code);
   if([401,403,404].includes(code)){setSnapshot(null);setItems([]);}
  }finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void load(null);return()=>{active.current?.abort();active.current=null;};},[]);
 if(problem===401)return <Link className="underline" href="/login">Session expirée. Reconnecte-toi.</Link>;
 if(problem===403)return <Link className="underline" href="/artist-studio/access">L’accès artiste doit être approuvé.</Link>;
 return <div className="space-y-6">
  {problem!==null&&<div><p role="alert">Impossible de confirmer le relevé.</p><button className={btn} type="button" disabled={busy} onClick={()=>void load(null)}>Réessayer</button></div>}
  {busy&&<p role="status">Chargement des revenus…</p>}
  {snapshot&&<>
   <section className="grid gap-3 sm:grid-cols-3" aria-label="Revenus en FCFA XAF">
    {[["En attente de règlement",snapshot.pending],["Ventes réglées (avant tout versement)",snapshot.available],["Ventes annulées ou remboursées",snapshot.reversed]].map(([label,value])=>
     <div key={label} className="rounded-xl border border-current p-4"><p>{label}</p><strong className="block text-2xl">{format(value??"0")}</strong></div>)}
   </section>
   <section className="space-y-3 rounded-xl border border-current p-4">
    <h2 className="text-xl font-semibold">Seuil de versement : 5 000 FCFA</h2>
    <p>{snapshot.thresholdReached?"Seuil atteint sur les ventes réglées.":"Il reste "+format(BigInt(snapshot.threshold)-BigInt(snapshot.available))+" pour atteindre le seuil."}</p>
    <p>Les versements restent désactivés. Ce relevé n’est pas un solde retirable.</p>
    <Link href="/artist-studio/workspace/mobile-money" className="underline">Préparer mon compte Mobile Money</Link>
   </section>
   <section className="space-y-3" aria-label="Historique des ventes">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Historique des ventes</h2>
     <button className={btn} type="button" disabled={busy} onClick={()=>void load(null)}>Actualiser</button></div>
    {!items.length&&!busy&&<p className="rounded-xl border border-current p-4">Aucune vente confirmée.</p>}
    <ul className="space-y-3">{items.map(row=>
     <li key={row.id} className="space-y-2 rounded-xl border border-current p-4">
      <h3 className="text-lg font-semibold break-words">{row.title}</h3>
      <p>{kinds[row.releaseType]} · <time dateTime={row.confirmedAt}>{date.format(new Date(row.confirmedAt))}</time> · {labels[row.status]}</p>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
       <div><dt>Prix payé</dt><dd>{format(row.gross)}</dd></div>
       <div><dt>Frais d’encaissement</dt><dd>{format(row.fee)}</dd></div>
       <div><dt>Taxes sur la vente</dt><dd>{format(row.tax)}</dd></div>
       <div><dt>KÖDÖRÖ (commission)</dt><dd>{format(row.commission)}</dd></div>
       <div><dt>Part artiste {row.status==="REVERSED"?"avant annulation":""}</dt><dd className="font-semibold">{format(row.artistNet)}</dd></div>
      </dl>
     </li>)}</ul>
    {snapshot.nextCursor&&<button className={btn} type="button" disabled={busy} onClick={()=>void load(snapshot.nextCursor)}>Afficher la suite</button>}
   </section>
  </>}
 </div>;
}
export function ArtistRevenuePage(){
 const account=useListenerAccount();
 return <main className="mx-auto max-w-4xl space-y-5 px-5 py-10">
  <Link href="/artist-studio/workspace/account" className="underline">Retour au profil artiste</Link>
  <h1 className="text-3xl font-bold">Revenus artiste</h1>
  <p>Relevé privé en FCFA (XAF). Aucun revenu fictif, aucun crédit de solde ni demande de versement ici.</p>
  {account?.status==="authenticated"&&account.profile?.userId?<RevenueStatement key={account.profile.userId}/>:
   account?.status==="loading"?<p role="status">Vérification de la session…</p>:
   account?.status==="guest"?<Link href="/login" className="underline">Connecte-toi pour consulter tes revenus</Link>:
   <p>Le relevé est indisponible dans cet environnement.</p>}
 </main>;
}
