"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useState,type ReactNode} from "react";
import {ArrowLeft,Music2,LogOut,UserRound} from "lucide-react";
import {ThemeToggle} from "@/components/theme/ThemeToggle";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import styles from "./ProfessionalWorkspaceShell.module.css";

export function ProfessionalWorkspaceShell({children}:{children:ReactNode}){
 const pathname=usePathname();
 const account=useListenerAccount();
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const org=pathname==="/business/organization"||pathname?.startsWith("/business/organization/");
 const pro=pathname==="/business/professional"||pathname?.startsWith("/business/professional/");
 const title=org?"Espace organisation":pro?"Espace professionnel":"Artist Studio";
 const home=org||pro?"/business":"/dashboard";
 async function logout(){
  if(busy||!account)return;
  setBusy(true);setError("");
  try{await account.logout();}
  catch{setError("Déconnexion indisponible. Réessaie.");}
  finally{setBusy(false);}
 }
 return <div className={styles.shell}>
  <header className={styles.header}>
   <Link href={home} className={styles.brand} aria-label={"KÖDÖRÖ MUSIC, "+title}><span className={styles.mark}><Music2 size={24} aria-hidden="true"/></span><span><strong>KÖDÖRÖ MUSIC</strong><small>{title}</small></span></Link>
   <div className={styles.actions}>
    <Link href="/" className={styles.action}><ArrowLeft size={17} aria-hidden="true"/> Accueil</Link>
    {(org||pro)&&<Link href="/business/marketplace" className={styles.action}>Marketplace</Link>}
    <ThemeToggle/>
    {account?.status==="authenticated"&&account.profile?<><span className={styles.identity}><UserRound size={17} aria-hidden="true"/>{account.profile.displayName||account.profile.username}</span><button className={styles.action} type="button" onClick={()=>void logout()} disabled={busy}><LogOut size={17} aria-hidden="true"/>{busy?"Déconnexion…":"Déconnexion"}</button></>:
      account?.status==="guest"?<Link href="/login" className={styles.action}>Connexion</Link>:null}
   </div>
  </header>
  {error&&<p className={styles.error} role="alert">{error}</p>}
  <div className={styles.body}>{children}</div>
 </div>;
}
