"use client";
import {useEffect,useState} from "react";
export function PublicExcerptButton({recordingId}:{recordingId:string}){
 const [ready,setReady]=useState(false),[active,setActive]=useState(false),[error,setError]=useState("");
 const url="/api/local-catalog/preview?"+new URLSearchParams({recordingId});
 useEffect(()=>{
  let disposed=false;let request:AbortController|null=null;
  async function verify(){
   if(request||disposed)return;
   const c=new AbortController();request=c;
   try{
    const result=await fetch(url,{method:"HEAD",credentials:"omit",cache:"no-store",redirect:"error",signal:c.signal});
    if(!disposed&&!c.signal.aborted){const available=result.ok&&result.headers.get("content-type")==="audio/mpeg";setReady(available);if(!available)setActive(false);}
   }catch{if(!disposed&&!c.signal.aborted){setReady(false);setActive(false);}}
   finally{if(request===c)request=null;}
  }
  void verify();
  function visible(){if(document.visibilityState!=="hidden")void verify();}
  window.addEventListener("focus",visible);const timer=window.setInterval(visible,60_000);
  return ()=>{disposed=true;request?.abort();window.removeEventListener("focus",visible);window.clearInterval(timer);};
 },[url]);
 if(!ready&&!error)return null;
 return <div className="mt-2 space-y-2">
  {ready&&<button type="button" onClick={()=>{setActive(v=>!v);setError("");}} className="rounded-full border border-orange-400/50 px-3 py-2 text-xs font-semibold text-orange-300">
   {active?"Fermer l’extrait":"Écouter l’extrait gratuit"}
  </button>}
  {ready&&active&&<><p className="text-[10px] text-zinc-400">Extrait · 30 secondes maximum</p><audio aria-label="Extrait gratuit" data-kodoro-excerpt="true" controls controlsList="nodownload noremoteplayback" autoPlay preload="none" className="w-full" onPlay={e=>document.querySelectorAll<HTMLAudioElement>("audio[data-kodoro-excerpt]").forEach(a=>{if(a!==e.currentTarget)a.pause();})} onError={()=>{setActive(false);setReady(false);setError("Extrait indisponible.");}} src={url}/></>}
  {error&&<p role="status" className="text-xs text-zinc-400">{error}</p>}
 </div>;
}
