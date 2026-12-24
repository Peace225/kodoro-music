"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {motion,useReducedMotion} from "framer-motion";
import {ArrowUpRight,Music2,RefreshCw,AudioLines} from "lucide-react";
import {CatalogMarketFilter} from "@/features/catalog/components/CatalogMarketFilter";
import {CATALOG_MARKETS,type MarketFilter} from "@/features/catalog/data/catalog-market";
import {catalogApi,CatalogApiError} from "@/features/catalog/services/catalog-api";
import type {CatalogRelease,CatalogReleaseType} from "@/features/catalog/services/catalog-contract";

import styles from "./CulturalHome.module.css";
import {RhythmArtwork} from "./RhythmArtwork";
import {HomePurchaseAction} from "./HomePurchaseAction";
import {HomeCharts} from "./HomeCharts";
import {HomeArtistShelf} from "./HomeArtistShelf";
import {PublicExcerptButton} from "@/features/catalog/components/PublicExcerptButton";

type Filter="ALL"|CatalogReleaseType;
type HomeArtist={id:string;slug:string;name:string};
type HomeRelease={release:CatalogRelease;artists:string[];artistLinks:HomeArtist[];recordingId:string|null};
type Result={filter:Filter;genre:string;country:MarketFilter;status:"ready";items:HomeRelease[]}|{filter:Filter;genre:string;country:MarketFilter;status:"failed"};
type HomeGenre={id:string;slug:string;name:string};
const filters:Array<{value:Filter;label:string}>=[
 {value:"ALL",label:"Tout"},{value:"SINGLE",label:"Singles"},{value:"EP",label:"EP"},{value:"ALBUM",label:"Albums"},
];
const labels:Record<CatalogReleaseType,string>={SINGLE:"Single",EP:"EP",ALBUM:"Album"};
const date=new Intl.DateTimeFormat("fr-CF",{dateStyle:"medium",timeZone:"Africa/Bangui"});

// The local publication service supplies this exact attribution in the public
// release description. Other descriptions are not treated as record labels.
function publisher(release:CatalogRelease){
 const m=release.slug.startsWith("local-")?release.description?.match(/^Publié par (.+) · Catalogue de test local$/):null;
 return m?.[1]?.trim()||null;
}
function Credit({release,artists}:{release:CatalogRelease;artists:string[]}){
 const label=publisher(release);
 return <div className="space-y-2">
  <p className="break-words text-sm font-medium text-zinc-200"><span className="text-zinc-400">Artiste : </span>{artists.join(" · ")||"Artiste non renseigné"}</p>
  {label&&<p className="flex flex-wrap items-center gap-1.5 break-words text-xs font-semibold text-orange-300"><span className="rounded-md border border-orange-400/25 bg-orange-500/10 p-1.5"><AudioLines size={13} aria-hidden="true"/></span><span>Publié par <span className="font-bold">{label}</span></span></p>}
 </div>;
}
function ReleaseArt({release,hero=false}:{release:CatalogRelease;hero?:boolean}){
 return <RhythmArtwork seed={release.id} hero={hero} label={labels[release.type]}/>;
}

function DiscoveryCharts({artists}:{artists:HomeArtist[]}){
 return <section aria-label="Artistes à découvrir" className={styles.discovery}>
  <div className={styles.sectionHeader}><div><span>LA SCÈNE D’ICI</span><h2>Artistes à découvrir</h2></div><Link href="/catalog" className={styles.textLink}>Tous les artistes <ArrowUpRight size={15}/></Link></div>
  <HomeArtistShelf artists={artists} label="Artistes à découvrir" empty="Les artistes apparaîtront ici après la publication de leurs sorties."/>
 </section>;
}

async function loadLatest(filter:Filter,genre:string,country:MarketFilter,signal:AbortSignal):Promise<HomeRelease[]>{
 const listing=await catalogApi.releases({page:1,limit:8,...(filter==="ALL"?{}:{type:filter}),...(genre?{genre}:{}),...(country?{country}:{})},signal);
 // Resolve credit information from the same public views. A source withdrawn
 // between listing and detail must not be shown. Never query draft/audio storage.
 const items=await Promise.all(listing.items.map(async (release):Promise<HomeRelease|null>=>{
  try{
   const detail=await catalogApi.release(release.slug,{page:1,limit:8},signal);
   if(detail.release.id!==release.id||detail.release.slug!==release.slug||
     detail.release.track_count<1||(filter!=="ALL"&&detail.release.type!==filter))return null;
   return {release:detail.release,artists:[...new Set(detail.artists.items.map(a=>a.stage_name))],artistLinks:detail.artists.items.map(a=>({id:a.artist_id,slug:a.slug,name:a.stage_name})),recordingId:detail.tracks.items[0]?.recording_id??null};
  }catch(error){
   if(error instanceof CatalogApiError&&error.status===404)return null;
   throw error;
  }
 }));
 return items.filter((item):item is HomeRelease=>item!==null);
}

