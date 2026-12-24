"use client";
import {ArrowUpRight,AudioLines,Check,Globe2} from "lucide-react";
import {CATALOG_MARKETS,type MarketFilter} from "../data/catalog-market";
import styles from "./CatalogMarketFilter.module.css";

function SceneMark({country}:{country:MarketFilter}){
 if(country==="CI")return <svg className={styles.flag} aria-hidden="true" focusable="false" viewBox="0 0 90 60"><rect width="30" height="60" fill="#F77F00"/><rect x="30" width="30" height="60" fill="#FFFFFF"/><rect x="60" width="30" height="60" fill="#009E60"/></svg>;
 if(country==="CF")return <svg className={styles.flag} aria-hidden="true" focusable="false" viewBox="0 0 90 60"><rect width="90" height="15" fill="#003082"/><rect y="15" width="90" height="15" fill="#FFFFFF"/><rect y="30" width="90" height="15" fill="#289728"/><rect y="45" width="90" height="15" fill="#FFCE00"/><rect x="37.5" width="15" height="60" fill="#D21034"/><path d="M13.5 1.5l1.8 5.2h5.5l-4.4 3.2 1.7 5.2-4.6-3.2-4.5 3.2 1.7-5.2-4.4-3.2h5.5z" fill="#FFCE00"/></svg>;
 return <span className={styles.globe}><Globe2 size={29} strokeWidth={1.65} aria-hidden="true"/></span>;
}
export function CatalogMarketFilter({value,onChange,compact=false}:{value:MarketFilter;onChange:(country:MarketFilter)=>void;compact?:boolean}){
 const options=[{value:"" as const,name:"Toutes les scènes",region:"Catalogue commun"},...Object.values(CATALOG_MARKETS).map(m=>({value:m.country,name:m.name,region:m.region}))];
 return <section className={styles.root} data-compact={compact} aria-label="Scènes musicales par pays">
  <div className={styles.heading}>{!compact&&<span className={styles.headingIcon}><Globe2 size={22} strokeWidth={1.8} aria-hidden="true"/></span>}<div>{!compact&&<p className={styles.eyebrow}>UNE MUSIQUE · PLUSIEURS CULTURES</p>}<h2>Les scènes d’Afrique</h2>{!compact&&<p className={styles.subtitle}>Explore les artistes et sorties publiées.</p>}</div></div>
  <div className={styles.options}>{options.map(option=><button type="button" key={option.value} data-scene={option.value||"all"} aria-pressed={value===option.value} className={styles.card} onClick={()=>onChange(option.value)}>
   <span className={styles.pattern} aria-hidden="true"/>
   <span className={styles.cardTop}><span className={styles.mark}><SceneMark country={option.value}/></span><span className={styles.stateIcon} aria-hidden="true">{value===option.value?<Check size={17} strokeWidth={2.5}/>:<ArrowUpRight size={18}/>}</span></span>
   <span className={styles.cardText}><strong>{option.name}</strong>{!compact&&<small>{option.region}</small>}</span>
   <span className={styles.wave} aria-hidden="true"><AudioLines size={22} strokeWidth={1.5}/></span>
  </button>)}</div>
  {value&&<p className={styles.note}>{compact?"Filtre de découverte uniquement, sans changement de devise.":"Sorties créditant au moins un artiste du pays choisi. Ce filtre ne change ni ta résidence ni ta devise de paiement."}</p>}
 </section>;
}
