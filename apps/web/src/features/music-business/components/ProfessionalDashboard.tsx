"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {ShieldCheck,UserRound,ArrowRight,RefreshCw} from "lucide-react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {PROFESSIONS,COUNTRIES} from "@/features/auth/data/accountTypes";
import {professionalRequest,ProfessionalError} from "../services/professional-workspace-api";
import type {ProfessionalApplication,ProfessionalRequest,Profession} from "../services/professional-workspace-contract";
import styles from "./ProfessionalDashboard.module.css";
import {ProfessionalControlCenter} from "./ProfessionalControlCenter";
const label=(value:string)=>PROFESSIONS.find(p=>p[0]===value)?.[1]??value;
const reason={APPLICATION_ACCEPTED:"Demande approuvée",INCOMPLETE_APPLICATION:"Informations incomplètes",OTHER_REVIEW:"Vérification complémentaire nécessaire"} as const;
const empty={name:"",countryCode:"",profession:"PRODUCER" as Profession,biography:"",serviceSummary:""};
function Workspace({country}:{country:string}){
 const [app,setApp]=useState<ProfessionalApplication|null>(null),[form,setForm]=useState({...empty,countryCode:country});
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<number|null>(null),[notice,setNotice]=useState(""),[confirm,setConfirm]=useState(false);
 const active=useRef<AbortController|null>(null);
 async function run(input:ProfessionalRequest){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError(null);setNotice("");
  try{const result=await professionalRequest(input,c.signal);if(c.signal.aborted)return;const a=result.application;setApp(a);setReady(true);setConfirm(false);
   setForm(a?{name:a.name,countryCode:a.countryCode,profession:a.profession,biography:a.biography,serviceSummary:a.serviceSummary}:{...empty,countryCode:country});
   if(input.action!=="READ")setNotice(input.action==="SUBMIT"?"Demande enregistrée, en attente de validation.":input.action==="PROFILE"?"Profil privé mis à jour.":"Demande retirée.");
  }catch(e){if(c.signal.aborted)return;setError(e instanceof ProfessionalError?e.status:503);setApp(null);setReady(false);setConfirm(false);}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ"});return()=>{active.current?.abort();active.current=null;};},[]);
 if(error===401)return <div className={styles.panel}><p>Session expirée.</p><Link href="/login" className={styles.button}>Se reconnecter</Link></div>;
 if(!ready)return <section className={styles.panel}>{error!==null?<><p role="alert">Impossible de vérifier ton espace professionnel.</p><button className={styles.button} disabled={busy} onClick={()=>void run({action:"READ"})}>Réessayer</button></>:<p role="status">Vérification de ton accès…</p>}</section>;
 if(app?.status==="APPROVED")return <>{notice&&<p role="status" className={styles.panel}>{notice}</p>}<ProfessionalControlCenter application={app} profileBusy={busy} saveProfile={values=>run({action:"PROFILE",...values})} refreshAccess={()=>run({action:"READ"})}/></>;
 const pending=app?.status==="PENDING";
 return <div className={styles.grid}>
  <aside className={styles.sidebar}><strong>MUSIC BUSINESS</strong><a href="#professional-profile"><UserRound size={18}/>Mon profil</a><Link href="/business">Découvrir Music Business</Link><button type="button" className={styles.button} disabled={busy} onClick={()=>void run({action:"READ"})}><RefreshCw size={16}/>Actualiser</button></aside>
  <div className={styles.content} id="professional-profile">
   {notice&&<p role="status" className={styles.panel}>{notice}</p>}
   {app&&<section className={styles.hero}><div><span>{pending?"Demande en attente":"Demande refusée"}</span><h2>{app.name}</h2><p>{label(app.profession)} · {app.countryCode}</p>{app.reviewReason&&<p>{reason[app.reviewReason]}</p>}{pending&&<p>La validation du staff est nécessaire pour ouvrir ton dashboard.</p>}</div><ShieldCheck size={40}/></section>}
   {!pending&&<section className={styles.panel}><h2>{app?"Nouvelle demande":"Deviens professionnel de la musique"}</h2><p>Dépose ton profil métier. L’administration vérifiera ta demande avant de t’accorder l’accès.</p>
    <form className={styles.form} onSubmit={e=>{e.preventDefault();void run({action:"SUBMIT",...form,name:form.name.trim()});}}>
     <label>Nom professionnel<input required minLength={2} maxLength={120} value={form.name} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/></label>
     <label>Pays<select required value={form.countryCode} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,countryCode:e.target.value}))}><option value="">Choisir un pays</option>{COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}{form.countryCode&&!COUNTRIES.some(([code])=>code===form.countryCode)&&<option value={form.countryCode}>{form.countryCode}</option>}</select></label>
     <label>Métier<select value={form.profession} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,profession:e.target.value as Profession}))}>{PROFESSIONS.map(([code,name])=><option value={code} key={code}>{name}</option>)}</select></label>
     <label>Présentation<input value={form.biography} maxLength={500} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,biography:e.target.value}))}/></label>
     <label>Prestations proposées<input value={form.serviceSummary} maxLength={500} disabled={busy||confirm} onChange={e=>setForm(v=>({...v,serviceSummary:e.target.value}))}/></label>
     <button className={styles.primary} disabled={busy||confirm} type="submit">Envoyer la demande <ArrowRight size={16}/></button>
    </form></section>}
   {app&&<section className={styles.panel}>{confirm?<div className={styles.actions}><p>Confirmer le retrait de ta demande ?</p><button className={styles.button} disabled={busy} onClick={()=>void run({action:"WITHDRAW"})}>Confirmer le retrait</button><button className={styles.button} disabled={busy} onClick={()=>setConfirm(false)}>Annuler</button></div>:<button className={styles.button} disabled={busy} onClick={()=>setConfirm(true)}>Retirer la demande</button>}</section>}
  </div>
 </div>;
}
export function ProfessionalDashboard(){
 const account=useListenerAccount();
 return <main className={styles.root}><header><p>KÖDÖRÖ MUSIC · MUSIC BUSINESS</p><h1>Dashboard professionnel</h1><span>Valorise tes compétences et prépare tes prestations musicales.</span></header>
  {account?.status==="authenticated"&&account.profile?.userId?<Workspace key={account.profile.userId} country={account.profile.countryCode??""}/>:
   account?.status==="guest"?<section className={styles.panel}><h2>Ouvre ton espace professionnel</h2><p>Connecte-toi avec ton compte auditeur, puis demande la validation de ton profil métier.</p><div className={styles.actions}><Link href="/login" className={styles.primary}>Se connecter</Link><Link href="/register/phone" className={styles.button}>Créer un compte</Link></div></section>:
   account?.status==="loading"?<p role="status">Vérification de ta session…</p>:<p role="alert">L’espace professionnel est indisponible dans cet environnement.</p>}
 </main>;
}
