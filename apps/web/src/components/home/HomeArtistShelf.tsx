"use client";

import Link from "next/link";
import {useRef} from "react";
import {ArrowUpRight,ChevronLeft,ChevronRight,UserRound} from "lucide-react";
import styles from "./HomeArtistShelf.module.css";

export type ShelfArtist={id:string;slug:string;name:string};
const tones=["terra","forest","gold","violet"] as const;

function artistInitial(name:string){
 return name.trim().split(/\s+/u).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]??"").join("").toLocaleUpperCase("fr");
}
export function HomeArtistShelf({artists,label,empty,showPlaceholders=false}:{artists:readonly ShelfArtist[];label:string;empty:string;showPlaceholders?:boolean}){
 const rail=useRef<HTMLDivElement>(null);
 const unique=[...new Map(artists.map(artist=>[artist.id,artist])).values()].slice(0,12);
 const scroll=(direction:number)=>{
  const element=rail.current;
  if(element)element.scrollBy({left:direction*Math.max(160,element.clientWidth*.8),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 };
 if(unique.length===0){
  if(showPlaceholders)return <div className={styles.placeholderShelf}>
    <div className={styles.rail} aria-hidden="true">
     {[0,1,2,3].map(index=><div key={index} className={styles.item}><div className={styles.placeholderCard}>
      <span className={styles.placeholderPortrait} data-chart-placeholder="true"><UserRound size={38}/></span><span className={styles.placeholderLine}/><span className={styles.placeholderLineShort}/>
     </div></div>)}
    </div>
    <p className={styles.placeholderCaption}>{empty}</p>
   </div>;
  return <div className={styles.empty}><UserRound size={26} aria-hidden="true"/><p>{empty}</p></div>;
 }
 return <div className={styles.shelf}>
  {unique.length>4&&<div className={styles.controls}>
   <button type="button" aria-label={"Précédents · "+label} onClick={()=>scroll(-1)}><ChevronLeft size={19} aria-hidden="true"/></button>
   <button type="button" aria-label={"Suivants · "+label} onClick={()=>scroll(1)}><ChevronRight size={19} aria-hidden="true"/></button>
  </div>}
  <div ref={rail} className={styles.rail} role="list" aria-label={label}>
   {unique.map(artist=><div role="listitem" key={artist.id} className={styles.item}>
    <Link href={"/catalog/artists/"+artist.slug} className={styles.card}>
     <span className={styles.portrait} data-tone={tones[Array.from(artist.id).reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%tones.length]} aria-hidden="true">
      <span className={styles.ring}/><span className={styles.initial}>{artistInitial(artist.name)||<UserRound size={45}/>}</span>
      <span className={styles.open}><ArrowUpRight size={19}/></span>
     </span>
     <strong>{artist.name}</strong><span className={styles.subtitle}>Artiste · Voir ses titres</span>
    </Link>
   </div>)}
  </div>
 </div>;
}
