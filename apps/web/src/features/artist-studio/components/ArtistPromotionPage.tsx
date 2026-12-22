"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {artistPromotion,PromotionError} from "../services/artist-promotion-api";
import type {PromotionAction,PromotionSnapshot,PromotionService} from "../services/artist-promotion-contract";

const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const info:Record<PromotionService,{name:string;description:string}>={
 ASSISTED_PUBLICATION:{name:"Publication assistée",description:"Préparation d’une publication par KÖDÖRÖ MUSIC OFFICIEL, avec ton nom d’artiste. L’accord de publication et les droits seront vérifiés séparément."},
 BOOST_7D:{name:"Boost de visibilité",description:"Demande de mise en avant pendant 7 jours, sans nombre garanti d’écoutes ou de ventes."},
 CAMPAIGN_30D:{name:"Campagne promotionnelle",description:"Demande de promotion pendant 30 jours, sans résultat commercial garanti."},
};
const fcfa=(n:number)=>n.toLocaleString("fr-FR")+" FCFA";
function ProjectPromotion({releaseId}:{releaseId:string}){
 const [snapshot,setSnapshot]=useState<PromotionSnapshot|null>(null),[busy,setBusy]=useState(true);
 const [error,setError]=useState<number|null>(null),[notice,setNotice]=useState("");
 const [cancel,setCancel]=useState<string|null>(null);
 const active=useRef<AbortController|null>(null);
 async function run(action:PromotionAction){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError(null);setNotice("");
  try{
   const value=await artistPromotion(action,c.signal);if(c.signal.aborted)return;
   setSnapshot(value);setCancel(null);
   if(action.action==="REQUEST")setNotice("Demande enregistrée en privé. Aucun débit.");
   if(action.action==="CANCEL")setNotice("Demande annulée. Aucun débit n’a été effectué.");
  }catch(e){
   if(c.signal.aborted)return;
   const code=e instanceof PromotionError?e.status:503;
   setError(code);
   if([401,403,404].includes(code)){setSnapshot(null);setCancel(null);}
  }finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ",releaseId});return()=>{active.current?.abort();active.current=null;};},[releaseId]);
 if(error===401)return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
 if(error===403)return <Link href="/artist-studio/access" className="underline">L’accès artiste doit être approuvé.</Link>;
 if(error===404)return <p>Projet indisponible pour ton compte.</p>;
 return <div className="space-y-5">
  {busy&&<p role="status">Chargement…</p>}
  {notice&&<p role="status">{notice}</p>}
  {error!==null&&<div><p role="alert">{error===409?"Le tarif ou l’état de la demande a changé. Actualise avant de confirmer.":"Impossible de confirmer la demande."}</p>
   <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"READ",releaseId})}>Actualiser</button></div>}
  {snapshot&&<>
   <h2 className="text-xl font-semibold">{snapshot.title}</h2>
   <div className="grid gap-3 sm:grid-cols-2">{snapshot.items.map(row=><section key={row.service} className="space-y-3 rounded-xl border border-current p-4">
    <h3 className="text-lg font-semibold">{info[row.service].name}</h3>
    <p className="font-bold">{fcfa(row.amount)}</p>
    {row.requestId&&row.currentAmount!==row.amount&&<p className="text-sm">Tarif de ta demande conservé. Nouveau tarif : {fcfa(row.currentAmount)}.</p>}
    <p>{info[row.service].description}</p>
    {row.requestId?<>
     <p>{row.reviewState==="ACCEPTED"?"Demande retenue par KÖDÖRÖ (non payée, non activée).":
      row.reviewState==="DECLINED"?"Demande non retenue.":"Demande en attente (non payée, non activée)."}</p>
     {row.reviewNote&&<p className="text-sm">Réponse administrative : {row.reviewNote}</p>}
     {cancel===row.requestId?<div className="flex gap-2">
      <button type="button" className={btn} disabled={busy} onClick={()=>{if(row.requestId)void run({action:"CANCEL",releaseId,requestId:row.requestId});}}>Confirmer l’annulation</button>
      <button type="button" className={btn} disabled={busy} onClick={()=>setCancel(null)}>Retour</button>
     </div>:<button type="button" className={btn} disabled={busy} onClick={()=>setCancel(row.requestId)}>Annuler {info[row.service].name}</button>}
    </>:<button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"REQUEST",releaseId,service:row.service,tariffRevision:row.tariffRevision})}>Demander {info[row.service].name}</button>}
   </section>)}</div>
   <section className="space-y-2 rounded-xl border border-current p-4">
    <h3 className="text-lg font-semibold">Sponsoring officiel · Gratuit pour les artistes sélectionnés</h3>
    <p>Le sponsoring est décidé par l’administration KÖDÖRÖ, sans frais pour l’artiste choisi. Il ne transfère pas les droits musicaux.</p>
    {snapshot.sponsorship==="PREPARED"&&<p role="status">Sponsoring sélectionné en privé · 0 FCFA. La campagne n’est pas encore activée.</p>}
   </section>
   {snapshot.officialPublication!=="NONE"&&<section className="space-y-2 rounded-xl border border-current p-4">
    <h3 className="text-lg font-semibold">Publication officielle préparée</h3>
    <p>Publié par : <strong>{snapshot.publisherLabel}</strong> (prévu uniquement).</p>
    <p>{snapshot.officialPublication==="RECHECK_REQUIRED"?"Le dossier de droits a changé. Une nouvelle vérification est nécessaire.":"Attribution prévue en privé. Le nom de l’artiste reste celui de l’interprète."}</p>
    <p>Aucune mise en ligne n’a été effectuée.</p>
   </section>}
   <p>La publication autonome reste gratuite. Aucun service n’est facturé ou activé dans cet environnement.</p>
  </>}
 </div>;
}
export function ArtistPromotionPage({releaseId}:{releaseId:string}){
 const account=useListenerAccount();
 return <main className="mx-auto max-w-4xl space-y-5 px-5 py-10">
  <Link href="/artist-studio/workspace/account" className="underline">Retour à mes sorties</Link>
  <h1 className="text-3xl font-bold">Promotion de ma sortie</h1>
  <p>Services facultatifs en FCFA (XAF) ; la demande est distincte de la commission sur la vente des morceaux. Aucune publication officielle n’est autorisée par ce formulaire.</p>
  {account?.status==="authenticated"&&account.profile?.userId?<ProjectPromotion key={account.profile.userId+":"+releaseId} releaseId={releaseId}/>:
   account?.status==="loading"?<p role="status">Vérification de la session…</p>:
   account?.status==="guest"?<Link href="/login" className="underline">Connecte-toi pour préparer ta promotion</Link>:
   <p>Les services sont indisponibles dans cet environnement.</p>}
 </main>;
}
