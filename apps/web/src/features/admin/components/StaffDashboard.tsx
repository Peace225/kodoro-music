"use client";
import {ThemeToggle} from "@/components/theme/ThemeToggle";
import {StaffIntelligencePanel} from "./StaffIntelligencePanel";
import {StaffAcademyPanel} from "./StaffAcademyPanel";
import {StaffSupervisionPanel} from "./StaffSupervisionPanel";
import {StaffMarketsPanel} from "./StaffMarketsPanel";
import {StaffCommissionPanel} from "./StaffCommissionPanel";
import {StaffFinancePanel} from "./StaffFinancePanel";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {AnimatePresence,motion,useReducedMotion} from "framer-motion";
import {Activity,ArrowLeft,ArrowRight,AudioLines,CheckCircle2,ChevronRight,Eye,EyeOff,Headphones,LayoutDashboard,LockKeyhole,LogOut,Music2,RefreshCw,ShieldCheck,Sparkles,Tag,Inbox,FileAudio,UsersRound,Disc3,Menu,X,Settings2,Wallet,BriefcaseBusiness} from "lucide-react";
import {parseStaffDashboard,staffKey,staffLabel,parseStaffMember,managedRole,STAFF_ROLES,ROLE_NAMES,parseStaffTariff,validServiceAmount,type StaffTariff,type StaffAction,type ManagedRole,type StaffDashboard,type StaffMember} from "../services/local-staff-contract";
import {LocalPublicationPanel} from "./LocalPublicationPanel";
import {StaffReleasePanel} from "./StaffReleasePanel";
import {StaffPromotionPanel} from "./StaffPromotionPanel";
import {StaffOrganizationPanel} from "./StaffOrganizationPanel";
import {StaffProfessionalPanel} from "./StaffProfessionalPanel";
import {StaffAccountsPanel} from "./StaffAccountsPanel";
import {OfficialCatalogPanel} from "./OfficialCatalogPanel";
import styles from "./StaffDashboard.module.css";

const names={ASSISTED_PUBLICATION:"Publication assistée",BOOST_7D:"Boost de visibilité",CAMPAIGN_30D:"Campagne promotionnelle"} as const;
const descriptions={ASSISTED_PUBLICATION:"Accompagnement éditorial officiel",BOOST_7D:"Mise en avant pendant 7 jours",CAMPAIGN_30D:"Visibilité pendant 30 jours"} as const;
const money=(n:number)=>n.toLocaleString("fr-FR")+" FCFA";
type StaffState="loading"|"guest"|"ready"|"unavailable";
type Section="overview"|"supervision"|"intelligence"|"academy"|"artists"|"audio"|"official"|"promotion"|"pricing"|"security"|"officialCatalog"|"artistRequests"|"professionalRequests"|"organizationRequests"|"listeners"|"releaseReview"|"localPublication"|"finance"|"commission"|"markets";
const groups=[
 {label:"Pilotage",items:[{id:"overview",label:"Vue d’ensemble",Icon:LayoutDashboard},{id:"supervision",label:"Supervision globale",Icon:Activity},{id:"intelligence",label:"KÖDÖRÖ AI · Confiance",Icon:ShieldCheck},{id:"markets",label:"Marchés & devises",Icon:Settings2}]},
 {label:"Gestion musicale",items:[
  {id:"artists",label:"Artistes & projets",Icon:UsersRound},
  {id:"artistRequests",label:"Demandes artistes",Icon:Inbox},
  {id:"professionalRequests",label:"Demandes professionnels",Icon:BriefcaseBusiness},
  {id:"organizationRequests",label:"Demandes organisations",Icon:UsersRound},
  {id:"audio",label:"Audios",Icon:FileAudio},
  {id:"official",label:"Publications officielles",Icon:Disc3},
  {id:"officialCatalog",label:"Catalogue KÖDÖRÖ",Icon:Music2},
  {id:"releaseReview",label:"Sorties à valider",Icon:Disc3},
  {id:"localPublication",label:"Publication locale",Icon:ShieldCheck}
 ]},
 {label:"Services & marketing",items:[
  {id:"pricing",label:"Tarifs",Icon:Tag},
  {id:"academy",label:"Academy · formations",Icon:BriefcaseBusiness},
  {id:"promotion",label:"Promotion",Icon:Sparkles}
 ]},
 {label:"Finance & revenus",items:[{id:"finance",label:"Ventes & trésorerie",Icon:Wallet},{id:"commission",label:"Commissions & répartition",Icon:Settings2}]},
 {label:"Administration",items:[{id:"listeners",label:"Comptes auditeurs",Icon:UsersRound},{id:"security",label:"Accès staff",Icon:Settings2}]}
] as const;
const sectionLabel:Record<Section,string>={overview:"Vue d’ensemble",supervision:"Supervision globale",intelligence:"KÖDÖRÖ AI · Confiance",academy:"Academy · formations",artists:"Artistes & projets",audio:"Audios",official:"Publications officielles",promotion:"Promotion",pricing:"Tarifs",security:"Accès staff",officialCatalog:"Catalogue KÖDÖRÖ",artistRequests:"Demandes artistes",professionalRequests:"Demandes professionnels",organizationRequests:"Demandes organisations",listeners:"Comptes auditeurs",releaseReview:"Sorties à valider",localPublication:"Publication locale",finance:"Ventes & trésorerie",commission:"Commissions & répartition",markets:"Marchés & devises"};
function allowed(role:StaffDashboard["role"],section:Section){
 if(section==="overview"||section==="security"||role==="SUPER_ADMIN")return true;
 if(section==="releaseReview")return role==="EDITORIAL_MANAGER";
 if(section==="officialCatalog")return role==="AUDIO_MANAGER"||role==="EDITORIAL_MANAGER";
 return (role==="ARTIST_MANAGER"&&(section==="artists"||section==="artistRequests"||section==="professionalRequests"||section==="organizationRequests"))||(role==="AUDIO_MANAGER"&&section==="audio")||
 (role==="EDITORIAL_MANAGER"&&section==="official")||(role==="MARKETING_MANAGER"&&section==="promotion")||
 (role==="FINANCE_MANAGER"&&(section==="pricing"||section==="finance"));
}
const barHeights=[24,40,63,35,76,45,100,63,86,52,34,68,43,24];

