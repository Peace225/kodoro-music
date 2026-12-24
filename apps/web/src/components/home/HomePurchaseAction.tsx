"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowUpRight,ShoppingBag} from "lucide-react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {purchaseLoginHref} from "@/features/auth/data/purchase-return";
import {parsePublicLocalOffer,type PublicLocalOffer} from "@/features/library/services/local-test-purchase-contract";
import {PurchaseLoginDialog} from "@/features/catalog/components/PurchaseLoginDialog";
import {AddCartButton} from "@/features/library/components/LocalCartControls";
import styles from "./CulturalHome.module.css";

export function HomePurchaseAction({releaseId,slug,title,compact=false}:{releaseId:string;slug:string;title:string;compact?:boolean}){
 const account=useListenerAccount();
 const enabled=account?.status==="guest"||account?.status==="authenticated";
 const [result,setResult]=useState<PublicLocalOffer|null>(null),[ask,setAsk]=useState(false);
 useEffect(()=>{
  if(!enabled)return;
  let active:AbortController|null=null;let disposed=false;
  async function refresh(){
   if(disposed||active)return;
   const c=new AbortController();active=c;
   try{
    const r=await fetch("/api/local-catalog/offer?"+new URLSearchParams({releaseId}),{
     method:"GET",credentials:"omit",cache:"no-store",redirect:"error",signal:c.signal
    });
    const next=r.ok?parsePublicLocalOffer(await r.json(),releaseId):null;
    if(!disposed&&!c.signal.aborted){setResult(next);if(!next?.available)setAsk(false);}
   }catch{if(!disposed&&!c.signal.aborted){setResult(null);setAsk(false);}}
   finally{if(active===c)active=null;}
  }
  void refresh();
  function visible(){if(document.visibilityState!=="hidden")void refresh();}
  window.addEventListener("focus",visible);
  const timer=window.setInterval(visible,60_000);
  return()=>{disposed=true;active?.abort();window.removeEventListener("focus",visible);window.clearInterval(timer);};
 },[enabled,releaseId]);
 const detail="/catalog/releases/"+slug;
 const login=purchaseLoginHref(slug);
 const offer=enabled&&result?.releaseId===releaseId&&result.available&&result.amount!==null&&login?result:null;
 if(!offer)return <Link href={detail} className={styles.detailLink}>{compact?"Voir la sortie":"Découvrir la sortie"}<ArrowUpRight size={16} aria-hidden="true"/></Link>;
 const label="Acheter · "+offer.amount!.toLocaleString("fr-FR")+" FCFA";
 return <div className={styles.buyEntry}>
  {account?.status==="guest"?<button type="button" aria-label={label+" · "+title} aria-haspopup="dialog" aria-expanded={ask} className={styles.buyButton} onClick={()=>setAsk(true)}><ShoppingBag size={16} aria-hidden="true"/>{label}</button>:
  <Link href={detail+"#achat"} aria-label={label+" · "+title} className={styles.buyButton}><ShoppingBag size={16} aria-hidden="true"/>{label}</Link>}
  <AddCartButton item={{releaseId,slug,title,amount:offer.amount!,currency:"XAF"}}/>
  <span className={styles.buyNote}>Test local · aucun débit réel</span>
  {ask&&account?.status==="guest"&&login&&<PurchaseLoginDialog title={title} amount={offer.amount!} loginHref={login} onDismiss={()=>setAsk(false)}/>}
 </div>;
}
