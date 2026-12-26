"use client";
import {useEffect,useRef,useState} from "react";
import {reviewOrganization,OrganizationError} from "@/features/music-business/services/organization-workspace-api";
import type {StaffItem,ReviewRequest,Reason} from "@/features/music-business/services/organization-workspace-contract";
import {ORGANIZATION_TYPES} from "@/features/auth/data/accountTypes";
import styles from "./StaffDashboard.module.css";
type Decision={action:"APPROVE"|"REJECT";requestId:string;reason:Reason};
export function StaffOrganizationPanel(){
 const [items,setItems]=useState<StaffItem[]>([]),[query,setQuery]=useState(""),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[ready,setReady]=useState(false);
 const [error,setError]=useState(""),[busy,setBusy]=useState(false),[decision,setDecision]=useState<Decision|null>(null),[notice,setNotice]=useState("");
 const active=useRef<AbortController|null>(null);
 async function run(input:ReviewRequest){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");setNotice("");
  try{const result=await reviewOrganization(input,c.signal);if(c.signal.aborted)return;
   if("items" in result){setItems(result.items);setOffset(result.offset);setMore(result.hasMore);setReady(true);}
   else{setItems(old=>old.filter(x=>x.requestId!==result.requestId));setReady(false);setDecision(null);setNotice("Décision enregistrée. Actualise pour vérifier la liste.");}
  }catch(e){if(!c.signal.aborted){setItems([]);setReady(false);setDecision(null);setError(e instanceof OrganizationError&&e.status===403?"Accès staff refusé.":"Impossible de vérifier les demandes.");}}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 const load=(n=0)=>void run({action:"LIST",query:query.trim(),offset:n});
 useEffect(()=>{void run({action:"LIST",query:"",offset:0});return()=>{active.current?.abort();active.current=null;};},[]);
 return <section className={styles.panel} aria-label="Demandes organisations"><h2 className="text-xl font-bold">Validation des organisations</h2><p>Vérifie la structure et l’autorisation du déclarant à la représenter. Une approbation ne certifie pas son statut légal et ne donne aucun droit staff, artiste ou financier.</p>
  <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();load();}}><label className="flex flex-wrap gap-2 items-center">Rechercher<input className="rounded-lg border border-current px-3 py-2 bg-transparent" disabled={busy||!!decision} value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/></label><button className={styles.primaryButton} disabled={busy||!!decision}>Rechercher / Actualiser</button></form>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{busy&&<p role="status">Chargement…</p>}
  {ready&&items.length===0&&<p>Aucune demande sur cette page.</p>}
  <ul className="space-y-3">{items.map(item=><li key={item.requestId} className="rounded-xl border border-current p-4 space-y-2">
   <h3 className="font-bold">{item.name} · {ORGANIZATION_TYPES.find(p=>p[0]===item.category)?.[1]}</h3><p>{item.countryCode} · {item.status==="PENDING"?"En attente":item.status==="APPROVED"?"Approuvée":"Refusée"} · Compte {item.accountStatus}</p>
   <p>Attestation de représentation : déclarée par le demandeur.</p><p>{item.biography||"Présentation non renseignée"}</p><p>Activités et prestations : {item.serviceSummary||"Non renseignées"}</p>
   {item.status==="PENDING"&&item.accountStatus==="ACTIVE"&&(decision?.requestId===item.requestId?<div className="flex flex-wrap gap-3 items-center" role="group" aria-label="Confirmer la décision">
    {decision.action==="REJECT"&&<label>Motif<select disabled={busy} value={decision.reason} onChange={e=>setDecision({...decision,reason:e.target.value as Reason})}><option value="INCOMPLETE_APPLICATION">Informations incomplètes</option><option value="OTHER_REVIEW">Vérification complémentaire</option></select></label>}
    <button className={styles.primaryButton} disabled={busy} type="button" onClick={()=>void run(decision)}>Confirmer {decision.action==="APPROVE"?"la validation de la représentation":"le refus"}</button><button type="button" disabled={busy} onClick={()=>setDecision(null)}>Annuler</button>
   </div>:<div className="flex flex-wrap gap-3"><button type="button" className={styles.primaryButton} disabled={busy||!!decision} onClick={()=>setDecision({action:"APPROVE",requestId:item.requestId,reason:"APPLICATION_ACCEPTED"})}>Approuver</button><button type="button" disabled={busy||!!decision} onClick={()=>setDecision({action:"REJECT",requestId:item.requestId,reason:"INCOMPLETE_APPLICATION"})}>Refuser</button></div>)}
  </li>)}</ul>
  {ready&&<div className="flex gap-3"><button type="button" disabled={busy||!!decision||offset===0} onClick={()=>load(Math.max(0,offset-50))}>Précédent</button><button type="button" disabled={busy||!!decision||!more||offset>=10000} onClick={()=>load(offset+50)}>Suivant</button></div>}
 </section>;
}
