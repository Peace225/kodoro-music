"use client";
import {useEffect,useState} from "react";
import {Play,Pause,Clock3} from "lucide-react";
export function PublicExcerptButton({recordingId,appearance="default"}:{recordingId:string;appearance?:"default"|"hero"|"card"}){
 const [ready,setReady]=useState(false),[active,setActive]=useState(false),[error,setError]=useState(""),[checked,setChecked]=useState(false);
 const url="/api/local-catalog/preview?"+new URLSearchParams({recordingId});
 useEffect(()=>{
  let disposed=false;let request:AbortController|null=null;
  async function verify(){
   if(request||disposed)return;
   const c=new AbortController();request=c;
   try{
    const result=await fetch(url,{method:"HEAD",credentials:"omit",cache:"no-store",redirect:"error",signal:c.signal});
    if(!disposed&&!c.signal.aborted){const available=result.ok&&result.headers.get("content-type")==="audio/mpeg";setReady(available);setChecked(true);if(!available)setActive(false);}
   }catch{if(!disposed&&!c.signal.aborted){setReady(false);setChecked(true);setActive(false);}}
   finally{if(request===c)request=null;}
  }
  void verify();
  function visible(){if(document.visibilityState!=="hidden")void verify();}
  window.addEventListener("focus",visible);const timer=window.setInterval(visible,60_000);
  return ()=>{disposed=true;request?.abort();window.removeEventListener("focus",visible);window.clearInterval(timer);};
 },[url]);
 if(!ready&&!error&&appearance==="default")return null;
 const prominent=appearance!=="default";
 const style=appearance==="hero"?"bg-[#ff783e] px-5 py-3 font-bold text-black hover:bg-orange-400":appearance==="card"?"w-full justify-center bg-orange-500/15 px-3 py-3 font-semibold text-orange-200 hover:bg-orange-500/25":"border border-orange-400/50 px-3 py-2 text-xs font-semibold text-orange-300";
 return <div className={`${prominent?"min-w-0":"mt-2"} space-y-2`}>
  {ready?<button type="button" aria-expanded={active} onClick={()=>{setActive(v=>!v);setError("");}} className={`inline-flex min-h-10 items-center gap-2 rounded-full transition focus-visible:outline focus-visible:outline-orange-300 ${style}`}>
   {prominent&&(active?<Pause size={17} aria-hidden="true"/>:<Play size={17} fill="currentColor" aria-hidden="true"/>)}{active?"Fermer l’extrait":"Écouter l’extrait gratuit"}
  </button>:prominent&&<button type="button" disabled className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-3 text-xs font-semibold text-zinc-400 ${appearance==="card"?"w-full justify-center":""}`}><Clock3 size={16} aria-hidden="true"/>{checked?"Extrait indisponible":"Vérification de l’extrait…"}</button>}
  {ready&&active&&<><p className="text-[11px] text-zinc-300">Extrait · 30 secondes maximum</p><audio aria-label="Extrait gratuit" data-kodoro-excerpt="true" controls controlsList="nodownload noremoteplayback" autoPlay preload="none" className="w-full" onPlay={e=>document.querySelectorAll<HTMLAudioElement>("audio[data-kodoro-excerpt]").forEach(a=>{if(a!==e.currentTarget)a.pause();})} onError={()=>{setActive(false);setReady(false);setChecked(true);setError("Extrait indisponible.");}} src={url}/></>}
  {error&&<p role="status" className="text-xs text-zinc-400">{error}</p>}
 </div>;
}
