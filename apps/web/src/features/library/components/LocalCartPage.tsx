"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {ShoppingCart,Trash2,ArrowLeft,ArrowRight,CheckCircle2,Disc3,ShieldCheck,Wallet,LockKeyhole} from "lucide-react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {useLocalCart,removeCartItems,type CartItem} from "../services/local-cart-store";
import {parseCartRequest,parseCartReceipt,type CartRequest,type CartReceipt} from "../services/local-cart-contract";
import {parsePublicLocalOffer,parseLocalPurchaseQuote} from "../services/local-test-purchase-contract";
import styles from "./LocalCart.module.css";
type Quote={state:"ready";amount:500|1000|2000}|{state:"owned"|"unavailable"};
const fmt=(n:number)=>n.toLocaleString("fr-FR")+" FCFA";
async function quote(item:CartItem,authenticated:boolean,signal:AbortSignal):Promise<Quote>{
 try{
  const action={action:"READ" as const,releaseId:item.releaseId};
  const r=authenticated?await fetch("/api/local-listener/local-test-purchase",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action),cache:"no-store",redirect:"error",signal}):
  await fetch("/api/local-catalog/offer?"+new URLSearchParams({releaseId:item.releaseId}),{credentials:"omit",cache:"no-store",redirect:"error",signal});
  if(!r.ok)return {state:"unavailable"};
  const body:unknown=await r.json();
  if(authenticated){
   const v=parseLocalPurchaseQuote(body,action);
   if(v?.acquired)return {state:"owned"};
   if(v?.available&&v.amount!==null)return {state:"ready",amount:v.amount};
  }else{
   const v=parsePublicLocalOffer(body,item.releaseId);
   if(v?.available&&v.amount!==null)return {state:"ready",amount:v.amount};
  }
 }catch{/* fail closed, never trust a stored price for checkout */}
 return {state:"unavailable"};
}
export function LocalCartPage({mode="cart",only}:{mode?:"cart"|"checkout";only?:string}={}){
 const checkoutMode=mode==="checkout",cart=useLocalCart(),account=useListenerAccount(),user=account?.status==="authenticated"?account.profile?.userId:null;
 const items=useMemo(()=>only?cart.filter(item=>item.releaseId===only):cart,[cart,only]);
 const checkoutHref=only?"/library/checkout?only="+only:"/library/checkout";
 const loginHref="/register/phone?"+new URLSearchParams({returnTo:checkoutHref});
 const identity=user?"user:"+user:account?.status==="guest"?"guest":"pending";
 const [state,setState]=useState<{key:string;quotes:Record<string,Quote>}|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState<{user:string;receipt:CartReceipt}|null>(null),[accepted,setAccepted]=useState<string|null>(null);
 const key=identity+":"+revision+":"+items.map(i=>i.releaseId).join(",");
 const pending=useRef(false);
 useEffect(()=>{
  if(identity==="pending"||!items.length)return;
  const c=new AbortController();setState(null);
  void Promise.all(items.map(async item=>[item.releaseId,await quote(item,!!user,c.signal)] as const)).then(r=>{
    if(!c.signal.aborted)setState({key,quotes:Object.fromEntries(r)});
  });
  return()=>c.abort();
 },[items,key,identity,user,revision]);
 const quotes=state?.key===key?state.quotes:null;
 const lines=items.flatMap(i=>{const q=quotes?.[i.releaseId];return q?.state==="ready"?[{releaseId:i.releaseId,expectedAmount:q.amount}]:[];});
 const total=lines.reduce((sum,line)=>sum+line.expectedAmount,0);
 const ready=!!quotes&&items.length>0&&lines.length===items.length;
 const confirmationKey=key+":"+lines.map(line=>line.expectedAmount).join(",");
 const receipt=success?.user===user?success?.receipt:null;
 async function checkout(){
  if(!checkoutMode||pending.current||!user||!ready||accepted!==confirmationKey)return;
  const request:CartRequest|null=parseCartRequest({items:lines,expectedTotal:total,confirm:"PANIER-SIMULE"});
  if(!request)return;
  pending.current=true;setBusy(true);setError("");setSuccess(null);setAccepted(null);
  const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),30000);
  try{
   const r=await fetch("/api/local-listener/local-cart",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),cache:"no-store",redirect:"error",signal:controller.signal});
   const receipt=r.ok?parseCartReceipt(await r.json(),request):null;
   if(!receipt){setError("Achat non confirmé. Actualise les offres avant de réessayer.");setRevision(n=>n+1);return;}
   removeCartItems(receipt.items.map(i=>i.releaseId));setSuccess({user,receipt});
  }catch{setError("Résultat non confirmé. Actualise les offres ou vérifie Mes achats.");setRevision(n=>n+1);}
  finally{window.clearTimeout(timeout);pending.current=false;setBusy(false);}
 }
 return <main className={styles.page}>
  <nav className={styles.steps} aria-label="Étapes de commande">
   <Link href="/library/cart" aria-current={!checkoutMode?"step":undefined}>1. Panier</Link><ArrowRight size={14} aria-hidden="true"/>
   <span aria-current={checkoutMode&&!receipt?"step":undefined}>2. Confirmation</span><ArrowRight size={14} aria-hidden="true"/>
   <span aria-current={receipt?"step":undefined}>3. Mes achats</span>
  </nav>
  <div className={styles.checkoutHeading}>
   {checkoutMode&&<Link href="/library/cart" className={styles.back}><ArrowLeft size={16} aria-hidden="true"/> Retour au panier</Link>}
   <h1 className={styles.title}>{checkoutMode?"Finaliser ma commande":"Mon panier"}</h1><p className={styles.note}>Achats musicaux de test · FCFA (XAF) · Aucun débit réel.</p>
  </div>
  {receipt?<section role="status" className={styles.receipt}><span className={styles.checkoutIcon}><CheckCircle2 size={30} aria-hidden="true"/></span><h2>Commande de démonstration confirmée !</h2><p>{receipt.items.length} sortie(s) ajoutée(s) à ta bibliothèque.</p><div className={styles.priceLine}><span>Total simulé</span><strong>{fmt(receipt.total)}</strong></div><div className={styles.priceLine}><span>Montant réellement débité</span><strong>0 FCFA</strong></div><Link href="/library/purchases" className={styles.primary}>Mes achats <ArrowRight size={16} aria-hidden="true"/></Link><Link href="/catalog" className={styles.secondary}>Continuer à découvrir</Link></section>:
  <>
  {error&&<p role="alert" className={styles.error}>{error}</p>}
  {!items.length?<div className={styles.summary}><ShoppingCart size={30} aria-hidden="true"/><p>{only?"Cette sortie n’est plus dans ton panier.":"Ton panier est vide."}</p><Link href={only?"/library/cart":"/catalog"} className={styles.secondary}>{only?"Revenir au panier":"Découvrir le catalogue"}</Link></div>:
  <div className={styles.grid}>
   <div className={styles.checkoutBody}>
    <section className={styles.checkoutBlock}><h2>{checkoutMode?"Tes titres":"Titres sélectionnés"}</h2>
    <ul className={styles.list} aria-label="Sorties dans le panier">{items.map(item=>{
    const q=quotes?.[item.releaseId];
    return <li className={styles.row} key={item.releaseId}>
     <span className={styles.trackArt}><Disc3 size={22} aria-hidden="true"/></span>
     <div><Link href={"/catalog/releases/"+item.slug}><h3>{item.title}</h3></Link>
      <p className={styles.note}>{!q?"Vérification du prix…":q.state==="ready"?fmt(q.amount)+(q.amount!==item.amount?" (prix actualisé)":""):q.state==="owned"?"Déjà dans Mes achats · retire cette sortie":"Offre indisponible · retire cette sortie"}</p>
     </div>
     <button type="button" aria-label={"Retirer "+item.title} disabled={busy} className={styles.remove} onClick={()=>removeCartItems([item.releaseId])}><Trash2 size={18} aria-hidden="true"/></button>
    </li>;
   })}</ul></section>
   {checkoutMode&&<section className={styles.checkoutBlock}><div className={styles.methodTitle}><span className={styles.checkoutIcon}><Wallet size={20} aria-hidden="true"/></span><div><h2>Mode de paiement</h2><p className={styles.note}>Aucun numéro ni renseignement bancaire nécessaire.</p></div></div>
    <div className={styles.method}><CheckCircle2 size={19} aria-hidden="true"/><div><strong>Simulation locale</strong><p>Le paiement réel via Mobile Money n’est pas activé.</p></div><span>TEST</span></div>
    <div className={styles.security}><LockKeyhole size={17} aria-hidden="true"/><p>Tes droits d’écoute sont accordés uniquement après confirmation de la commande par le serveur.</p></div>
   </section>}
   </div>
   <aside className={styles.summary} aria-label={checkoutMode?"Récapitulatif de commande":"Résumé du panier"}>
    <h2 className="font-bold">Récapitulatif</h2>
    <div className={styles.priceLine}><span>{items.length} sortie(s)</span><strong>{ready?fmt(total):"Total à vérifier"}</strong></div>
    <div className={styles.priceLine}><span>Débit réel</span><strong>0 FCFA</strong></div>
    {checkoutMode&&user&&<label className={styles.accept}><input type="checkbox" checked={ready&&accepted===confirmationKey} disabled={!ready||busy} onChange={e=>setAccepted(e.target.checked?confirmationKey:null)}/><span>Je confirme cet achat de démonstration, sans débit réel.</span></label>}
    {!checkoutMode?(ready?<Link className={styles.primary} href="/library/checkout">Passer à la commande <ArrowRight size={16} aria-hidden="true"/></Link>:<button type="button" className={styles.primary} disabled>Passer à la commande</button>):
    identity==="guest"?<Link className={styles.primary} href={loginHref}>Connexion pour acheter <ArrowRight size={16} aria-hidden="true"/></Link>:
    <button type="button" className={styles.primary} disabled={!ready||!user||busy||accepted!==confirmationKey} onClick={()=>void checkout()}>{busy?"Confirmation…":"Confirmer l’achat simulé"}</button>}
    <button type="button" className={styles.secondary} disabled={busy||identity==="pending"} onClick={()=>{setError("");setAccepted(null);setRevision(n=>n+1);}}>Actualiser les offres</button>
    <div className={styles.safeNote}><ShieldCheck size={16} aria-hidden="true"/> Paiement de test · aucun encaissement</div>
   </aside>
  </div>}
  </>}
 </main>;
}