export function LiveHomeDiscovery(){
 const reduced=useReducedMotion();
 const [filter,setFilter]=useState<Filter>("ALL");
 const [genre,setGenre]=useState("");
 const [country,setCountry]=useState<MarketFilter>("");
 const [genres,setGenres]=useState<HomeGenre[]|null>(null),[genreError,setGenreError]=useState(false);
 const [result,setResult]=useState<Result|null>(null);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();setGenreError(false);
  void catalogApi.genres({page:1,limit:12},controller.signal).then(result=>{if(!controller.signal.aborted)setGenres(result.items);}).catch(()=>{if(!controller.signal.aborted){setGenres(null);setGenreError(true);}});
  return ()=>controller.abort();
 },[revision]);
 useEffect(()=>{
  let disposed=false;
  let active:AbortController|null=null;
  function refresh(){
   if(disposed||active)return;
   const request=new AbortController();
   active=request;
   void loadLatest(filter,genre,country,request.signal).then(items=>{
    if(!disposed&&!request.signal.aborted)setResult({filter,genre,country,status:"ready",items});
   }).catch(()=>{
    if(!disposed&&!request.signal.aborted)setResult({filter,genre,country,status:"failed"});
   }).finally(()=>{if(active===request)active=null;});
  }
  function refreshVisible(){if(document.visibilityState!=="hidden")refresh();}
  refresh();
  const timer=window.setInterval(refreshVisible,60_000);
  window.addEventListener("focus",refreshVisible);
  document.addEventListener("visibilitychange",refreshVisible);
  return ()=>{
   disposed=true;active?.abort();
   window.clearInterval(timer);
   window.removeEventListener("focus",refreshVisible);
   document.removeEventListener("visibilitychange",refreshVisible);
  };
 },[filter,genre,country,revision]);
 const current=result?.filter===filter&&result.genre===genre&&result.country===country?result:null;
 const rows=current?.status==="ready"?current.items:[];
 const spotlight=rows[0];
 const artists=[...new Map(rows.flatMap(r=>r.artistLinks).map(a=>[a.id,a])).values()].slice(0,8);
 return <div className={styles.discoveryRoot}>
  <div className={styles.welcome}>
   <div><p>{country?CATALOG_MARKETS[country].name+" · "+CATALOG_MARKETS[country].region:"CENTRAFRIQUE · CÔTE D’IVOIRE"}</p><span>Nos rythmes. Nos talents. Notre avenir.</span></div>
   <Link href="/artist-studio" className={styles.joinLink}>Un espace pour les artistes <ArrowUpRight size={15}/></Link>
  </div>
  <CatalogMarketFilter compact value={country} onChange={next=>{if(next!==country){setResult(null);setCountry(next);}}}/>
  <div className={styles.featuredRow}>
  <section aria-label="À la une" className={styles.hero}>
   <motion.div key={spotlight?.release.id??"empty"} initial={reduced?false:{opacity:0,y:9}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.35}} className={styles.heroContent}>
    <span className={styles.kicker}><span className={styles.dot}/> {spotlight?"NOUVELLE SORTIE À LA UNE":"DÉCOUVRIR KÖDÖRÖ MUSIC"}</span>
    <h1>{spotlight?spotlight.release.title:"Le son de nos racines."}</h1>
    {spotlight?<><Credit release={spotlight.release} artists={spotlight.artists}/><p className={styles.metadata}>{labels[spotlight.release.type]} · {spotlight.release.track_count} piste(s) · <time dateTime={spotlight.release.published_at}>{date.format(new Date(spotlight.release.published_at))}</time></p></>:<p className={styles.metadata}>Les nouvelles sorties validées du catalogue apparaissent ici.</p>}
    <div className={styles.actions}>
     {spotlight?.recordingId&&<PublicExcerptButton key={spotlight.recordingId} recordingId={spotlight.recordingId} appearance="hero"/>}
     {spotlight?<HomePurchaseAction key={spotlight.release.id} releaseId={spotlight.release.id} slug={spotlight.release.slug} title={spotlight.release.title}/>:<Link href="/catalog" className={styles.detailLink}>Explorer le catalogue<ArrowUpRight size={16}/></Link>}
    </div>
   </motion.div>
   <div className={styles.heroArt}><RhythmArtwork seed={spotlight?.release.id??"kodoro"} hero label={spotlight?labels[spotlight.release.type]:"KÖDÖRÖ"}/></div>
  </section>
  <DiscoveryCharts artists={artists}/>
  </div>
  <section aria-label="Nouvelles sorties" aria-busy={!current} className={styles.newReleases}>
   <div className={styles.sectionHeader}>
    <div>
     <p className="text-[10px] font-bold uppercase tracking-[.2em] text-orange-400">Catalogue musical</p>
     <h2>Nouveaux sons</h2>
    </div>
    <div className="flex items-center gap-4">
     <button type="button" onClick={()=>setRevision(n=>n+1)} className="flex items-center gap-1 text-xs text-zinc-400"><RefreshCw size={14}/> Actualiser</button>
     <Link href="/catalog" className="flex items-center gap-1 text-xs font-semibold text-orange-400">Tout voir <ArrowUpRight size={14}/></Link>
    </div>
   </div>
   <nav aria-label="Type de sortie musicale" className={styles.filters}>
    {filters.map(item=><button key={item.value} type="button" aria-pressed={filter===item.value} onClick={()=>{if(filter!==item.value){setResult(null);setFilter(item.value);}}}>{item.label}</button>)}
   </nav>
   {!current&&<p role="status" className="rounded-xl border border-white/10 p-5 text-sm text-zinc-400">Chargement du catalogue…</p>}
   {current?.status==="failed"&&<p role="alert" className="rounded-xl border border-white/10 p-5 text-sm text-zinc-400">Le catalogue est momentanément indisponible. Réessaie dans un instant.</p>}
   {current?.status==="ready"&&rows.length===0&&<div className="rounded-2xl border border-white/10 p-7 text-center">
    <Music2 className="mx-auto mb-3 text-orange-400" aria-hidden="true"/>
    <p className="font-bold">Aucune sortie disponible pour le moment.</p>
    <p className="mt-1 text-sm text-zinc-400">Les titres apparaîtront après leur validation et publication.</p>
   </div>}
   {rows.length>0&&<div className={styles.releaseGrid} data-single={rows.length===1}>
    {rows.map(({release,artists,recordingId},index)=><motion.article key={release.id} className={styles.releaseCard}
      initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.25,delay:reduced?0:index*.04}}>
      <Link href={"/catalog/releases/"+release.slug} className={styles.coverLink} aria-label="Voir la pochette de la sortie"><ReleaseArt release={release}/></Link>
      <div className={styles.releaseInfo}>
       <p className={styles.releaseType}>{labels[release.type]} · {release.track_count} piste(s)</p>
       <Link href={"/catalog/releases/"+release.slug}><h3>{release.title}</h3></Link>
       <Credit release={release} artists={artists}/>
       {!publisher(release)&&release.description&&<p className={styles.metadata}>{release.description}</p>}
       <p className={styles.metadata}><time dateTime={release.published_at}>{date.format(new Date(release.published_at))}</time></p>
      </div>
      <div className={styles.releaseAction}>{recordingId&&<PublicExcerptButton key={recordingId} recordingId={recordingId} appearance="card"/>}<HomePurchaseAction compact key={release.id} releaseId={release.id} slug={release.slug} title={release.title}/></div>
    </motion.article>)}
   </div>}
  </section>
  <HomeCharts artists={artists}/>
  <section aria-label="Explorer les genres" className={styles.genreSection}>
   <div className={styles.sectionHeader}><div><span>VOYAGE MUSICAL</span><h2>Explorer par genre</h2></div><Link href="/catalog" className={styles.textLink}>Tous les genres <ArrowUpRight size={15}/></Link></div>
   {genreError?<p className={styles.metadata}>Les genres sont momentanément indisponibles.</p>:genres===null?<p className={styles.metadata}>Chargement des genres…</p>:genres.length===0?<p className={styles.metadata}>Les genres du catalogue apparaîtront ici lorsqu’ils seront renseignés.</p>:<div className={styles.genreGrid}>
    <button type="button" aria-pressed={!genre} onClick={()=>{if(genre){setResult(null);setGenre("");}}}><Music2 size={18}/><span>Tous</span></button>
    {genres.map((item,index)=><button key={item.id} type="button" data-tone={index%3} aria-pressed={genre===item.slug} onClick={()=>{setResult(null);setGenre(genre===item.slug?"":item.slug);}}><AudioLines size={18}/><span>{item.name}</span></button>)}
   </div>}
  </section>
 </div>;
}
