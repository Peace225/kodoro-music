"use client";
import Link from "next/link";
import {useEffect,useId,useRef} from "react";
import {ArrowRight,LockKeyhole,Music2,X} from "lucide-react";
import styles from "./PurchaseLoginDialog.module.css";

export function PurchaseLoginDialog({title,amount,loginHref,onDismiss}:{title:string;amount:number;loginHref:string;onDismiss:()=>void}){
 const box=useRef<HTMLDialogElement>(null),primary=useRef<HTMLAnchorElement>(null),heading=useId(),description=useId();
 useEffect(()=>{
  const dialog=box.current;if(!dialog)return;
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(typeof dialog.showModal==="function"){if(!dialog.open)dialog.showModal();}
  else dialog.setAttribute("open","");
  primary.current?.focus();
  return()=>{
   if(typeof dialog.close==="function"&&dialog.open)dialog.close();
   else dialog.removeAttribute("open");
   if(previous?.isConnected)previous.focus();
  };
 },[]);
 return <dialog ref={box} className={styles.dialog} aria-modal="true" aria-labelledby={heading} aria-describedby={description}
  onCancel={event=>{event.preventDefault();onDismiss();}}
  onClick={event=>{if(event.target===event.currentTarget)onDismiss();}}>
  <div className={styles.content}>
   <button type="button" className={styles.close} aria-label="Fermer la fenêtre" onClick={onDismiss}><X size={20} aria-hidden="true"/></button>
   <span className={styles.brand}><LockKeyhole size={22} aria-hidden="true"/></span>
   <h2 id={heading}>Connecte-toi pour acheter</h2>
   <p id={description}>Connecte-toi ou crée ton compte pour retrouver tes achats dans ta bibliothèque musicale.</p>
   <div className={styles.release}><Music2 size={18} aria-hidden="true"/><strong>{title}</strong><span>{amount.toLocaleString("fr-FR")} FCFA</span></div>
   <Link ref={primary} href={loginHref} className={styles.action}>Connexion ou inscription <ArrowRight size={17} aria-hidden="true"/></Link>
   <button type="button" className={styles.later} onClick={onDismiss}>Continuer à découvrir</button>
   <small className={styles.note}>Achat de démonstration · Aucun débit réel</small>
  </div>
 </dialog>;
}
