"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {parseLocalPurchaseQuote,parsePublicLocalOffer,type PublicLocalOffer,type LocalPurchaseAction,type LocalPurchaseQuote} from "../../library/services/local-test-purchase-contract";
import {purchaseLoginHref} from "@/features/auth/data/purchase-return";
function Purchase({releaseId}:{releaseId:string}){
 const [data,setData]=useState<LocalPurchaseQuote|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);
 async function run(a:LocalPurchaseAction){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");
  try{
   const res=await fetch("/api/local-listener/local-test-purchase",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
   if(c.signal.aborted)return;
   if(!res.ok){if(a.action==="ACQUIRE")setError("Offre modifiée ou indisponible. Actualise la page.");return;}
   const value=parseLocalPurchaseQuote(await res.json(),a);if(value)setData(value);else if(a.action==="ACQUIRE")setError("Achat simulé non confirmé.");
  }catch{if(a.action==="ACQUIRE"&&!c.signal.aborted)setError("Achat simulé non confirmé.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"READ",releaseId});return()=>{active.current?.abort();active.current=null;};},[releaseId]);
 if(!data?.available)return null;
 const price=data.amount;
 return <section className="mt-4 rounded-xl border border-orange-400/30 bg-black/20 p-4 space-y-2" id="achat" aria-label="Achat simulé">
  <p className="text-orange-300 font-semibold">Catalogue de test · {price?.toLocaleString("fr-FR")} FCFA</p><p className="text-sm text-zinc-300">Simulation locale : aucun débit réel.</p>
  {data.acquired?<Link href="/library/purchases" className="underline">Consulter dans Mes achats</Link>:<button type="button" disabled={busy||price===null} className="rounded-full bg-orange-500 px-4 py-2 font-semibold text-black disabled:opacity-50" onClick={()=>{if(price!==null&&window.confirm("Simuler cet achat à "+price+" FCFA ? Aucun débit réel."))void run({action:"ACQUIRE",releaseId,expectedAmount:price,confirm:"ACHAT-SIMULE"});}}>Simuler l’achat</button>}
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
 </section>;
}
function GuestOffer({releaseId,releaseSlug}:{releaseId:string;releaseSlug:string}){
 const [offer,setOffer]=useState<PublicLocalOffer|null>(null),[prompt,setPrompt]=useState(false);
 useEffect(()=>{
  const c=new AbortController();
  void (async()=>{
   try{
    const response=await fetch("/api/local-catalog/offer?"+new URLSearchParams({releaseId}),{method:"GET",credentials:"omit",cache:"no-store",redirect:"error",signal:c.signal});
    if(!response.ok)return;
    const data=parsePublicLocalOffer(await response.json(),releaseId);
    if(data&&!c.signal.aborted)setOffer(data);
   }catch{/* unavailable offers must never become purchase invitations */}
  })();
  return()=>c.abort();
 },[releaseId]);
 const login=purchaseLoginHref(releaseSlug);
 if(!offer?.available||offer.amount===null||!login)return null;
 return <section className="mt-4 rounded-xl border border-orange-400/30 bg-black/10 p-4 space-y-3" id="achat" aria-label="Offre d’achat simulé">
  <p className="text-sm font-semibold text-orange-300">Offre de test · {offer.amount.toLocaleString("fr-FR")} FCFA</p>
  <p className="text-xs text-zinc-400">Simulation locale : aucun débit réel.</p>
  <button type="button" aria-expanded={prompt} className="rounded-full bg-orange-500 px-5 py-3 font-bold text-black" onClick={()=>setPrompt(true)}>Acheter · {offer.amount.toLocaleString("fr-FR")} FCFA</button>
  {prompt&&<div role="status" className="space-y-2 rounded-lg border border-orange-400/30 p-3">
   <p className="font-semibold">Connecte-toi pour poursuivre cet achat simulé.</p>
   <Link href={login} className="inline-flex rounded-full bg-orange-500 px-4 py-2 font-semibold text-black">Connexion ou inscription</Link>
  </div>}
 </section>;
}
export function LocalTestPurchaseButton({releaseId,releaseSlug}:{releaseId:string;releaseSlug:string}){
 const account=useListenerAccount();
 if(account?.status==="authenticated"&&account.profile?.userId)return <Purchase key={account.profile.userId+":"+releaseId} releaseId={releaseId}/>;
 if(account?.status==="guest")return <GuestOffer key={releaseId+":"+releaseSlug} releaseId={releaseId} releaseSlug={releaseSlug}/>;
 return null;
}
