"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {Settings2,ShieldCheck,RefreshCw,History,Percent,Wallet,Music2,CheckCircle2,ArrowRight,RotateCcw,Calculator,LockKeyhole} from "lucide-react";
import {parseCommissionPolicy,confirmsSave,validPolicyValues,type CommissionPolicy,type PolicyAction} from "../services/staff-commission-contract";
import styles from "./StaffDashboard.module.css";
import policy from "./StaffCommissionPanel.module.css";
const money=(n:number)=>n.toLocaleString("fr-FR")+" FCFA";
const date=(v:string)=>new Date(v).toLocaleString("fr-FR",{timeZone:"UTC"})+" UTC";
export function StaffCommissionPanel(){
 const [data,setData]=useState<CommissionPolicy|null>(null);
 const [percent,setPercent]=useState(""),[threshold,setThreshold]=useState(""),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(true),[error,setError]=useState(""),[success,setSuccess]=useState("");
 const [sample,setSample]=useState(500);
 const active=useRef<AbortController|null>(null);
 const current=data?.history[0];
 const p=Number(percent),t=Number(threshold);
 const valid=/^\d{1,2}$/.test(percent)&&/^\d{4,7}$/.test(threshold)&&validPolicyValues(p,t);
 const changed=!!current&&(p!==current.platformPercent||t!==current.withdrawalThreshold);
 const commission=valid?Math.floor(sample*p/100):0;
 async function request(action:PolicyAction){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError("");setSuccess("");
  try{
   const res=await fetch("/api/local-staff/commission",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action),cache:"no-store",redirect:"error",signal:c.signal});
   if(!res.ok)throw Error(res.status===409?"Une règle plus récente existe. Actualise avant de modifier.":res.status===403||res.status===401?"Accès super-administrateur requis.":"Configuration indisponible. Actualise avant de réessayer.");
   const value=parseCommissionPolicy(await res.json());
   if(!value||!confirmsSave(value,action))throw Error("Règle non confirmée. Actualise avant de réessayer.");
   if(c.signal.aborted)return;
   setData(value);setPercent(String(value.history[0]!.platformPercent));setThreshold(String(value.history[0]!.withdrawalThreshold));setConfirmed(false);
   if(action.action==="SAVE")setSuccess("Nouvelle version de préparation enregistrée.");
  }catch(e){if(!c.signal.aborted){setData(null);setConfirmed(false);setError(e instanceof Error?e.message:"Configuration indisponible.");}}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void request({action:"READ"});return()=>{active.current?.abort();active.current=null;};},[]);
 return <div className={policy.root} aria-label="Configuration centrale des commissions">
  <section className={policy.hero} aria-label="Règles de répartition">
   <div className={policy.heroMain}>
    <span className={policy.heroIcon}><Settings2 size={23} aria-hidden="true"/></span>
    <div><div className={policy.kicker}>PILOTAGE COMMERCIAL · SUPER-ADMIN</div><h2>Règles de répartition</h2><p>Définis la part des artistes et celle de KÖDÖRÖ MUSIC.</p></div>
   </div>
   <div className={policy.heroActions}>
    <span className={policy.localChip}><span/> Préparation locale</span>
    <button type="button" className={policy.refresh} disabled={busy} onClick={()=>void request({action:"READ"})}><RefreshCw className={busy?policy.spin:""} size={16} aria-hidden="true"/>Actualiser les règles</button>
   </div>
  </section>
  <aside className={policy.safety}><ShieldCheck size={20} aria-hidden="true"/><div><strong>Aucun paiement actif</strong><p>Règles pour les futures ventes musicales, sans effet sur les reçus ni simulations existants. Le paiement et les règlements restent à intégrer.</p></div></aside>
  {busy&&<p role="status" className={styles.feedback}>Vérification de la configuration…</p>}
  {error&&<p role="alert" className={styles.error}>{error}</p>}
  {success&&<p role="status" className={policy.success}><CheckCircle2 size={19} aria-hidden="true"/>{success}</p>}
  {current&&<>
   <section className={policy.current} aria-label="Règle enregistrée">
    <div className={policy.currentTitle}><span className={policy.badge}><CheckCircle2 size={14} aria-hidden="true"/>Version {current.version}</span><strong>Règle enregistrée</strong><small>{date(current.recordedAt)}</small></div>
    <div className={policy.stat}><span className={policy.artistIcon}><Music2 size={19} aria-hidden="true"/></span><div><small>Part artiste</small><strong>{current.artistPercent}%</strong></div></div>
    <div className={policy.stat}><span className={policy.platformIcon}><Percent size={19} aria-hidden="true"/></span><div><small>Commission KÖDÖRÖ</small><strong>{current.platformPercent}%</strong></div></div>
    <div className={policy.stat}><span className={policy.walletIcon}><Wallet size={19} aria-hidden="true"/></span><div><small>Seuil de retrait prévu</small><strong>{money(current.withdrawalThreshold)}</strong></div></div>
   </section>
   <div className={policy.workspace}>
    <section className={policy.card} aria-label="Paramètres de répartition">
     <div className={policy.cardHead}><span className={policy.step}>01</span><div><h2>Paramètres commerciaux</h2><p>Ventes musicales des artistes · base nette après frais et taxes.</p></div></div>
     <form className={policy.form} onSubmit={e=>{e.preventDefault();if(valid&&changed&&confirmed&&!busy)void request({action:"SAVE",expectedVersion:current.version,platformPercent:p,withdrawalThreshold:t,confirmed:true});}}>
      <div className={policy.field}>
       <label htmlFor="kodoro-commission-percent">Commission KÖDÖRÖ (%)</label><div className={policy.inputWrap}><Percent size={18} aria-hidden="true"/><input id="kodoro-commission-percent" type="number" min={0} max={99} step={1} value={percent} disabled={busy} onChange={e=>{setPercent(e.target.value);setConfirmed(false);}} required/><span>%</span></div>
       <input className={policy.slider} aria-label="Ajuster la commission" type="range" min={0} max={99} step={1} value={/^\d{1,2}$/.test(percent)&&p<=99?p:current.platformPercent} disabled={busy} onChange={e=>{setPercent(e.target.value);setConfirmed(false);}}/>
       <div className={policy.scale}><span>0%</span><span>99%</span></div>
       <small>La part artiste est calculée automatiquement : 100% moins la commission.</small>
      </div>
      <div className={policy.field}>
       <label htmlFor="kodoro-withdrawal-threshold">Seuil de retrait prévu (FCFA)</label><div className={policy.inputWrap}><Wallet size={18} aria-hidden="true"/><input id="kodoro-withdrawal-threshold" type="number" min={5000} max={1000000} step={1} value={threshold} disabled={busy} onChange={e=>{setThreshold(e.target.value);setConfirmed(false);}} required/><span>FCFA</span></div><small>Minimum 5 000 FCFA. Aucun retrait réel n'est activé.</small>
      </div>
      {!valid&&<p className={styles.error} role="alert">Commission entière de 0 à 99 %, seuil de 5 000 à 1 000 000 FCFA.</p>}
      <div className={policy.confirmBox}><label className={policy.confirm}><input type="checkbox" checked={confirmed} disabled={busy||!valid||!changed} onChange={e=>setConfirmed(e.target.checked)}/><span>Je confirme cette nouvelle règle de préparation, sans effet rétroactif.</span></label><small>{changed?"Vérifie les paramètres et le calcul avant d’enregistrer.":"Aucune modification en attente."}</small></div>
      <div className={policy.formActions}><button type="button" className={policy.secondary} disabled={busy||!changed} onClick={()=>{setPercent(String(current.platformPercent));setThreshold(String(current.withdrawalThreshold));setConfirmed(false);}}><RotateCcw size={16} aria-hidden="true"/>Annuler</button><button type="submit" className={policy.save} disabled={!valid||!changed||!confirmed||busy}>Enregistrer la nouvelle règle <ArrowRight size={17} aria-hidden="true"/></button></div>
     </form>
    </section>
    <section className={policy.card+" "+policy.simulator} aria-label="Simulation de la répartition">
     <div className={policy.cardHead}><span className={policy.step}>02</span><div><h2>Aperçu de la répartition</h2><p>Simulation indicative, sans transaction.</p></div></div>
     <div className={policy.ringArea}>
      <div className={policy.ring} style={{"--share":valid?(100-p)+"%":"0%"} as CSSProperties} data-valid={valid}><div><small>Part artiste</small><strong>{valid?100-p:"—"}<span>%</span></strong><small>du montant net</small></div></div>
      <div className={policy.legend}>
       <div><span className={policy.legendArtist}/> <div>Part artiste prévue<strong>{valid?100-p:"—"}%</strong></div></div>
       <div><span className={policy.legendPlatform}/> <div>Commission KÖDÖRÖ prévue<strong>{valid?p:"—"}%</strong></div></div>
      </div>
     </div>
     <div className={policy.example}>
      <div className={policy.exampleHead}><Calculator size={17} aria-hidden="true"/><strong>Exemple pour {money(sample)} nets, après frais et taxes</strong></div>
      <div className={policy.sampleOptions} aria-label="Montant net de simulation">{[500,1000,5000].map(n=><button type="button" key={n} aria-pressed={sample===n} onClick={()=>setSample(n)}>{money(n)}</button>)}</div>
      {valid?<div className={policy.exampleAmounts}><span>Artiste : {money(sample-commission)}</span><span>KÖDÖRÖ : {money(commission)}</span></div>:<p>Renseigne une règle valide pour afficher les montants.</p>}
      <small><LockKeyhole size={13} aria-hidden="true"/> Les montants affichés ne sont pas des revenus réels.</small>
     </div>
     <p className={policy.professionalNote}>Les prestations professionnelles ont leurs propres règles, non configurées ici.</p>
    </section>
   </div>
   <section className={policy.card} aria-label="Historique des règles">
    <div className={policy.historyHead}><div className={policy.cardHead}><span className={policy.step}><History size={20} aria-hidden="true"/></span><div><h2>Historique des règles</h2><p>Les 20 dernières versions sont affichées. Les anciennes versions restent conservées.</p></div></div><span className={policy.badge}>{data!.history.length} version(s)</span></div>
    <div className={policy.history}>{data!.history.map((v,i)=><article key={v.version}><div className={policy.historyMark}>{i===0?<CheckCircle2 size={18} aria-hidden="true"/>:<History size={17} aria-hidden="true"/>}</div><div className={policy.historyInfo}><strong>Version {v.version} · {v.artistPercent}% artiste / {v.platformPercent}% KÖDÖRÖ</strong><small>{date(v.recordedAt)} · {v.recordedBy}</small></div><span className={policy.historyThreshold}>Seuil : {money(v.withdrawalThreshold)}</span>{i===0?<span className={policy.badge}>Dernière règle</span>:<span className={policy.archive}>Archivée</span>}</article>)}</div>
   </section>
  </>}
 </div>;
}
