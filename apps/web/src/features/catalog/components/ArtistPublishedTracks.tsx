"use client";

import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowUpRight,Disc3} from "lucide-react";
import {catalogApi,CatalogApiError} from "../services/catalog-api";
import type {CatalogRelease} from "../services/catalog-contract";
import {PublicExcerptButton} from "./PublicExcerptButton";

type Track={id:string;title:string;releaseTitle:string;releaseSlug:string;duration:number|null};
type Result={key:string;tracks:Track[];partial:boolean};
const RELEASE_LIMIT=6;
const TRACK_LIMIT=12;

async function load(artistId:string,artistSlug:string,releases:readonly CatalogRelease[],signal:AbortSignal){
 let partial=false;
 const releaseDetails=await Promise.all(releases.slice(0,RELEASE_LIMIT).map(async release=>{
  try{
   const detail=await catalogApi.release(release.slug,{page:1,limit:TRACK_LIMIT},signal);
   if(detail.release.id!==release.id||detail.release.slug!==release.slug||!detail.artists.items.some(a=>a.artist_id===artistId&&a.slug===artistSlug))return [];
   return detail.tracks.items.filter(t=>t.release_id===release.id).map(track=>({id:track.recording_id,releaseTitle:detail.release.title,releaseSlug:detail.release.slug}));
  }catch(error){
   if(signal.aborted)throw error;
   if(!(error instanceof CatalogApiError&&error.status===404))partial=true;
   return [];
  }
 }));
 const distinct=[...new Map(releaseDetails.flat().map(t=>[t.id,t])).values()].slice(0,TRACK_LIMIT);
 const checked=await Promise.all(distinct.map(async item=>{
  try{
   const detail=await catalogApi.recording(item.id,{page:1,limit:20},signal);
   // A compilation can credit an artist who is not on every recording.
   if(detail.recording.id!==item.id||!detail.artists.items.some(a=>a.artist_id===artistId&&a.slug===artistSlug))return null;
   return {...item,title:detail.recording.title,duration:detail.recording.duration_seconds};
  }catch(error){
   if(signal.aborted)throw error;
   if(!(error instanceof CatalogApiError&&error.status===404))partial=true;
   return null;
  }
 }));
 return {tracks:checked.filter((t):t is Track=>t!==null),partial};
}
export function ArtistPublishedTracks({artistId,artistSlug,releases}:{artistId:string;artistSlug:string;releases:readonly CatalogRelease[]}){
 // The list is bounded and keyed to the current public release page.
 const releaseKey=useMemo(()=>releases.slice(0,RELEASE_LIMIT).map(r=>r.id+":"+r.slug).join("|"),[releases]);
 const key=artistId+":"+artistSlug+":"+releaseKey;
 const [result,setResult]=useState<Result|null>(null);
 useEffect(()=>{
  const c=new AbortController();
  void load(artistId,artistSlug,releases,c.signal).then(value=>{if(!c.signal.aborted)setResult({key,...value});}).catch(()=>{if(!c.signal.aborted)setResult({key,tracks:[],partial:true});});
  return ()=>c.abort();
 },[key,artistId,artistSlug,releases]);
 const current=result?.key===key?result:null;
 const duration=(seconds:number|null)=>seconds===null?"":Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
 return <section aria-label="Titres de l’artiste" className="space-y-3">
  <div><p className="text-[10px] uppercase tracking-widest text-orange-400 font-extrabold">Écoute & découverte</p><h2 className="text-xl font-black sm:text-2xl">Titres de l’artiste</h2><p className="text-xs text-zinc-400">Sélection des pistes publiées · jusqu’à 12 titres des sorties de cette page. Écoute des extraits autorisés.</p></div>
  {!current&&<p role="status" className="text-sm text-zinc-400">Chargement des titres…</p>}
  {current?.partial&&<p role="status" className="text-sm text-zinc-400">Certains titres sont temporairement indisponibles.</p>}
  {current&&current.tracks.length===0&&!current.partial&&<p className="text-sm text-zinc-400">Aucun titre public de cet artiste disponible dans cette sélection.</p>}
  {current&&current.tracks.length>0&&<ol className="space-y-2">{current.tracks.map(track=><li key={track.id} className="rounded-xl border border-white/10 bg-[#171719] p-3 space-y-2">
   <div className="flex items-center gap-3">
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-orange-400/10 text-orange-300"><Disc3 size={20} aria-hidden="true"/></span>
    <div className="min-w-0 flex-1"><Link href={"/catalog/recordings/"+track.id} className="block break-words font-bold hover:text-orange-300">{track.title}</Link><Link href={"/catalog/releases/"+track.releaseSlug} className="block text-xs text-zinc-400 hover:text-orange-300">{track.releaseTitle}</Link></div>
    {track.duration!==null&&<span className="text-xs text-zinc-400">{duration(track.duration)}</span>}
    <Link href={"/catalog/recordings/"+track.id} aria-label={"Voir "+track.title} className="text-orange-300"><ArrowUpRight size={16}/></Link>
   </div>
   <PublicExcerptButton key={track.id} recordingId={track.id}/>
  </li>)}</ol>}
 </section>;
}
