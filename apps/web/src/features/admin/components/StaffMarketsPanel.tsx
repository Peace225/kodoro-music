"use client";
import {Globe2,ShieldCheck,Wallet,MapPin} from "lucide-react";
import {CATALOG_MARKETS} from "../../catalog/data/catalog-market";
import styles from "./StaffDashboard.module.css";
export function StaffMarketsPanel(){
 return <div className={styles.overview} aria-label="Marchés et devises">
  <section className={styles.panel}><div className={styles.sectionTitle}><div><h2><Globe2 className="inline mr-2" size={21} aria-hidden="true"/>Stratégie multi-pays</h2><p>Super-administration : catalogue commun, scènes nationales et préparation des marchés.</p></div><span className={styles.mutedBadge}>Super-admin</span></div>
  <div className={styles.note}><ShieldCheck size={20} aria-hidden="true"/><div><strong>Aucune activation financière réelle</strong><p>Les comptes et ventes de démonstration existants restent inchangés. La sélection d’un pays dans le catalogue n’attribue pas de devise de paiement.</p></div></div></section>
  <div className={styles.metricGrid}>{Object.values(CATALOG_MARKETS).map(m=><article key={m.country} className={styles.serviceCard}><span className={styles.serviceIcon}><MapPin size={19} aria-hidden="true"/></span><h3>{m.name}</h3><strong>{m.currency}</strong><p>{m.region} · {m.country}</p><p>Découverte du catalogue : disponible en local.</p><p>{m.country==="CF"?"Test commercial XAF existant.":"Ventes et retraits XOF en préparation, non activés."}</p><p>Prestataires à étudier : {m.providers.join(" · ")}</p></article>)}</div>
  <section className={styles.panel}><div className={styles.sectionTitle}><div><h2><Wallet className="inline mr-2" size={20} aria-hidden="true"/>Séparation financière à finaliser</h2><p>Les futurs registres XOF et XAF seront distincts. Aucun solde n’est converti ni ajouté à un autre marché.</p></div></div><div className={styles.note}><ShieldCheck size={20} aria-hidden="true"/><div><strong>Commission et seuil de retrait</strong><p>La configuration actuelle concerne le système XAF de préparation. Les politiques XOF, les frais des prestataires et le règlement des artistes doivent être validés avant ouverture commerciale en Côte d’Ivoire.</p></div></div></section>
 </div>;
}
