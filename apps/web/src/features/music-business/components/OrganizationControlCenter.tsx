"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {type LucideIcon,LayoutDashboard,UserRound,BriefcaseBusiness,FolderKanban,Handshake,UsersRound,Music2,CalendarRange,Building2,Wallet,GraduationCap,Settings,ArrowRight,RefreshCw,Plus,ShieldCheck,Trash2,Pencil,CalendarDays,Menu,X} from "lucide-react";
import type {OrganizationApplication} from "../services/organization-workspace-contract";
import {organizationBusinessRequest,OrganizationBusinessError} from "../services/organization-business-api";
import {marketCurrency,parseOrganizationBusinessRequest,type BusinessRequest,type BusinessSnapshot,type Entry,type EntryKind,type EntryStatus,type EntryFields} from "../services/organization-business-contract";
import styles from "./OrganizationControlCenter.module.css";
import {ORGANIZATION_TYPES} from "@/features/auth/data/accountTypes";

type Tab="overview"|"profile"|EntryKind|"finance"|"academy"|"settings";
const navigation:ReadonlyArray<{group:string;items:ReadonlyArray<{id:Tab;label:string;icon:LucideIcon}>}>=[
 {group:"PILOTAGE",items:[{id:"overview",label:"Vue d’ensemble",icon:LayoutDashboard},{id:"profile",label:"Ma structure",icon:Building2}]},
 {group:"GESTION DE LA STRUCTURE",items:[{id:"TEAM",label:"Équipe (registre)",icon:UsersRound},{id:"ROSTER",label:"Artistes & mandats",icon:UserRound},{id:"CATALOG",label:"Projets catalogue",icon:Music2},{id:"SERVICE",label:"Prestations & tarifs",icon:BriefcaseBusiness},{id:"EVENT",label:"Événements",icon:CalendarRange},{id:"PARTNERSHIP",label:"Partenariats",icon:Handshake}]},
 {group:"RESSOURCES",items:[{id:"finance",label:"Finances",icon:Wallet},{id:"academy",label:"Formation",icon:GraduationCap},{id:"settings",label:"Paramètres",icon:Settings}]}
];
const sections={
 TEAM:{title:"Équipe (registre privé)",one:"membre",add:"Ajouter une fiche membre",description:"Organise les rôles et tâches envisagés dans ta structure. Ces fiches ne créent ni compte, ni invitation, ni permission.",icon:UsersRound},
 ROSTER:{title:"Artistes & mandats",one:"artiste",add:"Ajouter une fiche artiste",description:"Prépare le suivi d’artistes et de mandats en privé, sans rattachement réel, accès aux catalogues ou transfert de droits.",icon:UserRound},
 CATALOG:{title:"Projets catalogue",one:"projet",add:"Ajouter un projet catalogue",description:"Prépare les sorties et projets éditoriaux de ta structure. Aucun dépôt audio, aucune publication automatique ou propriété d’œuvre.",icon:Music2},
 SERVICE:{title:"Prestations & tarifs",one:"prestation",add:"Ajouter une prestation",description:"Prépare des offres privées et tarifs indicatifs adaptés au pays. Aucune vente ni réservation.",icon:BriefcaseBusiness},
 EVENT:{title:"Événements",one:"événement",add:"Ajouter un événement",description:"Planifie tes événements et actions culturelles. Aucune billetterie ni réservation active.",icon:CalendarRange},
 PARTNERSHIP:{title:"Partenariats",one:"partenariat",add:"Ajouter un partenariat",description:"Prépare ton carnet de partenariats et projets de coopération. Aucun message ni contrat n’est envoyé.",icon:Handshake}
} as const;
const states:Record<EntryStatus,string>={DRAFT:"Brouillon",WORKING:"En préparation",DONE:"Terminé / prêt",ARCHIVED:"Archivé"};
const statusLabel=(kind:EntryKind,status:EntryStatus)=>kind==="SERVICE"&&status==="DONE"?"Prêt (privé)":states[status];
const kinds=Object.keys(sections) as EntryKind[];
const isKind=(v:Tab):v is EntryKind=>kinds.includes(v as EntryKind);
const pricing=(row:Entry)=>row.priceMode==="FIXED"?new Intl.NumberFormat("fr-FR").format(row.amount??0)+" FCFA "+row.currency:row.priceMode==="FREE"?"Gratuit":"Sur devis";
type Form={title:string;description:string;status:EntryStatus;priceMode:"QUOTE"|"FREE"|"FIXED";amount:string};
const emptyForm:Form={title:"",description:"",status:"DRAFT",priceMode:"QUOTE",amount:""};
function EntryPanel({kind,entries,country,busy,send}:{kind:EntryKind;entries:Entry[];country:string;busy:boolean;send:(req:BusinessRequest)=>Promise<boolean>}){
 const detail=sections[kind],market=marketCurrency(country);
 const [form,setForm]=useState<Form>(emptyForm),[edit,setEdit]=useState<Entry|null>(null),[remove,setRemove]=useState<Entry|null>(null),[problem,setProblem]=useState(""),[show,setShow]=useState(false);
 function reset(){setForm(emptyForm);setEdit(null);setShow(false);setProblem("");}
 function open(row?:Entry){
  setEdit(row??null);setForm(row?{title:row.title,description:row.description,status:row.status,priceMode:row.priceMode??"QUOTE",amount:String(row.amount??"")}:emptyForm);setShow(true);setProblem("");
 }
 async function save(){
  if(busy)return;
  const fields:EntryFields={kind,title:form.title.trim(),description:form.description,status:form.status,priceMode:kind==="SERVICE"?form.priceMode:null,amount:kind==="SERVICE"&&form.priceMode==="FIXED"?Number(form.amount):null,currency:kind==="SERVICE"&&form.priceMode==="FIXED"?market:null};
  const request=parseOrganizationBusinessRequest(edit?{action:"UPDATE",id:edit.id,version:edit.version,...fields}:{action:"CREATE",...fields});
  if(!request){setProblem("Vérifie le titre, les informations ou le tarif entier.");return;}
  if(await send(request))reset();
 }
 return <section className={styles.panel} aria-labelledby="business-entry-title">
  <header className={styles.sectionHead}><div><h2 id="business-entry-title">{detail.title}</h2><p>{detail.description}</p></div><button type="button" className={styles.primary} disabled={busy||entries.length>=50} onClick={()=>open()}><Plus size={17}/>{detail.add}</button></header>
  <p className={styles.eyebrow}>{entries.length} / 50 fiches privées</p>
  {show&&<form className={styles.form} onSubmit={e=>{e.preventDefault();void save();}}>
   <h3>{edit?"Modifier la fiche":"Nouvelle fiche"}</h3>
   <label>{kind==="TEAM"||kind==="ROSTER"?"Nom ou alias (privé)":"Titre"}<input value={form.title} required minLength={2} maxLength={120} disabled={busy} onChange={e=>setForm(v=>({...v,title:e.target.value}))}/></label>
   {(kind==="TEAM"||kind==="ROSTER")&&<p>Ne saisis pas de numéro, pièce d’identité ni document personnel. Cette fiche reste un repère interne.</p>}
   <label>Description / notes<input value={form.description} maxLength={800} disabled={busy} onChange={e=>setForm(v=>({...v,description:e.target.value}))}/></label>
   <label>Statut<select value={form.status} disabled={busy} onChange={e=>setForm(v=>({...v,status:e.target.value as EntryStatus}))}>{Object.keys(states).map(k=><option key={k} value={k}>{statusLabel(kind,k as EntryStatus)}</option>)}</select></label>
   {kind==="SERVICE"&&<><label>Tarification<select value={form.priceMode} disabled={busy} onChange={e=>setForm(v=>({...v,priceMode:e.target.value as Form["priceMode"]}))}><option value="QUOTE">Sur devis</option><option value="FREE">Gratuit</option>{market&&<option value="FIXED">Tarif fixe ({market})</option>}</select></label>
    {form.priceMode==="FIXED"&&<label>Prix indicatif en FCFA {market}<input type="number" inputMode="numeric" min={1} max={10000000} step={1} required value={form.amount} disabled={busy} onChange={e=>setForm(v=>({...v,amount:e.target.value}))}/></label>}</>}
   {problem&&<p role="alert">{problem}</p>}
   <div className={styles.actions}><button type="submit" className={styles.primary} disabled={busy}>Enregistrer la fiche</button><button type="button" className={styles.secondary} disabled={busy} onClick={reset}>Annuler</button></div>
  </form>}
  {entries.length===0?<div className={styles.empty}><detail.icon size={36} aria-hidden="true"/><h3>Aucune fiche enregistrée</h3><p>Commence par créer une fiche privée pour organiser cette rubrique.</p></div>:<ul className={styles.entries}>{entries.map(row=><li key={row.id}>
   <div className={styles.entryText}><span className={styles.chip}>{statusLabel(kind,row.status)}</span><h3>{row.title}</h3>{row.description&&<p>{row.description}</p>}{kind==="SERVICE"&&<strong>{pricing(row)} · indicatif</strong>}<small><CalendarDays size={14}/> Modifié le {new Date(row.updatedAt).toLocaleDateString("fr-FR",{timeZone:"UTC"})}</small></div>
   {remove?.id===row.id?<div role="group" aria-label={"Confirmer la suppression de "+row.title} className={styles.actions}><span>Supprimer définitivement cette fiche privée ?</span><button className={styles.danger} disabled={busy} onClick={async()=>{if(await send({action:"DELETE",id:row.id,version:row.version,confirm:true}))setRemove(null);}}>Confirmer la suppression</button><button className={styles.secondary} disabled={busy} onClick={()=>setRemove(null)}>Annuler</button></div>:<div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={()=>open(row)} aria-label={"Modifier "+row.title}><Pencil size={16}/>Modifier</button><button type="button" className={styles.secondary} disabled={busy} onClick={()=>setRemove(row)} aria-label={"Supprimer "+row.title}><Trash2 size={16}/></button></div>}
  </li>)}</ul>}
 </section>;
}

