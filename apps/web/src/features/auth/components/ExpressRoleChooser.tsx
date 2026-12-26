"use client";
import Link from "next/link";
import {useState} from "react";
import {Headphones,MicVocal,BriefcaseBusiness,Building2,ArrowRight,CircleCheck,ShieldCheck} from "lucide-react";
import {useListenerAccount} from "./ListenerAccountProvider";
import {safeSignupRole,signupDestination,signupPhoneHref,type SignupRole} from "../data/workspace-signup";
import styles from "./ExpressRoleChooser.module.css";
const cards=[
 {role:"fan",name:"Auditeur",icon:Headphones,detail:"Découvrir et écouter la musique."},
 {role:"artist",name:"Artiste",icon:MicVocal,detail:"Gérer tes créations et tes sorties."},
 {role:"professional",name:"Professionnel",icon:BriefcaseBusiness,detail:"Producteur, manager, DJ, ingénieur du son…"},
 {role:"organization",name:"Organisation",icon:Building2,detail:"Label, studio, agence ou institution."},
] as const;
export function ExpressRoleChooser({initialRole,mode="register"}:{initialRole?:SignupRole;mode?:"register"|"login"}){
 const account=useListenerAccount();
 const [role,setRole]=useState<SignupRole>(safeSignupRole(initialRole)??"fan");
 const authed=account?.status==="authenticated"&&!!account.profile?.userId;
 const href=authed?signupDestination(role):signupPhoneHref(role);
 const chosen=cards.find(c=>c.role===role)!;
 return <div className={styles.root}>
  <header><p>KÖDÖRÖ MUSIC · ACCÈS RAPIDE</p><h1>{mode==="login"?"Connecte-toi à ton espace":"Crée ton compte en quelques instants"}</h1><span>Choisis le profil qui correspond à ton activité.</span></header>
  <div className={styles.cards} role="group" aria-label="Type de compte">
   {cards.map(({role:id,name,icon:Icon,detail})=><button type="button" key={id} aria-pressed={id===role} onClick={()=>setRole(id)} className={id===role?styles.selected:styles.card}>
    <span className={styles.icon}><Icon size={24} aria-hidden="true"/></span><span><strong>{name}</strong><small>{detail}</small></span>{id===role&&<CircleCheck className={styles.check} size={20} aria-hidden="true"/>}
   </button>)}
  </div>
  <section className={styles.steps} aria-label="Étapes de l’inscription">
   <span><strong>1</strong> {authed?"Compte déjà connecté":"Téléphone + code OTP"}</span>
   {role!=="fan"&&<><ArrowRight size={16} aria-hidden="true"/><span><strong>2</strong> Compléter ton profil</span><ArrowRight size={16} aria-hidden="true"/><span><strong>3</strong> Validation du staff</span></>}
  </section>
  {account?.status==="loading"?<p className={styles.note} role="status">Vérification de ta session…</p>:<Link className={styles.primary} href={href}>{authed?"Ouvrir mon espace "+chosen.name.toLowerCase():"Continuer avec mon téléphone"}<ArrowRight size={19} aria-hidden="true"/></Link>}
  {role!=="fan"&&<p className={styles.note}><ShieldCheck size={18} aria-hidden="true"/> Aucun mot de passe ni formulaire e-mail. La validation du staff reste obligatoire pour accéder aux outils métier.</p>}
  <p className={styles.note}>Environnement local : téléphone et code de test uniquement. Aucun SMS réel.</p>
 </div>;
}
