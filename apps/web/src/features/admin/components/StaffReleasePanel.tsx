"use client";
import {useEffect,useRef,useState} from "react";
import {Disc3,ShieldCheck} from "lucide-react";
import {parseStaffReleaseAction,parseStaffReleaseResponse,type StaffReleaseAction,type StaffReleaseDetail,type StaffReleaseList} from "../services/staff-release-contract";
import styles from "./StaffDashboard.module.css";
const labels={PENDING:"En attente",APPROVED_METADATA:"Dossier validé",CHANGES_REQUIRED:"Corrections demandées",STALE:"Dossier modifié"} as const;
const audioLabels={MISSING:"Audio absent",PENDING:"Analyse en attente",TECHNICAL_PASSED:"Conforme",TECHNICAL_FAILED:"Échec technique",CORRECTION_REQUIRED:"Correction nécessaire",MANUAL_REVIEW:"Contrôle manuel"} as const;
export function StaffReleasePanel(){
 const [list,setList]=useState<StaffReleaseList|null>(null),[detail,setDetail]=useState<StaffReleaseDetail|null>(null),[query,setQuery]=useState(""),[applied,setApplied]=useState("");
 const [note,setNote]=useState(""),[reference,setReference]=useState(""),[listened,setListened]=useState(false),[rights,setRights]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);
 async function request(a:StaffReleaseAction,c:AbortController){
  const res=await fetch("/api/local-staff/releases",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a),cache:"no-store",redirect:"error",signal:c.signal});
  if(!res.ok)throw Error(res.status===409?"La version du dossier a changé ou n’est pas validée. Actualise le dossier.":res.status===403?"Accès refusé.":"Revue administrative indisponible.");
  const value=parseStaffReleaseResponse(a,await res.json());if(!value)throw Error("Réponse non confirmée.");return value;
 }
 function reset(){setNote("");setReference("");setListened(false);setRights(false);}
 async function run(a:StaffReleaseAction){
  if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setError("");setNotice("");
  try{
   const value=await request(a,c);if(c.signal.aborted)return;
   if("kind" in value){if(value.kind==="LIST"){setList(value);setDetail(null);if("query" in a)setApplied(a.query);}else{setDetail(value);reset();}}
   else{setNotice("Décision privée enregistrée.");const newer=await request({action:"DETAIL",submissionId:value.submissionId},c);if(!c.signal.aborted&&"kind" in newer&&newer.kind==="DETAIL"){setDetail(newer);reset();}}
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Opération non confirmée.");}
  finally{if(active.current===c)active.current=null;if(!c.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void run({action:"LIST",query:"",offset:0});return()=>{active.current?.abort();active.current=null;};},[]);
 const search=(offset=0,search=applied)=>void run({action:"LIST",query:search,offset});
 function decide(a:unknown,message:string){const parsed=parseStaffReleaseAction(a);if(parsed&&window.confirm(message))void run(parsed);}
 return <section className={styles.panel} aria-label="Revue des sorties artistes">
  <div className={styles.sectionTitle}><div><h2>Sorties des artistes à valider</h2><p>Contrôle des fichiers, des droits et du dossier de publication.</p></div><span className={styles.mutedBadge}>Revue privée</span></div>
  {error&&<p role="alert" className={styles.error}>{error}</p>}{notice&&<p role="status" className={styles.goodBadge}>{notice}</p>}{busy&&<p role="status" className={styles.feedback}>Vérification…</p>}
  {!detail?<><form className={styles.accountSearch} onSubmit={e=>{e.preventDefault();search(0,query.trim());}}><label>Artiste ou sortie<input value={query} maxLength={80} onChange={e=>setQuery(e.target.value)}/></label><button type="submit" className={styles.primaryButton} disabled={busy}>Rechercher</button></form>
   {!busy&&list?.items.length===0&&<div className={styles.empty}><span className={styles.emptyIcon}><Disc3 size={22}/></span><strong>Aucun dossier soumis.</strong></div>}
   <div className={styles.staffTable}>{list?.items.map(row=><article className={styles.accountRow} key={row.submissionId}><div><strong>{row.title}</strong><p>{row.artist} · {row.kind}</p></div><span className={styles.mutedBadge}>{labels[row.status]}</span><button className={styles.primaryButton} disabled={busy} onClick={()=>void run({action:"DETAIL",submissionId:row.submissionId})}>Examiner le dossier</button></article>)}</div>
   {list&&<div className={styles.accountPager}><button type="button" className={styles.iconButton} disabled={busy||list.offset===0} onClick={()=>search(list.offset-50)}>Précédent</button><span>Page {Math.floor(list.offset/50)+1}</span><button className={styles.iconButton} disabled={busy||!list.hasMore||list.offset>=10000} onClick={()=>search(list.offset+50)}>Suivant</button></div>}
  </>:<>
   <div className={styles.officialToolbar}><button className={styles.iconButton} disabled={busy} onClick={()=>search(list?.offset??0)}>Retour aux dossiers</button><button className={styles.iconButton} disabled={busy} onClick={()=>void run({action:"DETAIL",submissionId:detail.submissionId})}>Actualiser</button></div>
   <h3>{detail.title} · {detail.releaseKind}</h3><p>{labels[detail.status]}{detail.note&&" · "+detail.note}</p>
   <div className={styles.officialGrid}>{detail.tracks.map(t=><article key={t.id} className={styles.officialTrack}><h3>{t.title}</h3><p>Audio : {audioLabels[t.audioStatus]}</p>
    {t.rights?<><p>{t.rights.basis==="LICENSE"?"Licence":"Œuvre originale"} · {t.rights.streaming?"Streaming autorisé":"Streaming non autorisé"} · {t.rights.sale?"Vente autorisée":"Vente non autorisée"}</p>{t.rights.reference&&<p>Justificatif : {t.rights.reference}</p>}</>:<p>Droits non déclarés</p>}
    {t.previewAvailable&&<div className={styles.privateListen}><strong>Écoute staff privée</strong><audio controls controlsList="nodownload" preload="none" aria-label={"Écoute privée "+t.title} src={"/api/local-staff/artist-preview?"+new URLSearchParams({submissionId:detail.submissionId,draftId:t.id})}/></div>}
   </article>)}</div>
   {detail.status==="PENDING"&&<div className={styles.editorialReview}><strong>Décision du responsable éditorial</strong><label><input type="checkbox" checked={listened} onChange={e=>setListened(e.target.checked)}/> J’ai écouté toutes les pistes.</label><label><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/> J’ai vérifié les droits de chaque piste.</label>
    <label>Note de revue<input className={styles.reviewNote} value={note} maxLength={500} onChange={e=>setNote(e.target.value)}/></label>
    <button className={styles.primaryButton} disabled={busy||!detail.ready||!listened||!rights} onClick={()=>decide({action:"DECIDE",submissionId:detail.submissionId,revision:detail.revision,decision:"APPROVED_METADATA",note:note.trim()||null,listened:true,rightsVerified:true},"Valider le dossier privé, sans publier la sortie ?")}>Valider le dossier</button>
    <button className={styles.logout} disabled={busy||note.trim().length<3} onClick={()=>decide({action:"DECIDE",submissionId:detail.submissionId,revision:detail.revision,decision:"CHANGES_REQUIRED",note:note.trim(),listened,rightsVerified:rights},"Demander des corrections à l’artiste ?")}>Demander des corrections</button>
   </div>}
   {detail.staffApproved&&detail.official!=="PREPARED"&&<div className={styles.editorialReview}><strong>Préparer la publication KÖDÖRÖ MUSIC OFFICIEL</strong><p>Ne valide que si l’artiste a autorisé cette attribution éditoriale.</p><label>Référence de l’autorisation officielle<input className={styles.reviewNote} value={reference} maxLength={160} onChange={e=>setReference(e.target.value)}/></label><button className={styles.primaryButton} disabled={busy||reference.trim().length<3} onClick={()=>decide({action:"PREPARE_OFFICIAL",submissionId:detail.submissionId,revision:detail.revision,reference:reference.trim()},"Préparer cette attribution, sans publier ?")}>Préparer l’attribution officielle</button></div>}
   {detail.official!=="NONE"&&<div className={styles.note}><ShieldCheck size={20}/><div><strong>{detail.official==="PREPARED"?"Attribution officielle préparée":"Attribution à revoir"}</strong><p>Aucune publication publique n’est activée.</p><button className={styles.logout} disabled={busy} onClick={()=>decide({action:"WITHDRAW_OFFICIAL",submissionId:detail.submissionId},"Retirer l’attribution officielle privée ?")}>Retirer la préparation</button></div></div>}
  </>}
  <div className={styles.note}><ShieldCheck size={20}/><div><strong>La décision est liée à la version de chaque audio.</strong><p>Une modification des droits, des pistes ou du rapport sonore exige une nouvelle soumission. Aucun paiement ni publication publique.</p></div></div>
 </section>;
}
