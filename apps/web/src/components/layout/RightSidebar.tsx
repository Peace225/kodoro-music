"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useState} from "react";
import {ArrowUpRight,CalendarDays,Landmark,Disc3} from "lucide-react";
import {catalogApi,CatalogApiError} from "@/features/catalog/services/catalog-api";
import styles from "./RightSidebar.module.css";
import {PublicExcerptButton} from "@/features/catalog/components/PublicExcerptButton";
import type {CatalogRelease} from "@/features/catalog/services/catalog-contract";

// These are the existing decorative scene photographs, not cover art or artist portraits.
const DISCOVERY_IMAGE="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80";
const THUMBNAILS=[
 "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80",
 "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80",
 "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600&auto=format&fit=crop&q=80",
 "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80",
];
type Item={release:CatalogRelease;artist:string;recordingId:string|null};
async function loadSelection(signal:AbortSignal):Promise<Item[]>{
 const list=await catalogApi.releases({page:1,limit:5},signal);
 const rows=await Promise.all(list.items.map(async (release):Promise<Item|null>=>{
  try{
   const detail=await catalogApi.release(release.slug,{page:1,limit:5},signal);
   if(detail.release.id!==release.id||detail.release.slug!==release.slug||detail.release.track_count<1)return null;
   return {release:detail.release,artist:[...new Set(detail.artists.items.map(a=>a.stage_name))].join(" · ")||"Artiste non renseigné",recordingId:detail.tracks.items[0]?.recording_id??null};
  }catch(e){if(e instanceof CatalogApiError&&e.status===404)return null;throw e;}
 }));
 return rows.filter((row):row is Item=>row!==null);
}
export function RightSidebar(){
 const [items,setItems]=useState<Item[]|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  let disposed=false;let active:AbortController|null=null;
  function refresh(){
   if(disposed||active||document.visibilityState==="hidden")return;
   const c=new AbortController();active=c;
   void loadSelection(c.signal).then(rows=>{if(!disposed&&!c.signal.aborted){setItems(rows);setFailed(false);}}).catch(()=>{if(!disposed&&!c.signal.aborted){setItems([]);setFailed(true);}}).finally(()=>{if(active===c)active=null;});
  }
  refresh();window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
  const timer=window.setInterval(refresh,60000);
  return ()=>{disposed=true;active?.abort();window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.clearInterval(timer);};
 },[]);
 const featured=items?.[0];
 // If there is only one release, it can be discovered in both visual sections.
 const selection=items&&items.length>1?items.slice(1,5):items??[];
 return (
  <aside className={styles.rail} aria-label="Découverte musicale">
   <section aria-label="À découvrir">
    <div className={styles.sectionHeading}>
     <h2>À découvrir</h2>
     <Link href="/catalog" className="text-xs text-orange-400">Tout voir</Link>
    </div>
    <Link href={featured?"/catalog/releases/"+featured.release.slug:"/catalog"} className={styles.heroCard}>
     <Image src={DISCOVERY_IMAGE} alt="" fill sizes="260px" className={styles.heroImage}/>
     <div className={styles.heroShade}/>
     <span className={styles.badge}><Disc3 size={13}/> KÖDÖRÖ</span>
     <div className={styles.heroCopy}>
      <p className="text-[10px] uppercase tracking-widest text-orange-400">{featured?"Sortie à découvrir":"Découverte musicale"}</p>
      <h3 className={styles.heroTitle}>{featured?featured.release.title:"Le son de nos racines"}</h3>
      <p className="mt-1 break-words text-xs text-zinc-300">{featured?featured.artist:"Explorer le catalogue"}</p>
      <p className="mt-2 text-[10px] text-zinc-300">Illustration de scène</p><span className={styles.heroArrow}><ArrowUpRight size={17}/></span>
     </div>
    </Link>
    {featured?.recordingId&&<div className={styles.featuredListen}><PublicExcerptButton key={featured.recordingId} recordingId={featured.recordingId} appearance="card"/></div>}
   </section>
   <section aria-label="Sélection musicale">
    <div className={styles.sectionHeading}><h2>Sélection musicale</h2><span className={styles.smallTag}>Sorties</span></div>
    {items===null&&<p role="status" className="text-xs text-zinc-400">Chargement des sorties…</p>}
    {failed&&<p role="alert" className="text-xs text-zinc-400">Sélection momentanément indisponible.</p>}
    {items?.length===0&&!failed&&<p className="text-xs text-zinc-400">Les prochaines sorties publiées seront affichées ici.</p>}
    <div className={styles.selection}>
     {selection.map(({release,artist,recordingId},i)=><article key={release.id} className={styles.selectionItem}>
      <Link href={"/catalog/releases/"+release.slug} className={styles.trackLink}>
       <div className={styles.thumb}>
        <Image src={THUMBNAILS[i%THUMBNAILS.length]!} alt="" fill sizes="48px" className={styles.thumbnail}/>
        <Disc3 className="absolute bottom-1 right-1 text-white/80" size={13}/>
       </div>
       <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">{release.title}</p>
        <p className="mt-1 truncate text-[11px] text-zinc-400">{artist}</p>
       </div>
       <ArrowUpRight size={14} className={styles.trackArrow}/>
      </Link>
      {recordingId&&<div className={styles.railPreview}><PublicExcerptButton key={recordingId} recordingId={recordingId}/></div>}
     </article>)}
    </div>
    {selection.length>0&&<p className="mt-3 text-[10px] text-zinc-500">Visuels d’illustration · sorties publiées</p>}
   </section>
      <Link href="/live"
        className={styles.liveCard}>
        <CalendarDays className="mb-3 h-6 w-6 text-orange-400" />
        <p className="text-sm font-bold">Music Live</p>
        <p className="mt-2 text-xs text-zinc-400">
          Concerts, festivals et événements musicaux.
        </p>
        <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-orange-400">
          Voir les événements
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </Link>

      <Link href="/heritage"
        className={styles.heritageCard}>
        <Landmark className="mb-3 h-6 w-6 text-teal-400" />
        <p className="text-sm font-bold">Music Heritage</p>
        <p className="mt-2 text-xs text-zinc-400">
          Découvrez nos racines musicales.
        </p>
        <ArrowUpRight className="mt-3 h-4 w-4 text-teal-400" />
      </Link>
  </aside>
 );
}
