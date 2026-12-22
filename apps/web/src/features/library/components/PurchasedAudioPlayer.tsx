"use client";
import {useEffect,useState} from "react";
import {parsePurchasedTracks,type PurchasedTrack} from "../services/purchased-audio-contract";
export function PurchasedAudioPlayer({purchaseId}:{purchaseId:string}){
 const [open,setOpen]=useState(false);
 const [items,setItems]=useState<PurchasedTrack[]>([]);
 const [selected,setSelected]=useState<string|null>(null);
 const [error,setError]=useState(false);
 const [loading,setLoading]=useState(false);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  setItems([]);setSelected(null);setError(false);setLoading(true);
  void (async()=>{
   try{
    const response=await fetch("/api/local-listener/purchased-tracks?"+new URLSearchParams({purchaseId}),{credentials:"same-origin",cache:"no-store",redirect:"error",signal:controller.signal});
    if(!response.ok)throw Error("Indisponible");
    const result=parsePurchasedTracks(await response.json(),purchaseId);
    if(!result)throw Error("Indisponible");
    if(!controller.signal.aborted)setItems(result.items);
   }catch{if(!controller.signal.aborted)setError(true);}
   finally{if(!controller.signal.aborted)setLoading(false);}
  })();
  return ()=>controller.abort();
 },[open,purchaseId]);
 return <div className="mt-3 space-y-3">
  <button type="button" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setSelected(null);}} className="rounded-full border border-current px-4 py-2">{open?"Fermer le lecteur":"Écouter mon achat"}</button>
  {open&&<div className="space-y-2">
   {loading&&<p role="status">Chargement des pistes…</p>}
   {error&&<p role="alert">Cet achat n’est pas disponible à l’écoute actuellement.</p>}
   {items.length>0&&<ol className="space-y-2">{items.map(t=><li key={t.recordingId}>
    <button type="button" aria-pressed={selected===t.recordingId} onClick={()=>{setError(false);setSelected(t.recordingId);}} className="text-left underline">{t.trackNumber}. {t.title}</button>
   </li>)}</ol>}
   {selected&&<audio key={selected} aria-label="Lecteur privé" controls controlsList="nodownload noremoteplayback" ref={node=>{node?.setAttribute("disableremoteplayback","");}} preload="none" className="w-full" onError={()=>{setSelected(null);setError(true);}} src={"/api/local-listener/purchased-audio?"+new URLSearchParams({purchaseId,recordingId:selected})}/>}
  </div>}
 </div>;
}
