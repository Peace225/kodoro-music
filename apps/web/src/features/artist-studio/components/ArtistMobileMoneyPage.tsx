"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {artistMobileMoney,MobileMoneyError} from "../services/artist-mobile-money-api";
import {validRcaPhone,type MobileMoneyAction,type MobileMoneySnapshot} from "../services/artist-mobile-money-contract";

const field="rounded-xl border border-current bg-[#1b1b21] px-3 py-2 text-white";
const btn="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
function Destination(){
 const [snapshot,setSnapshot]=useState<MobileMoneySnapshot|null>(null);
 const [digits,setDigits]=useState("");
 const [attested,setAttested]=useState(false);
 const [remove,setRemove]=useState(false);
 const [busy,setBusy]=useState(true),[problem,setProblem]=useState<number|null>(null),[notice,setNotice]=useState("");
 const active=useRef<AbortController|null>(null);
 async function run(action:MobileMoneyAction){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setProblem(null);setNotice("");
  try{
   const result=await artistMobileMoney(action,c.signal);
   if(c.signal.aborted)return;
   setSnapshot(result);setDigits("");setAttested(false);setRemove(false);
   if(action.action==="SAVE")setNotice("Numéro préparé. Vérification non effectuée.");
   if(action.action==="REMOVE")setNotice("Numéro retiré.");
  }catch(error){
   if(c.signal.aborted)return;
   const status=error instanceof MobileMoneyError?error.status:503;
   setProblem(status);
   if([401,403,409].includes(status)){setSnapshot(null);setDigits("");setAttested(false);setRemove(false);}
  }finally{
   if(active.current===c)active.current=null;
   if(!c.signal.aborted)setBusy(false);
  }
 }
 useEffect(()=>{void run({action:"READ"});return()=>{active.current?.abort();active.current=null;};},[]);
 if(problem===401)return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
 if(problem===403)return <Link href="/artist-studio/access" className="underline">L’accès artiste doit être approuvé.</Link>;
 return <div className="space-y-5">
  {notice&&<p role="status">{notice}</p>}
  {problem!==null&&<div><p role="alert">{problem===409?"Ton compte a été modifié ailleurs. Recharge le bénéficiaire.":"Impossible de confirmer l’opération."}</p>
   <button type="button" className={btn} disabled={busy} onClick={()=>void run({action:"READ"})}>Actualiser</button></div>}
  {busy&&<p role="status">Chargement…</p>}
  {snapshot&&<>
   <section className="space-y-3 rounded-xl border border-current p-4">
    <h2 className="text-xl font-semibold">Compte de versement</h2>
    {snapshot.status==="NONE"?<p>Aucun numéro préparé.</p>:<>
     <p>Orange Money RCA · <strong>{snapshot.maskedPhone}</strong></p>
     <p>État : <strong>Non vérifié</strong></p>
     {!remove?<button type="button" className={btn} disabled={busy} onClick={()=>setRemove(true)}>Retirer ce numéro</button>:
      <div role="group" aria-label="Confirmer le retrait" className="flex gap-2">
       <button type="button" className={btn} disabled={busy} onClick={()=>{if(snapshot.version)void run({action:"REMOVE",expectedVersion:snapshot.version});}}>Confirmer le retrait</button>
       <button type="button" className={btn} disabled={busy} onClick={()=>setRemove(false)}>Annuler</button>
      </div>}
    </>}
   </section>
   <form className="space-y-4 rounded-xl border border-current p-4" onSubmit={e=>{
    e.preventDefault();
    const phoneE164="+236"+digits;
    if(attested&&validRcaPhone(phoneE164))void run({action:"SAVE",provider:"ORANGE_MONEY_RCA",phoneE164,ownerAttested:true,expectedVersion:snapshot.version});
   }}>
    <h2 className="text-xl font-semibold">{snapshot.status==="NONE"?"Préparer un numéro":"Remplacer le numéro"}</h2>
    <p>Orange Money Centrafrique · XAF. Utilise uniquement un numéro de test dans cet environnement local.</p>
    <div className="grid gap-2"><label htmlFor="artist-payout-number">Numéro Orange Money (8 chiffres)</label>
     <span className="flex items-center gap-2"><strong>+236</strong><input id="artist-payout-number" type="tel" inputMode="numeric" autoComplete="off" className={field}
      pattern="[0-9]{8}" maxLength={8} required disabled={busy} value={digits} onChange={e=>setDigits(e.target.value)}/></span>
    </div>
    <label className="flex gap-2"><input type="checkbox" checked={attested} disabled={busy} onChange={e=>setAttested(e.target.checked)}/>
     J’atteste que je suis le titulaire du compte ou le bénéficiaire autorisé.</label>
    <p className="text-sm">Aucun code PIN, code OTP ou mot de passe Mobile Money ne sera demandé par KÖDÖRÖ ici.</p>
    <button type="submit" className={btn} disabled={busy||!attested||!validRcaPhone("+236"+digits)}>Enregistrer en privé</button>
   </form>
  </>}
 </div>;
}
export function ArtistMobileMoneyPage(){
 const account=useListenerAccount();
 return <main className="mx-auto max-w-3xl space-y-5 px-5 py-10">
  <Link href="/artist-studio/workspace/account" className="underline">Retour au profil artiste</Link>
  <h1 className="text-3xl font-bold">Mobile Money artiste</h1>
  <p>Le compte de versement reste distinct de ton numéro de connexion. Les ventes et les versements ne sont pas activés ; aucun prestataire n’a vérifié le bénéficiaire.</p>
  {account?.status==="authenticated"&&account.profile?.userId?<Destination key={account.profile.userId}/>:
   account?.status==="loading"?<p role="status">Vérification de la session…</p>:
   account?.status==="guest"?<Link href="/login" className="underline">Connecte-toi pour préparer ton compte</Link>:
   <p>Ce service est indisponible dans cet environnement.</p>}
 </main>;
}
