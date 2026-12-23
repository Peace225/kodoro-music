"use client";

import {motion,useReducedMotion} from "framer-motion";
import {TrendingUp,Headphones,ChartNoAxesCombined,Wallet,ArrowUpRight} from "lucide-react";
import Link from "next/link";
import {HomeArtistShelf,type ShelfArtist} from "./HomeArtistShelf";
import styles from "./HomeCharts.module.css";

// These are real published artist credits, not popularity scores.
// No listening history, simulated sales or private wallet data is used.
export function HomeCharts({artists}:{artists:readonly ShelfArtist[]}){
 const reduced=useReducedMotion();
 return <section id="classements" aria-labelledby="kodoro-charts-title" className={styles.root}>
   <header className={styles.header}>
    <div><p className={styles.eyebrow}>KÖDÖRÖ CHARTS · RCA & AFRIQUE CENTRALE</p><h2 id="kodoro-charts-title">Les classements musicaux</h2><p className={styles.intro}>Découvrez les talents qui font vibrer notre scène.</p></div>
    <span className={styles.status}><span aria-hidden="true"/>Classements à venir</span>
   </header>
   <motion.section aria-labelledby="chart-trending" className={styles.shelfSection} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.25}}>
    <div className={styles.shelfHeading}><div><span className={styles.chartMark}><TrendingUp size={17} aria-hidden="true"/> CETTE SEMAINE</span><h3 id="chart-trending">Artistes en tendance</h3></div><Link href="/catalog">Tout afficher <ArrowUpRight size={14} aria-hidden="true"/></Link></div>
    <p className={styles.shelfNote}>Sélection découverte · non classée. Le classement sera disponible après des écoutes vérifiées.</p>
    <HomeArtistShelf artists={artists} label="Découvrir les artistes en attendant les tendances" empty="Les artistes du catalogue apparaîtront ici après leur première publication."/>
   </motion.section>
   <motion.section aria-labelledby="chart-listened" className={styles.shelfSection} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.25}}>
    <div className={styles.shelfHeading}><div><span className={styles.chartMark}><Headphones size={17} aria-hidden="true"/> TOP ÉCOUTES</span><h3 id="chart-listened">Artistes les plus écoutés</h3></div><Link href="/catalog">Tout afficher <ArrowUpRight size={14} aria-hidden="true"/></Link></div>
    <p className={styles.shelfNote}>Pas encore de données d’écoute agrégées. Sélection découverte non classée.</p>
    <HomeArtistShelf artists={artists} label="Découvrir les titres des artistes" empty="Des titres publiés seront proposés ici en attendant les statistiques."/>
   </motion.section>
   <div className={styles.grid}>
    <article className={styles.card} data-tone="gold" aria-labelledby="chart-sold"><div className={styles.top}><span className={styles.icon}><ChartNoAxesCombined size={22} aria-hidden="true"/></span><span className={styles.scope}>Top ventes</span></div><h3 id="chart-sold">Artistes les plus vendus</h3><p className={styles.description}>Achats réels confirmés, sans les achats simulés.</p><div className={styles.empty}><p>En attente de ventes réelles confirmées.</p></div></article>
    <article className={styles.card} data-tone="violet" aria-labelledby="chart-paid"><div className={styles.top}><span className={styles.icon}><Wallet size={22} aria-hidden="true"/></span><span className={styles.scope}>Impact artistique</span></div><h3 id="chart-paid">Artistes rémunérés</h3><p className={styles.description}>Versements réels vérifiés, avec l’accord des artistes.</p><div className={styles.empty}><p>En attente de versements réels. Aucun montant privé affiché.</p></div></article>
   </div>
   <footer className={styles.footer}><span>Les données de démonstration ne sont pas classées.</span><Link href="/artist-studio">Découvrir l’espace artiste <ArrowUpRight size={14} aria-hidden="true"/></Link></footer>
 </section>;
}
