"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowLeft,Wallet,ShieldCheck,Calculator,RefreshCw,ReceiptText} from "lucide-react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {parsePaySnapshot,type Currency,type PayRequest,type PaySnapshot} from "../music-pay-simulation-contract";
import styles from "./MusicPayWorkspace.module.css";
const fmt=(value:string|number)=>BigInt(value).toLocaleString("fr-FR");
const messages={CURRENCY_NOT_AVAILABLE:"Aucune simulation XOF n’est disponible : le registre local des achats utilise uniquement XAF.",BELOW_MINIMUM:"Le montant minimum d’une simulation de retrait est de 5 000 FCFA.",INSUFFICIENT_SIMULATION:"Montant supérieur à la part artiste simulée.",ELIGIBLE_SIMULATION:"Ce montant atteint le seuil et respecte la part artiste simulée. Aucun retrait n’est exécuté."};
function detail(status:number){return status===403?"Ton compte artiste doit être approuvé pour accéder à Music Pay.":status===401?"Ta session a expiré. Reconnecte-toi.":"Impossible de confirmer les données de Music Pay. Réessaie.";}
async function send(input:PayRequest,signal:AbortSignal){
 const res=await fetch("/api/local-listener/music-pay",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",credentials:"same-origin",redirect:"error",body:JSON.stringify(input),signal});
 if(!res.ok)throw new Error(String(res.status));
 const snap=parsePaySnapshot(input,await res.json());if(!snap)throw new Error("502");return snap;
}
function Simulation(){
 const [data,setData]=useState<PaySnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[amount,setAmount]=useState("5000"),[currency,setCurrency]=useState<Currency>("XAF");
 const [request,setRequest]=useState<PayRequest>({action:"READ"}),[revision,setRevision]=useState(0);
 useEffect(()=>{
  const ctrl=new AbortController();setData(null);setBusy(true);setError("");
  void send(request,ctrl.signal).then(v=>{if(!ctrl.signal.aborted)setData(v);}).catch(e=>{if(!ctrl.signal.aborted)setError(detail(Number(e.message)));}).finally(()=>{if(!ctrl.signal.aborted)setBusy(false);});
  return()=>ctrl.abort();
 },[request,revision]);
 const quote=request.action==="QUOTE"&&request.amount===Number(amount)&&request.currency===currency?data?.quote:null;
 return <>
 <div className={styles.note}><ShieldCheck size={22}/><div><strong>Environnement de démonstration</strong><p>Les montants ci-dessous proviennent uniquement des achats simulés de tes sorties. Ce n’est ni de l’argent disponible ni un compte bancaire.</p></div></div>
 <div className={styles.row}><h2>Mes ventes simulées</h2><button className={styles.secondary} disabled={busy} onClick={()=>{setRequest({action:"READ"});setRevision(n=>n+1);}}><RefreshCw size={16}/> Actualiser</button></div>
 {busy&&<p role="status">Vérification du registre…</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}
 {data&&<>
 <div className={styles.grid}>{[["Achats simulés",fmt(data.xaf.purchases)],["Montant brut",fmt(data.xaf.gross)+" FCFA XAF"],["Part plateforme (20 % test)",fmt(data.xaf.commission)+" FCFA XAF"],["Part artiste simulée",fmt(data.xaf.net)+" FCFA XAF"]].map(([label,value])=><article className={styles.card} key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
 <div className={styles.card}><h3>FCFA XOF</h3><p>0 FCFA XOF. Encaissements simulés en Afrique de l’Ouest non activés. Aucun mélange ni conversion avec XAF.</p></div>
 <section className={styles.panel}><h2><ReceiptText size={22}/> Registre agrégé (30 titres maximum)</h2><p>Sans identifiant, téléphone ni information d’achat individuelle. La part de 20 % est une hypothèse de démonstration fixe, hors frais et taxes. Une collaboration acceptée dans Music Business ne constitue pas une vente.</p>
 {data.xaf.items.length===0?<p>Aucun achat simulé attribué à tes sorties musicales.</p>:<div className={styles.table}><table><thead><tr><th>Titre</th><th>Achats</th><th>Brut XAF</th><th>Commission</th><th>Part artiste</th></tr></thead><tbody>{data.xaf.items.map(item=><tr key={JSON.stringify([item.title,item.releaseType])}><td>{item.title} · {item.releaseType}</td><td>{fmt(item.purchases)}</td><td>{fmt(item.gross)}</td><td>{fmt(item.commission)}</td><td>{fmt(item.net)}</td></tr>)}</tbody></table></div>}
 </section>
 </>}
 <section className={styles.panel}><h2><Calculator size={22}/> Simulation de retrait</h2><p>Seuil de démonstration : 5 000 FCFA XAF. Aucun frais fournisseur n’est annoncé et aucun débit, réservation de solde ou transfert n’a lieu.</p>
 <form className={styles.form} onSubmit={e=>{e.preventDefault();const value=Number(amount);if(Number.isSafeInteger(value)&&value>=1&&value<=1000000){setRequest({action:"QUOTE",currency,amount:value});setRevision(n=>n+1);}}}>
 <label>Montant FCFA<input type="number" value={amount} min={1} max={1000000} step={1} required onChange={e=>setAmount(e.target.value)}/></label>
 <label>Devise<select value={currency} onChange={e=>setCurrency(e.target.value as Currency)}><option value="XAF">XAF – Afrique centrale</option><option value="XOF">XOF – Afrique de l’Ouest (non activé)</option></select></label>
 <button disabled={busy||!amount}>Calculer sans effectuer de retrait</button>
 </form>
 {quote&&<div role="status" className={quote.eligible?styles.note:styles.error}><div><strong>{quote.eligible?"Éligible à la simulation":"Simulation non éligible"}</strong><p>{messages[quote.reason]}</p><p>Montant demandé : {fmt(quote.amount)} FCFA {quote.currency}. Débit réel : 0 FCFA.</p></div></div>}
 </section>
 <section className={styles.panel}><h2>Revenus et moyen de versement</h2><p>Le relevé des ventes confirmées reste entièrement séparé de la simulation. Ton compte Mobile Money reste à vérifier avant tout versement futur.</p><div className={styles.row}><Link className={styles.link} href="/artist-studio/workspace/revenues">Relevé des ventes confirmées</Link><Link className={styles.link} href="/artist-studio/workspace/mobile-money">Préparer Mobile Money</Link></div></section>
 </>;
}
export function MusicPayWorkspace(){
 const account=useListenerAccount();
 return <main className={styles.page}><header className={styles.hero}><Link href="/dashboard" className={styles.back}><ArrowLeft size={16}/> Mon espace artiste</Link><div className={styles.badge}><Wallet size={18}/> MUSIC PAY · TEST LOCAL</div><h1>Mes revenus de démonstration</h1><p>Comprendre tes ventes et calculer un retrait sans déplacer d’argent réel.</p></header>
 {account?.status==="authenticated"&&account.profile?.userId?<Simulation key={account.profile.userId}/>:
 account?.status==="loading"?<p role="status">Vérification de ta session…</p>:account?.status==="guest"?<section className={styles.panel}><h2>Connecte-toi</h2><Link href="/login" className={styles.link}>Se connecter</Link></section>:<p role="alert">Music Pay est indisponible dans cet environnement.</p>}
 </main>;
}
