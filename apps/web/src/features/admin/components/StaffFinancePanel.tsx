"use client";
import {useEffect,useRef,useState} from "react";
import {ChartNoAxesCombined,Coins,RefreshCw,ShieldCheck,Wallet} from "lucide-react";
import {parseFinanceSummary,type FinanceSummary} from "../services/staff-finance-contract";
import styles from "./StaffDashboard.module.css";
const amount=(v:string)=>BigInt(v).toLocaleString("fr-FR")+" FCFA";
const count=(v:string)=>BigInt(v).toLocaleString("fr-FR");
function Tile({label,value,detail}:{label:string;value:string;detail:string}){
 return <article className={styles.serviceCard}><h3>{label}</h3><strong className="break-words">{value}</strong><p>{detail}</p></article>;
}
export function StaffFinancePanel(){
 const [data,setData]=useState<FinanceSummary|null>(null),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false);
 const active=useRef<AbortController|null>(null);
 async function load(){
  if(active.current)return;
  const c=new AbortController();active.current=c;setLoading(true);setFailed(false);setData(null);
  try{
   const response=await fetch("/api/local-staff/finance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"READ"}),cache:"no-store",redirect:"error",signal:c.signal});
   if(!response.ok)throw Error("Finance");
   const summary=parseFinanceSummary(await response.json());
   if(!summary)throw Error("Finance");
   if(!c.signal.aborted)setData(summary);
  }catch{if(!c.signal.aborted)setFailed(true);}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setLoading(false);}
 }
 useEffect(()=>{void load();return()=>{active.current?.abort();active.current=null;};},[]);
 return <div className={styles.overview} aria-label="Suivi financier privé">
  <section className={styles.panel}>
   <div className={styles.sectionTitle}><div><h2>Ventes & trésorerie</h2><p>Suivi agrégé en FCFA. Accès super-admin et responsable financier uniquement.</p></div><button type="button" disabled={loading} onClick={()=>void load()} className={styles.iconButton}><RefreshCw size={16} aria-hidden="true"/>Actualiser le suivi</button></div>
   <div className={styles.note}><ShieldCheck size={20} aria-hidden="true"/><div><strong>Lecture seule · environnement local</strong><p>Aucun encaissement ni retrait réel. Les lignes de simulation ne sont jamais comptées comme des recettes.</p></div></div>
   {loading&&<p role="status" className={styles.feedback}>Vérification du registre…</p>}
   {failed&&<p role="alert" className={styles.error}>Le registre financier ne peut pas être vérifié. Aucun montant n’est affiché.</p>}
  </section>
  {data&&<>
   <section className={styles.panel} aria-label="Registre de ventes confirmées">
    <div className={styles.sectionTitle}><div><h2><ChartNoAxesCombined size={19} aria-hidden="true" className="inline mr-2"/>Registre de ventes confirmées</h2><p>Reçus enregistrés, hors ventes annulées et hors simulation. Aucun paiement fournisseur n’est activé.</p></div><span className={styles.mutedBadge}>XAF</span></div>
    <div className={styles.metricGrid}>
     <Tile label="Ventes confirmées" value={count(data.ledger.sales)} detail="Reçus non annulés"/>
     <Tile label="Montant brut" value={amount(data.ledger.gross)} detail="Total du registre confirmé"/>
     <Tile label="Commission KÖDÖRÖ" value={amount(data.ledger.commission)} detail="Commission enregistrée après frais et taxes"/>
     <Tile label="Frais" value={amount(data.ledger.fees)} detail="Frais enregistrés"/>
     <Tile label="Taxes" value={amount(data.ledger.taxes)} detail="Taxes enregistrées"/>
     <Tile label="Part artistes nette" value={amount(data.ledger.artistNet)} detail="Après frais, taxes et commission"/>
     <Tile label="Ventes annulées" value={count(data.ledger.reversed)} detail="Exclues des montants ci-dessus"/>
    </div>
   </section>
   <section className={styles.panel} aria-label="Revenus et retraits artistes">
    <div className={styles.sectionTitle}><div><h2><Wallet size={19} aria-hidden="true" className="inline mr-2"/>Revenus et retraits artistes</h2><p>Registre des créances artistiques. Les sommes disponibles ne constituent pas des retraits exécutés.</p></div><span className={styles.mutedBadge}>Mobile Money inactif</span></div>
    <div className={styles.metricGrid}>
     <Tile label="Revenus en attente" value={amount(data.ledger.pending)} detail="Part nette non réglée"/>
     <Tile label="Revenus disponibles au registre" value={amount(data.ledger.available)} detail="Aucun ordre de versement émis"/>
     <Tile label="Comptes Mobile Money non vérifiés" value={count(data.unverifiedBeneficiaries)} detail="Aucun numéro personnel exposé"/>
     <Tile label="Seuil de retrait du système actuel" value={amount(String(data.withdrawalThreshold))} detail="Retraits désactivés"/>
    </div>
   </section>
   <section className={styles.panel} aria-label="Achats de démonstration">
    <div className={styles.sectionTitle}><div><h2><Coins size={19} aria-hidden="true" className="inline mr-2"/>Achats de démonstration</h2><p>Ces chiffres proviennent du parcours local de test et n’alimentent aucun classement commercial public.</p></div><span className={styles.goodBadge}>Simulation uniquement</span></div>
    <div className={styles.metricGrid}>
     <Tile label="Offres de test actives" value={count(data.simulation.offersEnabled)} detail="Offres encore éligibles"/>
     <Tile label="Achats simulés" value={count(data.simulation.purchases)} detail="Transactions de démonstration"/>
     <Tile label="Droits d’écoute actifs" value={count(data.simulation.activeRights)} detail="Achats locaux toujours visibles et non révoqués"/>
     <Tile label="Valeur simulée" value={amount(data.simulation.simulatedGross)} detail="Montant fictif, pas une recette"/>
     <Tile label="Débits réels" value={amount(data.simulation.charged)} detail="Aucun paiement réel"/>
    </div>
   </section>
  </>}
 </div>;
}
