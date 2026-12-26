"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {BriefcaseBusiness,ShieldCheck,UserRound,ArrowRight,Handshake,Store,GraduationCap,RefreshCw} from "lucide-react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ORGANIZATION_TYPES,COUNTRIES} from "@/features/auth/data/accountTypes";
import {organizationRequest,OrganizationError} from "../services/organization-workspace-api";
import type {OrganizationApplication,OrganizationRequest,OrganizationCategory} from "../services/organization-workspace-contract";
import styles from "./OrganizationDashboard.module.css";
const label=(value:string)=>ORGANIZATION_TYPES.find(p=>p[0]===value)?.[1]??value;
const reason={APPLICATION_ACCEPTED:"Demande approuvée",INCOMPLETE_APPLICATION:"Informations incomplètes",OTHER_REVIEW:"Vérification complémentaire nécessaire"} as const;
const empty={name:"",countryCode:"",category:"RECORD_LABEL" as OrganizationCategory,biography:"",serviceSummary:""};
function Workspace({country}:{country:string}){
 const [app,setApp]=useState<OrganizationApplication|null>(null),[form,setForm]=useState({...empty,countryCode:country});
 const [authorized,setAuthorized]=useState(false);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<number|null>(null),[notice,setNotice]=useState(""),[confirm,setConfirm]=useState(false);
 const active=useRef<AbortController|null>(null);
 async function run(input:OrganizationRequest){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError(null);setNotice("");
  try{const result=await organizationRequest(input,c.signal);if(c.signal.aborted)return;const a=result.application;setApp(a);setReady(true);setConfirm(false);setAuthorized(false);
   setForm(a?{name:a.name,countryCode:a.countryCode,category:a.category,biography:a.biography,serviceSummary:a.serviceSummary}:{...empty,countryCode:country});
   if(input.action!=="READ")setNotice(input.action==="SUBMIT"?"Demande enregistrée, en attente de validation.":input.action==="PROFILE"?"Profil de la structure mis à jour.":"Demande retirée.");
  }catch(e){if(c.signal.aborted)return;setError(e instanceof OrganizationError?e.status:503);setApp(null);setReady(false);setConfirm(false);}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ"});return()=>{active.current?.abort();active.current=null;};},[]);
 if(error===401)return <div className={styles.panel}><p>Session expirée.</p><Link href="/login" className={styles.button}>Se reconnecter</Link></div>;
 if(!ready)return <section className={styles.panel}>{error!==null?<><p role="alert">Impossible de vérifier l’espace de ton organisation.</p><button className={styles.button} disabled={busy} onClick={()=>void run({action:"READ"})}>Réessayer</button></>:<p role="status">Vérification de ton accès…</p>}</section>;
 const approved=app?.status==="APPROVED",pending=app?.status==="PENDING";
 return <div className={styles.grid}>
  <aside className={styles.sidebar}><strong>MUSIC BUSINESS</strong><a href="#organization-profile"><UserRound size={18}/>Ma structure</a>{approved&&<a href="#organization-services"><BriefcaseBusiness size={18}/>Nos activités</a>}<Link href="/business">Découvrir Music Business</Link><button type="button" className={styles.button} disabled={busy} onClick={()=>void run({action:"READ"})}><RefreshCw size={16}/>Actualiser</button></aside>
  <div className={styles.content} id="organization-profile">
   {notice&&<p role="status" className={styles.panel}>{notice}</p>}
   {app&&<section className={styles.hero}><div><span>{approved?"Accès organisation approuvé":pending?"Demande en attente":"Demande refusée"}</span><h2>{app.name}</h2><p>{label(app.category)} · {app.countryCode}</p>{app.reviewReason&&<p>{reason[app.reviewReason]}</p>}{pending&&<p>La validation du staff est nécessaire pour ouvrir ton dashboard.</p>}</div><ShieldCheck size={40}/></section>}
   {!approved&&!pending&&<section className={styles.panel}><h2>{app?"Nouvelle demande":"Enregistre ton organisation"}</h2><p>Présente ton label, studio, agence ou institution. L’administration vérifie la demande et ton autorisation à représenter cette structure.</p>
    <form className={styles.form} onSubmit={e=>{e.preventDefault();if(!authorized)return;void run({action:"SUBMIT",...form,name:form.name.trim(),authorityConfirmed:true});}}>
     <label>Nom de l’organisation<input required minLength={2} maxLength={120} value={form.name} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/></label>
     <label>Pays<select required value={form.countryCode} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,countryCode:e.target.value}))}><option value="">Choisir un pays</option>{COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}{form.countryCode&&!COUNTRIES.some(([code])=>code===form.countryCode)&&<option value={form.countryCode}>{form.countryCode}</option>}</select></label>
     <label>Type de structure<select value={form.category} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,category:e.target.value as OrganizationCategory}))}>{ORGANIZATION_TYPES.map(([code,name])=><option value={code} key={code}>{name}</option>)}</select></label>
     <label>Présentation<input value={form.biography} maxLength={500} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,biography:e.target.value}))}/></label>
     <label>Activités et prestations<input value={form.serviceSummary} maxLength={500} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,serviceSummary:e.target.value}))}/></label>
     <label className={styles.attestation}><input type="checkbox" required checked={authorized} disabled={busy||confirm} onChange={e=>setAuthorized(e.target.checked)}/>Je confirme être autorisé à représenter cette organisation.</label>
     <button className={styles.primary} disabled={busy||confirm||!authorized} type="submit">Envoyer la demande <ArrowRight size={16}/></button>
    </form></section>}
   {app&&!approved&&<section className={styles.panel}>{confirm?<div className={styles.actions}><p>Confirmer le retrait de ta demande ?</p><button className={styles.button} disabled={busy} onClick={()=>void run({action:"WITHDRAW"})}>Confirmer le retrait</button><button className={styles.button} disabled={busy} onClick={()=>setConfirm(false)}>Annuler</button></div>:<button className={styles.button} disabled={busy} onClick={()=>setConfirm(true)}>Retirer la demande</button>}</section>}
   {approved&&<><section className={styles.panel} id="organization-services"><h2>Profil de la structure et ses activités</h2><p>Les informations restent privées. L’approbation ne certifie pas le statut juridique et n’accorde aucun droit sur les artistes. Pour cette version, seul le compte déposant gère la structure.</p>
    <form className={styles.form} onSubmit={e=>{e.preventDefault();void run({action:"PROFILE",biography:form.biography,serviceSummary:form.serviceSummary});}}>
     <label>Présentation<input value={form.biography} maxLength={500} disabled={busy} onChange={e=>setForm(v=>({...v,biography:e.target.value}))}/></label>
     <label>Activités et prestations<input value={form.serviceSummary} maxLength={500} disabled={busy} onChange={e=>setForm(v=>({...v,serviceSummary:e.target.value}))}/></label>
     <button className={styles.primary} type="submit" disabled={busy||(form.biography===app.biography&&form.serviceSummary===app.serviceSummary)}>Enregistrer la structure</button>
    </form></section>
    <section className={styles.cards} aria-label="Services en préparation">
     {[{icon:Handshake,title:"Collaborations",text:"Gestion des collaborations et mandats"},{icon:Store,title:"Équipe & accès",text:"Invitations et permissions des collaborateurs"},{icon:GraduationCap,title:"Catalogue & événements",text:"Gestion éditoriale et projets culturels"}].map(({icon:Icon,title,text})=><article key={title} className={styles.panel}><Icon size={24}/><h3>{title}</h3><p>{text}</p><small>En préparation · non activé</small></article>)}
    </section></>}
  </div>
 </div>;
}
export function OrganizationDashboard(){
 const account=useListenerAccount();
 return <main className={styles.root}><header><p>KÖDÖRÖ MUSIC · MUSIC BUSINESS</p><h1>Dashboard organisation</h1><span>Pilote ton label, studio, agence ou institution dans un espace privé.</span></header>
  {account?.status==="authenticated"&&account.profile?.userId?<Workspace key={account.profile.userId} country={account.profile.countryCode??""}/>:
   account?.status==="guest"?<section className={styles.panel}><h2>Ouvre l’espace de ton organisation</h2><p>Connecte-toi avec ton compte auditeur, puis soumets une demande de représentation de ta structure.</p><div className={styles.actions}><Link href="/login" className={styles.primary}>Se connecter</Link><Link href="/register/phone" className={styles.button}>Créer un compte</Link></div></section>:
   account?.status==="loading"?<p role="status">Vérification de ta session…</p>:<p role="alert">L’espace organisation est indisponible dans cet environnement.</p>}
 </main>;
}