function ProfilePanel({application,busy,save}:{application:OrganizationApplication;busy:boolean;save:(values:{biography:string;serviceSummary:string})=>Promise<void>}){
 const [biography,setBiography]=useState(application.biography),[serviceSummary,setServiceSummary]=useState(application.serviceSummary);
 useEffect(()=>{setBiography(application.biography);setServiceSummary(application.serviceSummary);},[application.biography,application.serviceSummary]);
 return <section className={styles.panel}><h2>Profil de la structure</h2><p>Le nom, le pays et le type de structure sont validés pour cet espace. Seul le compte déclarant y accède. La validation interne ne certifie pas le statut juridique ni les droits des artistes.</p>
  <dl className={styles.info}><div><dt>Nom de la structure</dt><dd>{application.name}</dd></div><div><dt>Type de structure</dt><dd>{ORGANIZATION_TYPES.find(p=>p[0]===application.category)?.[1]}</dd></div><div><dt>Pays</dt><dd>{application.countryCode}</dd></div></dl>
  <form className={styles.form} onSubmit={e=>{e.preventDefault();void save({biography,serviceSummary});}}><label>Présentation<input value={biography} maxLength={500} disabled={busy} onChange={e=>setBiography(e.target.value)}/></label><label>Activités et prestations<input value={serviceSummary} maxLength={500} disabled={busy} onChange={e=>setServiceSummary(e.target.value)}/></label><button className={styles.primary} type="submit" disabled={busy||(biography===application.biography&&serviceSummary===application.serviceSummary)}>Enregistrer la structure</button></form>
 </section>;
}
export function OrganizationControlCenter({application,profileBusy,saveProfile,refreshAccess}:{application:OrganizationApplication;profileBusy:boolean;saveProfile:(values:{biography:string;serviceSummary:string})=>Promise<void>;refreshAccess:()=>Promise<void>}){
 const [tab,setTab]=useState<Tab>("overview"),[open,setOpen]=useState(false),[snapshot,setSnapshot]=useState<BusinessSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[blocked,setBlocked]=useState(false),[notice,setNotice]=useState("");
 const request=useRef<AbortController|null>(null);
 async function run(input:BusinessRequest):Promise<boolean>{
  if(request.current)return false;const c=new AbortController();request.current=c;setBusy(true);setError("");setNotice("");
  try{const result=await organizationBusinessRequest(input,c.signal);if(c.signal.aborted)return false;
   if(result.countryCode!==application.countryCode)throw new OrganizationBusinessError(502);
   setSnapshot(result);setBlocked(false);if(input.action!=="READ")setNotice(input.action==="DELETE"?"Fiche supprimée.":"Fiche enregistrée en privé.");return true;
  }catch(e){if(c.signal.aborted)return false;if(!(e instanceof OrganizationBusinessError&&[400,409].includes(e.status)))setSnapshot(null);if(e instanceof OrganizationBusinessError&&[401,403].includes(e.status)){setBlocked(true);setError("Accès organisation non confirmé.");}else setError(e instanceof OrganizationBusinessError&&e.status===409?"La fiche a changé ou la limite est atteinte. Actualise ton espace.":"Les données de ton activité sont indisponibles.");return false;}
  finally{if(request.current===c)request.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ"});return()=>{request.current?.abort();request.current=null;};},[]);
 function choose(next:Tab){setTab(next);setOpen(false);}
 if(blocked)return <section className={styles.panel}><p role="alert">{error}</p><Link href="/login" className={styles.primary}>Reconnecte-toi</Link><button className={styles.secondary} disabled={profileBusy} onClick={async()=>{await refreshAccess();await run({action:"READ"});}}>Vérifier mon accès</button></section>;
 return <div className={styles.layout}>
  <button type="button" className={styles.mobileNav} aria-expanded={open} aria-controls="pro-navigation" onClick={()=>setOpen(!open)}>{open?<X size={20}/>:<Menu size={20}/>} Menu organisation</button>
  <nav id="pro-navigation" aria-label="Navigation organisation" className={styles.nav+" "+(open?styles.navOpen:"")}>
   <div className={styles.navBrand}><div className={styles.avatar}><UserRound size={24}/></div><div><strong>{application.name}</strong><small>Compte organisation</small></div></div>
   {navigation.map(group=><section key={group.group}><p>{group.group}</p>{group.items.map(({id,label,icon:Icon})=><button key={id} type="button" aria-current={tab===id?"page":undefined} className={tab===id?styles.navActive:styles.navButton} onClick={()=>choose(id)}><Icon size={19} aria-hidden="true"/>{label}{tab===id&&<ArrowRight size={15} aria-hidden="true"/>}</button>)}</section>)}
   <Link href="/business" className={styles.navButton}><ArrowRight size={18}/>Music Business</Link>
  </nav>
  <div className={styles.content}>
   <header className={styles.hero}><div><span className={styles.badge}><ShieldCheck size={16}/>Profil approuvé</span><h2>{tab==="overview"?"Bienvenue, "+application.name:navigation.flatMap(g=>g.items).find(x=>x.id===tab)?.label}</h2><p>{ORGANIZATION_TYPES.find(p=>p[0]===application.category)?.[1]} · {application.countryCode} · Structure privée</p></div><button className={styles.secondary} type="button" disabled={busy} onClick={()=>void run({action:"READ"})}><RefreshCw size={18}/>Actualiser</button></header>
   {notice&&<p role="status" className={styles.notice}>{notice}</p>}{error&&<p role="alert" className={styles.notice}>{error} <button type="button" className={styles.secondary} disabled={busy} onClick={()=>void run({action:"READ"})}>Réessayer</button></p>}
   {tab==="overview"&&<><section className={styles.metrics} aria-label="Indicateurs privés">{kinds.map(kind=>{const item=sections[kind];return <button className={styles.metric} type="button" key={kind} onClick={()=>choose(kind)}><item.icon size={23}/><span>{item.title}</span><strong>{snapshot?snapshot.entries.filter(x=>x.kind===kind).length:"—"}</strong><small>Fiches privées</small></button>;})}</section>
    <section className={styles.panel}><h2>Plan de gestion de la structure</h2><p>Organise ton équipe, ton catalogue en préparation, tes événements, tes prestations et tes partenariats. Les fiches restent privées.</p><div className={styles.quick}>{kinds.map(kind=><button className={styles.secondary} key={kind} onClick={()=>choose(kind)}><Plus size={16}/>{sections[kind].add}</button>)}</div></section>
    <section className={styles.panel}><h2>Activité récente</h2>{snapshot?(snapshot.entries.length>0?<ul className={styles.entries}>{snapshot.entries.slice(0,5).map(e=><li key={e.id}><div><strong>{e.title}</strong><p>{sections[e.kind].title} · {statusLabel(e.kind,e.status)}</p></div><button className={styles.secondary} onClick={()=>choose(e.kind)}>Ouvrir</button></li>)}</ul>:<p>Aucune activité enregistrée.</p>):<p role="status">{busy?"Chargement…":"Activité indisponible."}</p>}</section></>}
   {tab==="profile"&&<ProfilePanel application={application} busy={profileBusy} save={saveProfile}/>}
   {isKind(tab)&&(snapshot?<EntryPanel key={tab} kind={tab} entries={snapshot.entries.filter(x=>x.kind===tab)} country={application.countryCode} busy={busy} send={run}/>:<section className={styles.panel}><h2>{sections[tab].title}</h2><p role="status">{busy?"Chargement des données…":"Données indisponibles. Actualise ton espace."}</p></section>)}
   {tab==="finance"&&<section className={styles.panel}><h2>Finances et facturation</h2><p>Les tarifs des prestations sont indicatifs et privés. Les encaissements, factures, royalties, répartition des droits et retraits de la structure ne sont pas activés. Aucun revenu ni solde n’est estimé.</p><button className={styles.secondary} onClick={()=>choose("SERVICE")}>Consulter mes tarifs</button></section>}
   {tab==="academy"&&<section className={styles.panel}><h2>Former et accompagner son équipe</h2><p>Découvre l’espace Music Academy et les ressources en préparation. Aucun cours acheté ou certificat fictif.</p><Link className={styles.primary} href="/academy">Découvrir Music Academy <ArrowRight size={16}/></Link></section>}
   {tab==="settings"&&<section className={styles.panel}><h2>Paramètres et sécurité</h2><p>La structure est liée au compte déclarant uniquement. Les invitations et autorisations d’équipe sont désactivées. Les paramètres de sécurité et sessions se gèrent dans le compte principal.</p><Link className={styles.secondary} href="/profile">Paramètres du compte</Link><button className={styles.secondary} disabled={profileBusy} onClick={()=>void refreshAccess()}>Revérifier le statut organisation</button></section>}
   <small className={styles.foot}>Espace de test local · Aucun paiement, publication, mandat, invitation ou contrat automatique.</small>
  </div>
 </div>;
}