function Brand(){
 return <div className={styles.brand}>
  <span className={styles.brandIcon}><Music2 aria-hidden="true" size={24}/></span>
  <div><strong>KÖDÖRÖ</strong><small>MUSIC OFFICIEL</small></div>
 </div>;
}
function HomeLink(){return <Link href="/" className={styles.homeLink} aria-label="Retour à l’accueil"><ArrowLeft size={18} aria-hidden="true"/><span>Retour à l’accueil</span></Link>;}
function Environment(){
 return <span className={styles.environment}><span aria-hidden="true"/> Environnement local</span>;
}
function Cover(){
 const reduced=useReducedMotion();
 return <div className={styles.cover}>
  <div className={styles.coverGrid} aria-hidden="true"/>
  <div className={styles.coverTop}><span className={styles.eyebrow}><Activity size={15} aria-hidden="true"/> CONSOLE STAFF</span><span className={styles.coverIndex}>01 / KÖDÖRÖ</span></div>
  <div className={styles.artwork} aria-hidden="true">
   <motion.div className={styles.orbit} animate={reduced?{rotate:0}:{rotate:360}} transition={{duration:45,ease:"linear",repeat:Infinity}}/>
   <div className={styles.orbitInner}/><div className={styles.disc}/>
   <div className={styles.wave}>{barHeights.map((height,i)=><motion.span key={i} style={{height:height+"%"}} animate={reduced?{scaleY:1}:{scaleY:[1,0.52+(i%3)*0.12,1]}} transition={{duration:2.4+(i%4)*0.24,repeat:Infinity,ease:"easeInOut",delay:i*0.07}}/>)}</div>
  </div>
  <div className={styles.coverCopy}>
   <p className={styles.eyebrow}>CULTURE · BUSINESS · MUSIQUE</p>
   <h2>Le centre de<br/>contrôle <span>KÖDÖRÖ.</span></h2>
   <p>Accompagne les artistes, supervise leurs projets et prépare les services de la plateforme.</p>
  </div>
  <div className={styles.coverFooter}><ShieldCheck size={17} aria-hidden="true"/> Espace administratif séparé du public</div>
 </div>;
}
function Empty({icon:Icon,title,description}:{icon:typeof Inbox;title:string;description:string}){
 return <div className={styles.empty}><span className={styles.emptyIcon}><Icon size={22} aria-hidden="true"/></span><strong>{title}</strong><p>{description}</p></div>;
}
function SectionTitle({title,caption,badge}:{title:string;caption:string;badge?:string}){
 return <div className={styles.sectionTitle}><div><h2>{title}</h2><p>{caption}</p></div>{badge&&<span className={styles.mutedBadge}>{badge}</span>}</div>;
}
function TariffEditor({tariff,onChange}:{tariff:StaffTariff;onChange:(value:StaffTariff)=>void}){
 const [value,setValue]=useState(String(tariff.amount)),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const amount=Number(value),valid=/^\d{1,6}$/.test(value)&&validServiceAmount(amount)&&amount!==tariff.amount;
 async function save(){
  if(busy||!valid||!window.confirm("Modifier le tarif de "+names[tariff.service]+" à "+money(amount)+" pour les futures demandes ?"))return;
  setBusy(true);setError("");
  try{
   const result=await fetch("/api/local-staff",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"UPDATE_TARIFF",service:tariff.service,amount,expectedRevision:tariff.revision}),cache:"no-store",redirect:"error"});
   if(!result.ok){setError(result.status===409?"Tarif modifié entre-temps. Actualise le dashboard.":"Modification non confirmée.");return;}
   const updated=parseStaffTariff(await result.json());
   if(!updated||updated.service!==tariff.service||updated.amount!==amount){setError("Réponse non confirmée.");return;}
   onChange(updated);
  }catch{setError("Service indisponible. Actualise avant de réessayer.");}finally{setBusy(false);}
 }
 return <form className={styles.tariffEditor} onSubmit={e=>{e.preventDefault();void save();}}>
  <label>Prix futur en XAF<input type="number" min={1} max={100000} step={1} inputMode="numeric" aria-label={"Prix "+names[tariff.service]} value={value} onChange={e=>setValue(e.target.value)} disabled={busy}/></label>
  <button type="submit" className={styles.primaryButton} disabled={busy||!valid}>Enregistrer le tarif</button>
  {error&&<p role="alert" className={styles.error}>{error}</p>}
 </form>;
}
function Pricing({data,onTariff}:{data:StaffDashboard;onTariff?:(value:StaffTariff)=>void}){
 return <section className={styles.panel} aria-label="Tarifs des services">
  <SectionTitle title="Tarifs des services" caption="Grille actuelle en francs CFA (XAF)." badge={data.priceEditingEnabled&&onTariff?"Tarifs modifiables":"Lecture seule"}/>
  <div className={styles.serviceGrid}>{data.services.map((s,i)=><div key={s.service} className={styles.serviceCard}>
   <div className={styles.serviceTop}><span className={styles.serviceIcon}>{i===0?<Music2 size={19}/>:i===1?<Sparkles size={19}/>:<AudioLines size={19}/>}</span><span>0{i+1}</span></div>
   <h3>{names[s.service]}</h3><p>{descriptions[s.service]}</p><strong>{money(s.amount)}</strong>
   {data.priceEditingEnabled&&onTariff&&<TariffEditor key={s.revision} tariff={s} onChange={onTariff}/>}
  </div>)}</div>
  <div className={styles.note}><ShieldCheck size={19} aria-hidden="true"/><div><strong>Sponsoring officiel · gratuit</strong><p>Pour les artistes sélectionnés. La nouvelle grille s’applique aux futures demandes seulement. Aucun encaissement n’est activé.</p></div></div>
 </section>;
}
function Promotion({data,mode="all",compact=false}:{data:StaffDashboard;mode?:"all"|"official"|"marketing";compact?:boolean}){
 const decisionLabel={PENDING:"En attente",ACCEPTED:"Retenue",DECLINED:"Refusée"} as const;
 const all=data.requests.filter(q=>mode==="official"?q.service==="ASSISTED_PUBLICATION":mode==="marketing"?q.service!=="ASSISTED_PUBLICATION":true);
 const list=compact?all.slice(0,3):all;
 const title=mode==="official"?"Publications officielles":mode==="marketing"?"Promotions et campagnes":"Demandes promotionnelles";
 return <section className={styles.panel} aria-label={title}>
  <SectionTitle title={title} caption={compact?"Aperçu des trois dernières demandes actives.":"Historique des 50 demandes actives affichées."} badge="Lecture seule"/>
  {list.length===0?<Empty icon={Inbox} title="Aucune demande active." description={mode==="official"?"Les demandes de publication assistée apparaîtront ici.":"Les demandes des artistes apparaîtront ici."}/>:
   <ul className={styles.rows}>{list.map(q=><li key={q.requestId}><span className={styles.rowIcon}><Sparkles size={18} aria-hidden="true"/></span><div className={styles.rowBody}><strong>{q.title}</strong><p>{q.artist} · {names[q.service]}</p></div><strong className={styles.rowAmount}>{money(q.amount)}</strong><span className={q.decision==="ACCEPTED"?styles.goodBadge:styles.mutedBadge}>{decisionLabel[q.decision]}</span></li>)}</ul>}
  {mode==="official"&&<div className={styles.note}><ShieldCheck size={19} aria-hidden="true"/><div><strong>Attribution : KÖDÖRÖ MUSIC OFFICIEL</strong><p>Une publication officielle doit identifier l’artiste et être autorisée. Aucun bouton de mise en ligne n’est activé ici.</p></div></div>}
  {mode==="marketing"&&<div className={styles.note}><Sparkles size={19} aria-hidden="true"/><div><strong>Sponsoring officiel gratuit</strong><p>Les sélections administratives sont préparées en privé. Les campagnes ne sont pas activées.</p></div></div>}
 </section>;
}
function Audio({data,compact=false}:{data:StaffDashboard;compact?:boolean}){
 const drafts=compact?data.drafts.slice(0,3):data.drafts;
 return <section className={styles.panel} aria-label="Audios des artistes">
  <SectionTitle title="Audios des artistes" caption={compact?"Aperçu des derniers brouillons privés.":"Les 50 derniers brouillons des artistes approuvés."} badge="Dépôt non actif"/>
  {drafts.length===0?<Empty icon={FileAudio} title="Aucun brouillon artiste." description="Les projets audio autorisés apparaîtront ici."/>:
   <ul className={styles.rows}>{drafts.map(d=><li key={d.draftId}><span className={styles.rowIcon}><Headphones size={18} aria-hidden="true"/></span><div className={styles.rowBody}><strong>{d.title}</strong><p>{d.artist}</p></div><span className={d.hasAudio?styles.goodBadge:styles.mutedBadge}>{d.hasAudio?"Audio privé déposé":"Sans audio"}</span></li>)}</ul>}
  {!compact&&<div className={styles.note}><LockKeyhole size={19} aria-hidden="true"/><div><strong>Dépôt administratif protégé</strong><p>Le dépôt pour un autre artiste sera connecté après les autorisations de dépôt. Aucun fichier n’est publié ici.</p></div></div>}
 </section>;
}
function Artists({data}:{data:StaffDashboard}){
 const projects=new Map<string,{name:string;drafts:number;requests:number}>();
 for(const item of data.drafts){const a=projects.get(item.artist)??{name:item.artist,drafts:0,requests:0};a.drafts++;projects.set(item.artist,a);}
 for(const item of data.requests){const a=projects.get(item.artist)??{name:item.artist,drafts:0,requests:0};a.requests++;projects.set(item.artist,a);}
 return <section className={styles.panel} aria-label="Artistes et projets">
  <SectionTitle title="Artistes et projets" caption="Aperçu des noms d’artistes figurant dans les demandes et brouillons visibles. Ce n’est pas la liste complète des comptes." badge="Lecture seule"/>
  {!projects.size?<Empty icon={UsersRound} title="Aucun projet artiste affiché." description="Les artistes approuvés ayant des projets visibles seront affichés ici."/>:
  <ul className={styles.rows}>{Array.from(projects.values()).sort((a,b)=>a.name.localeCompare(b.name)).map(row=><li key={row.name}><span className={styles.rowIcon}><UsersRound size={18}/></span><div className={styles.rowBody}><strong>{row.name}</strong><p>{row.drafts} brouillon(s) · {row.requests} demande(s) affiché(s)</p></div></li>)}</ul>}
 </section>;
}
function StaffManagement({data,onChange}:{data:StaffDashboard;onChange:(member:StaffMember)=>void}){
 const [label,setLabel]=useState(""),[role,setRole]=useState<ManagedRole>("ARTIST_MANAGER"),[busy,setBusy]=useState(false);
 const [error,setError]=useState(""),[secret,setSecret]=useState(""),[target,setTarget]=useState("");
 async function manage(action:StaffAction){
  if(busy||secret)return;
  setBusy(true);setError("");
  try{
   const res=await fetch("/api/local-staff",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action),cache:"no-store",redirect:"error"});
   if(!res.ok){setError(res.status===403?"Permission refusée.":res.status===409?"Identifiant déjà utilisé ou limite atteinte.":"Opération non confirmée. Actualise avant de réessayer.");return;}
   const result=await res.json(),member=parseStaffMember(result?.member);
   const givesKey=action.action==="CREATE"||action.action==="ROTATE";
   if(!member||member.label!==action.label||member.role==="SUPER_ADMIN"||("role" in action&&member.role!==action.role)||(givesKey&&!staffKey(result.accessKey))){setError("Réponse non confirmée.");return;}
   onChange(member);setLabel("");if(givesKey){setTarget(member.label);setSecret(result.accessKey);}
  }catch{setError("Service indisponible. Actualise avant de réessayer.");}finally{setBusy(false);}
 }
 return <section className={styles.panel} aria-label="Gestion des collaborateurs">
  <SectionTitle title="Équipe et habilitations" caption="Crée des accès individuels et attribue un service à chaque collaborateur." badge="Super-admin"/>
  {error&&<p role="alert" className={styles.error}>{error}</p>}
  {secret?<div className={styles.staffSecret}><strong>Clé individuelle de {target} · affichée une seule fois</strong><p>Transmets cette clé au collaborateur par un canal privé. Ne la publie pas.</p><input aria-label="Nouvelle clé staff" readOnly value={secret} onFocus={e=>e.target.select()} autoComplete="off"/><button type="button" className={styles.primaryButton} onClick={()=>{setSecret("");setTarget("");}}>Fermer et effacer la clé</button></div>:null}
  <form className={styles.staffForm} onSubmit={e=>{e.preventDefault();if(staffLabel(label))void manage({action:"CREATE",label,role});}}>
   <label>Identifiant collaborateur<input value={label} onChange={e=>setLabel(e.target.value)} placeholder="ex. studio-audio" maxLength={50} autoComplete="off" required/></label>
   <label>Rôle<select value={role} onChange={e=>{if(managedRole(e.target.value))setRole(e.target.value);}}>{STAFF_ROLES.map(r=><option key={r} value={r}>{ROLE_NAMES[r]}</option>)}</select></label>
   <button type="submit" className={styles.primaryButton} disabled={busy||!!secret||!staffLabel(label)||label.toLowerCase()==="kodoro-admin"}>Créer le compte staff</button>
  </form>
  <div className={styles.staffTable}>{data.staffMembers.map(member=><div key={member.label} className={styles.staffRow}><div><strong>{member.label}</strong><p>{ROLE_NAMES[member.role]} · {member.enabled?"Actif":"Désactivé"}</p></div>
   {member.role==="SUPER_ADMIN"?<span className={styles.goodBadge}>Protégé</span>:<div className={styles.staffActions}>
   <select aria-label={"Rôle de "+member.label} value={member.role} disabled={busy||!!secret} onChange={e=>{const next=e.target.value;if(managedRole(next)&&window.confirm("Modifier le rôle et invalider les sessions de "+member.label+" ?"))void manage({action:"ASSIGN",label:member.label,role:next});}}>
    {member.role==="UNASSIGNED"&&<option value="UNASSIGNED" disabled>Non attribué</option>}{STAFF_ROLES.map(r=><option key={r} value={r}>{ROLE_NAMES[r]}</option>)}
   </select>
   <button type="button" className={styles.iconButton} disabled={busy||!!secret||member.role==="UNASSIGNED"} onClick={()=>{if(window.confirm("Générer une nouvelle clé et réactiver ce compte ?"))void manage({action:"ROTATE",label:member.label});}}>Renouveler</button>
   {member.enabled&&<button type="button" className={styles.logout} disabled={busy||!!secret} onClick={()=>{if(window.confirm("Désactiver "+member.label+" et toutes ses sessions ?"))void manage({action:"DISABLE",label:member.label});}}>Désactiver</button>}
   </div>}
  </div>)}</div>
  <div className={styles.note}><ShieldCheck size={19}/><div><strong>Contrôle des accès</strong><p>Les rôles sont vérifiés par le serveur. Toute modification de rôle ou de clé invalide les anciennes sessions. Les opérations sont journalisées.</p></div></div>
 </section>;
}
function Security({data,onChange}:{data:StaffDashboard;onChange:(member:StaffMember)=>void}){
 return <div className={styles.overview}><section className={styles.panel} aria-label="Sécurité et accès staff">
  <SectionTitle title="Sécurité et accès staff" caption="Informations de la session administrative en cours." badge="Espace privé"/>
  <div className={styles.securityGrid}><div className={styles.serviceCard}><span className={styles.serviceIcon}><ShieldCheck size={19}/></span><h3>Identité staff</h3><strong>{data.label}</strong><p>{ROLE_NAMES[data.role]} · Authentification distincte des comptes auditeurs/artistes.</p></div>
  <div className={styles.serviceCard}><span className={styles.serviceIcon}><LockKeyhole size={19}/></span><h3>Environnement</h3><strong>Local</strong><p>La clé d’accès n’est pas exposée dans le dashboard.</p></div></div>
  <div className={styles.note}><ShieldCheck size={19}/><div><strong>Session privée</strong><p>Pour mettre fin à ta session, utilise « Déconnexion staff » dans l’en-tête.</p></div></div>
 </section>{data.role==="SUPER_ADMIN"&&<StaffManagement data={data} onChange={onChange}/>}</div>;
}
function Overview({data,select}:{data:StaffDashboard;select:(value:Section)=>void}){
 const pending=data.requests.filter(q=>q.decision==="PENDING").length;
 const withAudio=data.drafts.filter(d=>d.hasAudio).length;
 const cards=[{title:"Services proposés",value:data.services.length,caption:"Tarifs XAF",Icon:Tag,section:"pricing"},
 {title:"Demandes en attente",value:pending,caption:"Parmi les demandes affichées",Icon:Inbox,section:"promotion"},
 {title:"Brouillons artistes",value:data.drafts.length,caption:"50 derniers brouillons maximum",Icon:UsersRound,section:"artists"},
 {title:"Audios déposés",value:withAudio,caption:"Parmi les brouillons affichés",Icon:FileAudio,section:"audio"}] as const;
 return <div className={styles.overview}>
  <div className={styles.overviewHero}><div><span className={styles.eyebrow}>KÖDÖRÖ MUSIC OFFICIEL / PILOTAGE</span><h2>Centre de contrôle musical.</h2><p>Supervise les projets, les tarifs et les demandes des artistes depuis un espace privé.</p></div><span className={styles.heroShield}><ShieldCheck size={44} strokeWidth={1.2} aria-hidden="true"/></span></div>
  {data.role==="SUPER_ADMIN"&&<section className={styles.panel}><SectionTitle title="Supervision globale" caption="Demandes artistes, professionnels et organisations, contrôle audio, publications et journal d’activité."/><button type="button" className={styles.primaryButton} onClick={()=>select("supervision")}>Ouvrir la supervision globale <Activity size={17} aria-hidden="true"/></button></section>}
  <div className={styles.metricGrid}>{cards.filter(c=>allowed(data.role,c.section)).map(c=><button type="button" className={styles.metric} key={c.section} onClick={()=>select(c.section)}><span className={styles.metricIcon}><c.Icon size={20} aria-hidden="true"/></span><ChevronRight className={styles.metricArrow} size={18} aria-hidden="true"/><span>{c.title}</span><strong>{c.value}</strong><small>{c.caption}</small></button>)}</div>
  {allowed(data.role,"finance")&&<section className={styles.panel}><SectionTitle title="Ventes et trésorerie" caption="Supervise le registre, les recettes et la simulation sans déclencher de paiement."/><button type="button" className={styles.primaryButton} onClick={()=>select("finance")}>Ouvrir le suivi financier <Wallet size={17} aria-hidden="true"/></button></section>}
  {data.role==="SUPER_ADMIN"&&<section className={styles.panel}><SectionTitle title="Pilotage de la plateforme" caption="Administration centrale : règles commerciales, accès et supervision des différents services."/><button type="button" className={styles.primaryButton} onClick={()=>select("commission")}>Configurer les commissions <Settings2 size={17} aria-hidden="true"/></button></section>}
  {allowed(data.role,"pricing")&&<Pricing data={data}/>}
  {data.role==="ARTIST_MANAGER"&&<Artists data={data}/>}
  <div className={styles.overviewPanels}>{(allowed(data.role,"promotion")||allowed(data.role,"official"))&&<Promotion data={data} mode={data.role==="EDITORIAL_MANAGER"?"official":data.role==="MARKETING_MANAGER"?"marketing":"all"} compact/>}{allowed(data.role,"audio")&&<Audio data={data} compact/>}</div>
 </div>;
}
export function StaffDashboardPage(){
 const reduced=useReducedMotion();
 const [stage,setStage]=useState<StaffState>("loading"),[data,setData]=useState<StaffDashboard|null>(null);
 const [key,setKey]=useState(""),[reveal,setReveal]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [selected,setSection]=useState<Section>("overview");
 const section=data&&allowed(data.role,selected)?selected:"overview";
 const changeTariff=(tariff:StaffTariff)=>setData(prev=>prev&&prev.priceEditingEnabled?{...prev,services:prev.services.map(s=>s.service===tariff.service?tariff:s)}:prev);
 const changeMember=(member:StaffMember)=>setData(prev=>prev?{...prev,staffMembers:[...prev.staffMembers.filter(m=>m.label!==member.label),member].sort((a,b)=>a.label.localeCompare(b.label))}:prev);
 const [drawer,setDrawer]=useState(false);
 const menuRef=useRef<HTMLButtonElement|null>(null);
 const choose=(value:Section)=>{if(!data||!allowed(data.role,value))return;setSection(value);if(drawer){setDrawer(false);menuRef.current?.focus();}};
 useEffect(()=>{
  if(!drawer)return;
  function close(event:KeyboardEvent){if(event.key==="Escape"){setDrawer(false);menuRef.current?.focus();}}
  window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);
 },[drawer]);
 const active=useRef<AbortController|null>(null);
 async function run(action:"READ"|"LOGIN"|"LOGOUT",credential=""){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError("");
  try{
   if(action==="LOGIN"){
    const res=await fetch("/api/local-staff",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"LOGIN",accessKey:credential}),cache:"no-store",redirect:"error",signal:c.signal});
    if(c.signal.aborted)return;
    if(!res.ok){setStage(res.status===401||res.status===400?"guest":"unavailable");setError("Clé invalide ou connexion indisponible.");return;}
   }
   if(action==="LOGOUT"){
    setData(null);setSection("overview");setDrawer(false);
    const res=await fetch("/api/local-staff",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"LOGOUT"}),cache:"no-store",redirect:"error",signal:c.signal});
    if(c.signal.aborted)return;
    setStage("guest");
    if(!res.ok)setError("Déconnexion locale effectuée ; révocation serveur non confirmée.");
    return;
   }
   const res=await fetch("/api/local-staff",{method:"GET",cache:"no-store",redirect:"error",signal:c.signal});
   if(c.signal.aborted)return;
   if(res.status===401){setData(null);setStage("guest");return;}
   if(!res.ok){setData(null);setStage("unavailable");return;}
   const snapshot=parseStaffDashboard(await res.json());
   if(c.signal.aborted)return;
   if(!snapshot){setData(null);setStage("unavailable");return;}
   setData(snapshot);setStage("ready");
  }catch{
   if(!c.signal.aborted){setData(null);setStage("unavailable");setError("Impossible de confirmer l’accès staff.");}
  }finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run("READ");return()=>{active.current?.abort();active.current=null;};},[]);
 const animation={initial:reduced?false:{opacity:0,y:12},animate:{opacity:1,y:0},transition:{duration:reduced?0:0.38}};
 return <main className={styles.root} aria-label="Interface administrative Ködörö Music">
  {stage==="ready"&&data?<div className={styles.workspace}>
   {drawer&&<button type="button" className={styles.drawerOverlay} aria-label="Fermer le menu administration" onClick={()=>{setDrawer(false);menuRef.current?.focus();}}/>}
   <aside id="staff-sidebar" className={drawer?styles.sidebarOpen:styles.sidebar} aria-label="Centre de contrôle">
    <div className={styles.sidebarBrand}><Brand/><button type="button" className={styles.drawerClose} aria-label="Fermer la sidebar" onClick={()=>{setDrawer(false);menuRef.current?.focus();}}><X size={20}/></button></div>
    <div className={styles.sidebarIntro}><span className={styles.eyebrow}>CENTRE DE CONTRÔLE</span><Environment/></div>
    <nav className={styles.sideNav} aria-label="Navigation admin">{groups.filter(group=>group.items.some(n=>allowed(data.role,n.id))).map(group=><div key={group.label} className={styles.navGroup}><p>{group.label}</p>
     {group.items.filter(n=>allowed(data.role,n.id)).map(n=><button key={n.id} type="button" aria-current={section===n.id?"page":undefined} onClick={()=>choose(n.id)} className={section===n.id?styles.sideActive:styles.sideButton}><n.Icon size={18} aria-hidden="true"/><span>{n.label}</span>{section===n.id&&<ChevronRight className={styles.sideArrow} size={15} aria-hidden="true"/>}</button>)}
    </div>)}</nav>
    <div className={styles.sidebarFooter}><div className={styles.staffIdentity}><span className={styles.staffAvatar}><ShieldCheck size={18}/></span><div><strong>{data.label}</strong><small>{ROLE_NAMES[data.role]}</small></div></div><HomeLink/></div>
   </aside>
   <div className={styles.workspaceMain}>
    <header className={styles.adminHeader}><div className={styles.headerLeft}>
     <button ref={menuRef} type="button" className={styles.menuToggle} aria-label="Menu administration" aria-controls="staff-sidebar" aria-expanded={drawer} onClick={()=>setDrawer(v=>!v)}><Menu size={23}/></button>
     <div className={styles.breadcrumb}><span>Administration</span><ChevronRight size={15}/><strong>{sectionLabel[section]}</strong></div>
     </div><div className={styles.headerRight}><ThemeToggle/><Environment/><span className={styles.staffLabel}><CheckCircle2 size={15} aria-hidden="true"/>{data.label}</span>
      <button type="button" className={styles.iconButton} onClick={()=>void run("READ")} disabled={busy} aria-label="Actualiser"><RefreshCw size={17} aria-hidden="true"/></button>
      <button type="button" className={styles.logout} onClick={()=>void run("LOGOUT")} disabled={busy}><LogOut size={16} aria-hidden="true"/> Déconnexion staff</button></div></header>
    <div className={styles.dashboard}>
     <div className={styles.dashboardTitle}><div><p className={styles.eyebrow}>ESPACE STAFF / ADMINISTRATION</p><h1>{section==="overview"?"Dashboard administrateur":sectionLabel[section]}</h1></div><span className={styles.mutedBadge}>Session privée</span></div>
     {error&&<p className={styles.error} role="alert">{error}</p>}{busy&&<p className={styles.feedback} role="status">Actualisation…</p>}
     <AnimatePresence mode="wait" initial={false}><motion.div key={section} {...animation} exit={reduced?{opacity:1}:{opacity:0,y:-5}}>
      {section==="overview"?<Overview data={data} select={choose}/>:section==="supervision"?<StaffSupervisionPanel select={choose}/>:section==="intelligence"?<StaffIntelligencePanel/>:section==="academy"?<StaffAcademyPanel/>:section==="pricing"?<Pricing data={data} onTariff={changeTariff}/>:section==="promotion"?<StaffPromotionPanel key="marketing" scope="MARKETING"/>:section==="official"?<StaffPromotionPanel key="editorial" scope="EDITORIAL"/>:section==="artists"?<Artists data={data}/>:section==="security"?<Security data={data} onChange={changeMember}/>:section==="officialCatalog"?<OfficialCatalogPanel role={data.role}/>:section==="artistRequests"?<StaffAccountsPanel key="artists" kind="LIST_ARTISTS"/>:section==="professionalRequests"?<StaffProfessionalPanel/>:section==="organizationRequests"?<StaffOrganizationPanel/>:section==="listeners"?<StaffAccountsPanel key="users" kind="LIST_USERS"/>:section==="releaseReview"?<StaffReleasePanel/>:section==="localPublication"?<LocalPublicationPanel/>:section==="finance"?<StaffFinancePanel/>:section==="commission"?<StaffCommissionPanel/>:section==="markets"?<StaffMarketsPanel/>:<Audio data={data}/>}
     </motion.div></AnimatePresence>
     <footer className={styles.adminFooter}>KÖDÖRÖ MUSIC OFFICIEL <span>Administration locale · Aucune publication ni paiement réel</span></footer>
    </div>
   </div>
  </div>:<>
   <header className={styles.loginHeader}><Brand/><div className={styles.headerRight}><ThemeToggle/><Environment/><HomeLink/></div></header>
   <div className={styles.loginLayout}>
    <motion.div className={styles.coverWrap} {...animation}><Cover/></motion.div>
    <motion.div className={styles.loginPane} {...animation} transition={{duration:reduced?0:0.45,delay:reduced?0:0.09}}>
     <div className={styles.loginCard}>
      <span className={styles.loginLock}><LockKeyhole size={25} aria-hidden="true"/></span>
      <span className={styles.eyebrow}>AUTHENTIFICATION ADMINISTRATIVE</span>
      <h1>Dashboard administrateur</h1>
      {stage==="guest"&&<form className={styles.form} onSubmit={e=>{e.preventDefault();const value=key;setKey("");setReveal(false);if(staffKey(value))void run("LOGIN",value);}}>
       <h2>Accès staff distinct</h2><p>Connecte-toi avec la clé staff générée sur ton ordinateur. Ne la partage pas.</p>
       {error&&<p className={styles.error} role="alert">{error}</p>}
       <label htmlFor="staff-secret">Clé staff</label>
       <div className={styles.inputWrap}><LockKeyhole size={18} aria-hidden="true"/><input id="staff-secret" type={reveal?"text":"password"} autoComplete="off" maxLength={43} value={key} placeholder="Saisir votre clé d’accès" onChange={e=>setKey(e.target.value)} disabled={busy}/><button className={styles.reveal} type="button" aria-label={reveal?"Masquer la clé":"Afficher la clé"} onClick={()=>setReveal(v=>!v)} disabled={busy}>{reveal?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>
       <button className={styles.primaryButton} type="submit" disabled={busy||!staffKey(key)}>Se connecter <ArrowRight size={19} aria-hidden="true"/></button>
       {busy&&<p role="status" className={styles.feedback}>Vérification de l’accès…</p>}
      </form>}
      {stage==="loading"&&<p className={styles.feedback} role="status">Vérification de la session staff…</p>}
      {stage==="unavailable"&&<div className={styles.form}><p>{error||"Accès staff indisponible ou service local désactivé."}</p><button type="button" className={styles.primaryButton} disabled={busy} onClick={()=>void run("READ")}>Réessayer <RefreshCw size={17}/></button></div>}
      <div className={styles.securityNote}><ShieldCheck size={18} aria-hidden="true"/><div><strong>Accès réservé au personnel autorisé</strong><p>Identité staff indépendante · Connexion locale uniquement</p></div></div>
     </div>
     <p className={styles.loginFooter}>KÖDÖRÖ MUSIC <span>Administration privée</span></p>
    </motion.div>
   </div>
  </>}
 </main>;
}
