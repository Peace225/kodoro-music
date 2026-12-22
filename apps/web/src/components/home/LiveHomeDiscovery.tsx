"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {motion,useReducedMotion} from "framer-motion";
import {ArrowUpRight,Disc3,Music2,RefreshCw} from "lucide-react";
import {catalogApi,CatalogApiError} from "@/features/catalog/services/catalog-api";
import type {CatalogRelease,CatalogReleaseType} from "@/features/catalog/services/catalog-contract";

import {PublicExcerptButton} from "@/features/catalog/components/PublicExcerptButton";

type Filter="ALL"|CatalogReleaseType;
type HomeRelease={release:CatalogRelease;artists:string[];recordingId:string|null};
type Result={filter:Filter;status:"ready";items:HomeRelease[]}|{filter:Filter;status:"failed"};
const filters:Array<{value:Filter;label:string}>=[
 {value:"ALL",label:"Tout"},{value:"SINGLE",label:"Singles"},{value:"EP",label:"EP"},{value:"ALBUM",label:"Albums"},
];
const labels:Record<CatalogReleaseType,string>={SINGLE:"Single",EP:"EP",ALBUM:"Album"};
const date=new Intl.DateTimeFormat("fr-CF",{dateStyle:"medium",timeZone:"Africa/Bangui"});

async function loadLatest(filter:Filter,signal:AbortSignal):Promise<HomeRelease[]>{
 const listing=await catalogApi.releases({page:1,limit:8,...(filter==="ALL"?{}:{type:filter})},signal);
 // Resolve credit information from the same public views. A source withdrawn
 // between listing and detail must not be shown. Never query draft/audio storage.
 const items=await Promise.all(listing.items.map(async release=>{
  try{
   const detail=await catalogApi.release(release.slug,{page:1,limit:8},signal);
   if(detail.release.id!==release.id||detail.release.slug!==release.slug||
     detail.release.track_count<1||(filter!=="ALL"&&detail.release.type!==filter))return null;
   return {release:detail.release,artists:[...new Set(detail.artists.items.map(a=>a.stage_name))],recordingId:detail.tracks.items[0]?.recording_id??null};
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
 const [result,setResult]=useState<Result|null>(null);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  let disposed=false;
  let active:AbortController|null=null;
  function refresh(){
   if(disposed||active)return;
   const request=new AbortController();
   active=request;
   void loadLatest(filter,request.signal).then(items=>{
    if(!disposed&&!request.signal.aborted)setResult({filter,status:"ready",items});
   }).catch(()=>{
    if(!disposed&&!request.signal.aborted)setResult({filter,status:"failed"});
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
 },[filter,revision]);
 const current=result?.filter===filter?result:null;
 const rows=current?.status==="ready"?current.items:[];
 const spotlight=rows[0];
 return <div className="space-y-8">
  <nav aria-label="Type de sortie musicale" className="flex flex-wrap gap-2">
   {filters.map(item=><button key={item.value} type="button" aria-pressed={filter===item.value}
    onClick={()=>{if(filter!==item.value){setResult(null);setFilter(item.value);}}}
    className={`rounded-full border border-white/10 px-4 py-2 text-xs font-semibold transition ${filter===item.value?"bg-[#ff783e] text-black":"text-zinc-400 hover:border-orange-500/40"}`}>{item.label}</button>)}
  </nav>
  <section aria-label="À la une" className="relative isolate overflow-hidden rounded-[26px] border border-orange-500/15 bg-gradient-to-br from-[#48281c] via-[#231b24] to-[#101014] p-7 sm:p-12">
   <motion.div aria-hidden="true" initial={false} animate={{rotate:reduced?0:16}} transition={{duration:reduced?0:1}}
    className="pointer-events-none absolute -right-6 top-1/2 -z-10 -translate-y-1/2 text-orange-400/10"><Disc3 size={310}/></motion.div>
   <p className="text-xs font-black uppercase tracking-[.23em] text-orange-400">KÖDÖRÖ MUSIC · Découverte</p>
   <h1 className="mt-5 max-w-2xl break-words text-3xl font-black leading-tight sm:text-5xl">
    {spotlight?spotlight.release.title:"Le son de nos racines."}
   </h1>
   <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-300">
    {spotlight?spotlight.artists.join(" · ")||"Nouvelle sortie":"Les nouvelles sorties validées du catalogue apparaissent ici."}
   </p>
   <Link href={spotlight?"/catalog/releases/"+spotlight.release.slug:"/catalog"}
    className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-5 py-3 text-sm font-bold text-black">
    {spotlight?"Découvrir la sortie":"Explorer le catalogue"}<ArrowUpRight size={17}/>
   </Link>
  </section>
  <section aria-label="Nouvelles sorties" aria-busy={!current} className="space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
     <p className="text-[10px] font-bold uppercase tracking-[.2em] text-orange-400">Catalogue musical</p>
     <h2 className="mt-1 text-xl font-bold sm:text-2xl">Nouvelles sorties</h2>
    </div>
    <div className="flex items-center gap-4">
     <button type="button" onClick={()=>setRevision(n=>n+1)} className="flex items-center gap-1 text-xs text-zinc-400"><RefreshCw size={14}/> Actualiser</button>
     <Link href="/catalog" className="flex items-center gap-1 text-xs font-semibold text-orange-400">Tout voir <ArrowUpRight size={14}/></Link>
    </div>
   </div>
   {!current&&<p role="status" className="rounded-xl border border-white/10 p-5 text-sm text-zinc-400">Chargement du catalogue…</p>}
   {current?.status==="failed"&&<p role="alert" className="rounded-xl border border-white/10 p-5 text-sm text-zinc-400">Le catalogue est momentanément indisponible. Réessaie dans un instant.</p>}
   {current?.status==="ready"&&rows.length===0&&<div className="rounded-2xl border border-white/10 p-7 text-center">
    <Music2 className="mx-auto mb-3 text-orange-400" aria-hidden="true"/>
    <p className="font-bold">Aucune sortie disponible pour le moment.</p>
    <p className="mt-1 text-sm text-zinc-400">Les titres apparaîtront après leur validation et publication.</p>
   </div>}
   {rows.length>0&&<div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
    {rows.map(({release,artists,recordingId},index)=><motion.article key={release.id}
     initial={reduced?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.25,delay:reduced?0:index*.025}}
     className="group min-w-0 rounded-2xl border border-white/10 bg-[#151517] p-3 hover:border-orange-500/40">
      <Link href={"/catalog/releases/"+release.slug} className="block">
       <div className="grid aspect-square place-items-center rounded-xl bg-gradient-to-br from-[#49291e] via-[#2a2029] to-[#17171b]">
        <Disc3 aria-hidden="true" size={64} className="text-orange-300/75 motion-safe:transition-transform motion-safe:group-hover:rotate-12"/>
       </div>
       <p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-orange-400">{labels[release.type]} · {release.track_count} piste(s)</p>
       <h3 className="mt-1 break-words font-bold">{release.title}</h3>
       <p className="mt-1 break-words text-xs text-zinc-300">{artists.join(" · ")||"Artiste non renseigné"}</p>
       {release.description&&<p className="mt-2 line-clamp-2 break-words text-xs text-zinc-500">{release.description}</p>}
       <p className="mt-2 text-[10px] text-zinc-500"><time dateTime={release.published_at}>{date.format(new Date(release.published_at))}</time></p>
      </Link>
       {recordingId&&<PublicExcerptButton key={recordingId} recordingId={recordingId}/>}
     </motion.article>)}
   </div>}
  </section>
 </div>;
}
