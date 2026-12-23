"use client";
import {useId} from "react";
import styles from "./CulturalHome.module.css";

// Abstract original geometric composition, not artwork attributed to an artist.
export function RhythmArtwork({seed,hero=false,label}:{seed:string;hero?:boolean;label:string}){
 const id=useId().replace(/:/g,"");
 const colors=[["#de6b39","#f7be60","#497d6a"],["#a75d41","#f2b45d","#6f9c88"],["#dc8243","#dbb95d","#427760"]];
 const [warm,gold,green]=colors[[...seed].reduce((n,c)=>n+c.charCodeAt(0),0)%colors.length]!;
 const gradient=id+"gradient";
 return <div className={styles.rhythmArt} data-hero={hero} aria-hidden="true">
  <svg viewBox="0 0 260 190" preserveAspectRatio="xMidYMid slice" className={styles.rhythmSvg} focusable="false">
   <defs><linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2b1b16"/><stop offset="1" stopColor="#0e1719"/></linearGradient></defs>
   <rect width="260" height="190" fill={"url(#"+gradient+")"}/>
   <g fill="none" stroke={green} opacity=".45" strokeWidth="1.6">{[0,1,2,3,4,5].map(i=><path key={i} d={`M-10 ${25+i*11} Q55 ${-1+i*11} 119 ${27+i*11} T270 ${22+i*11}`}/>)}</g>
   <g className={styles.ringMotion}>
    <circle cx="150" cy="96" r="74" fill="#1a1918" stroke={warm} strokeWidth="1.3"/>
    <circle cx="150" cy="96" r="65" fill="none" stroke={warm} strokeWidth="7" strokeDasharray="2 9"/>
    <circle cx="150" cy="96" r="55" fill="none" stroke={gold} strokeWidth="1.5"/>
    <circle cx="150" cy="96" r="49" fill="none" stroke={green} strokeWidth="2.4" strokeDasharray="18 5 4 5"/>
    <circle cx="150" cy="96" r="36" fill={warm}/><circle cx="150" cy="96" r="25" fill="#1a1b19" stroke={gold} strokeWidth="2"/>
    <circle cx="150" cy="96" r="6" fill={gold}/>
    {[0,1,2,3,4,5,6,7].map(i=><path key={i} transform={`rotate(${i*45} 150 96)`} d="M150 26l4 11-4 4-4-4z" fill={gold}/>)}
   </g>
   <g fill={gold} opacity=".92" className={styles.soundBars}>{[16,28,43,32,18,39,24].map((h,i)=><rect key={i} x={18+i*7} y={156-h/2} width="4" height={h} rx="2" style={{animationDelay:(i*-.13)+"s"}}/>)}</g>
   <g fill={warm}>{[0,1,2,3,4].map(i=><path key={i} d={`M${218+i*9} 18l4 4-4 4-4-4z`}/>)}</g>
  </svg>
  <span className={styles.artBrand}>KÖDÖRÖ · MUSIC</span><span className={styles.artLabel}>{label}</span>
 </div>;
}
