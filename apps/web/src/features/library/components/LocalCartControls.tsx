"use client";
import Link from "next/link";
import {useEffect,useId,useRef,useState} from "react";
import {ShoppingCart,Plus,Check,Trash2,X,ArrowRight,Disc3} from "lucide-react";
import {addCartItem,removeCartItems,useLocalCart,type CartItem} from "../services/local-cart-store";
import styles from "./LocalCart.module.css";
export function CartHeaderLink(){
 const cart=useLocalCart(),[open,setOpen]=useState(false);
 const box=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),panelId=useId();
 useEffect(()=>{
  if(!open)return;
  function outside(e:PointerEvent){if(box.current&&!box.current.contains(e.target as Node))setOpen(false);}
  function escape(e:KeyboardEvent){if(e.key==="Escape"){setOpen(false);trigger.current?.focus();}}
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
 },[open]);
 const total=cart.reduce((sum,item)=>sum+item.amount,0);
 return <div className={styles.cartRoot} ref={box}>
  <button ref={trigger} type="button" className={styles.headerCart} aria-label={"Panier ("+cart.length+")"} aria-expanded={open} aria-controls={open?panelId:undefined} title="Mon panier" onClick={()=>setOpen(v=>!v)}>
   <ShoppingCart size={22} aria-hidden="true"/>{cart.length>0&&<span className={styles.badge} aria-hidden="true">{cart.length}</span>}
  </button>
  {open&&<section id={panelId} role="region" aria-label="Aperçu du panier" className={styles.cartDropdown}>
   <div className={styles.dropdownHeader}><h2>Mon panier {cart.length>0&&<span>{cart.length}</span>}</h2><button type="button" className={styles.closeDrop} aria-label="Fermer le panier" onClick={()=>{setOpen(false);trigger.current?.focus();}}><X size={19} aria-hidden="true"/></button></div>
   {cart.length===0?<div className={styles.dropdownEmpty}><span className={styles.dropdownArt}><ShoppingCart size={19} aria-hidden="true"/></span><div><p>Ton panier est vide.</p><small>Découvre tes prochains coups de cœur.</small></div></div>:
   <ul className={styles.dropdownList} aria-label="Titres sélectionnés">{cart.map(item=><li key={item.releaseId} className={styles.dropdownItem}>
    <span className={styles.dropdownArt}><Disc3 size={18} aria-hidden="true"/></span>
    <div className={styles.dropdownInfo}><Link href={"/catalog/releases/"+item.slug} onClick={()=>setOpen(false)}>{item.title}</Link><small>{item.amount.toLocaleString("fr-FR")} FCFA</small></div>
    <button type="button" aria-label={"Retirer du panier · "+item.title} className={styles.closeDrop} onClick={()=>removeCartItems([item.releaseId])}><Trash2 size={17} aria-hidden="true"/></button>
   </li>)}</ul>}
   <footer className={styles.dropdownFooter}>
    {cart.length>0&&<>
    <div className={styles.dropdownTotal}><span>Sous-total estimé</span><strong>{total.toLocaleString("fr-FR")} FCFA</strong></div>
    <p className={styles.note}>Prix vérifiés avant achat. Test sans débit réel.</p>
    </>}
    <Link href={cart.length>0?"/library/cart":"/catalog"} className={styles.primary} onClick={()=>setOpen(false)}>{cart.length>0?"Voir mon panier":"Découvrir les titres"} <ArrowRight size={15} aria-hidden="true"/></Link>
   </footer>
  </section>}
 </div>;
}
export function AddCartButton({item}:{item:CartItem}){
 const cart=useLocalCart(),[feedback,setFeedback]=useState("");
 const added=cart.some(v=>v.releaseId===item.releaseId);
 return <div className={styles.addWrap}>
  {added?<Link href="/library/cart" className={styles.addButton}><Check size={16} aria-hidden="true"/> Dans le panier</Link>:
  <button type="button" className={styles.addButton} aria-label={"Ajouter au panier · "+item.title} onClick={()=>{const result=addCartItem(item);if(result==="FULL")setFeedback("Panier limité à dix sorties.");else if(result==="INVALID")setFeedback("Sortie indisponible.");else setFeedback("");}}><Plus size={15} aria-hidden="true"/> Ajouter au panier</button>}
  {feedback&&<p role="status" className={styles.note}>{feedback}</p>}
 </div>;
}
