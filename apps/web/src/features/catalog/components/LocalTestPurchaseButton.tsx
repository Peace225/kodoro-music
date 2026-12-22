"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {parseLocalPurchaseQuote,type LocalPurchaseAction,type LocalPurchaseQuote} from "../../library/services/local-test-purchase-contract";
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
 return <section className="mt-4 rounded-xl border border-orange-400/30 bg-black/20 p-4 space-y-2" aria-label="Achat simulé">
  <p className="text-orange-300 font-semibold">Catalogue de test · {price?.toLocaleString("fr-FR")} FCFA</p><p className="text-sm text-zinc-300">Simulation locale : aucun débit réel.</p>
  {data.acquired?<Link href="/library/purchases" className="underline">Consulter dans Mes achats</Link>:<button type="button" disabled={busy||price===null} className="rounded-full bg-orange-500 px-4 py-2 font-semibold text-black disabled:opacity-50" onClick={()=>{if(price!==null&&window.confirm("Simuler cet achat à "+price+" FCFA ? Aucun débit réel."))void run({action:"ACQUIRE",releaseId,expectedAmount:price,confirm:"ACHAT-SIMULE"});}}>Simuler l’achat</button>}
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
 </section>;
}
export function LocalTestPurchaseButton({releaseId}:{releaseId:string}){
 const account=useListenerAccount();
 return account?.status==="authenticated"&&account.profile?.userId?<Purchase key={account.profile.userId+":"+releaseId} releaseId={releaseId}/>:null;
}
