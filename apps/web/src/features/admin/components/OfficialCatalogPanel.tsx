"use client";
import {useEffect,useRef,useState} from "react";
import {AudioLines,Disc3,FileAudio,ShieldCheck,Sparkles,Upload} from "lucide-react";
import {MAX_OFFICIAL_AUDIO,MIN_OFFICIAL_AUDIO,OFFICIAL_PUBLISHER,parseOfficialCatalog,type OfficialAction,type OfficialCatalog,type OfficialQuality,type OfficialTrack,REVIEW_REASONS} from "../services/official-catalog-contract";
import type {StaffDashboard} from "../services/local-staff-contract";
import styles from "./StaffDashboard.module.css";
const initial={title:"",artistCredit:"",rightsHolder:"",authorizationRef:"",rightsAttested:false};
const qualityLabels={TECHNICAL_PASSED:"Contrôle sonore réussi",TECHNICAL_FAILED:"Contrôle sonore échoué",CORRECTION_REQUIRED:"Correction sonore nécessaire",MANUAL_REVIEW:"Vérification sonore requise"} as const;
const qualityIssues:Record<string,string>={INVALID_SIZE:"Taille invalide",PROBE_FAILED:"Format illisible",INVALID_AUDIO_STREAMS:"Une seule piste audio attendue",UNSUPPORTED_FORMAT:"Format non autorisé",INVALID_DURATION:"Durée invalide",LOW_SAMPLE_RATE:"Fréquence inférieure à 44,1 kHz",LOW_BIT_DEPTH:"Résolution inférieure à 16 bits",CHANNEL_REVIEW:"Stéréo à vérifier",LOW_MP3_BITRATE:"MP3 inférieur à 320 kb/s",DECODE_FAILED:"Décodage impossible",LOUDNESS_UNAVAILABLE:"Volume non mesurable",SILENT_OR_VERY_QUIET:"Audio silencieux ou très faible",PEAK_UNAVAILABLE:"Crête non mesurable",TRUE_PEAK_REVIEW:"Crête supérieure à −1 dBTP",LOUDNESS_LOW:"Volume trop faible (sous −24 LUFS)",LOUDNESS_HIGH:"Volume très fort (au-dessus de −8 LUFS)",CLIPPING_RISK:"Risque d’écrêtage ou saturation",LONG_SILENCE:"Silence prolongé détecté",SILENCE_UNAVAILABLE:"Mesure du silence indisponible"};
const value=(v:number|null,unit:string,div=1)=>v===null?"Non mesuré":(v/div).toLocaleString("fr-FR",{maximumFractionDigits:2})+" "+unit;
function SoundReport({q}:{q:OfficialQuality}){
 return <div className={styles.soundReport}><div><strong>{qualityLabels[q.verdict]}</strong><span className={q.verdict==="TECHNICAL_PASSED"?styles.goodBadge:styles.mutedBadge}>{q.verdict==="TECHNICAL_PASSED"?"Conforme":"Validation bloquée"}</span></div>
 <dl><div><dt>Volume intégré</dt><dd>{value(q.acoustic.integratedLufs,"LUFS")}</dd></div><div><dt>Crête réelle</dt><dd>{value(q.acoustic.truePeakDbtp,"dBTP")}</dd></div><div><dt>Plage dynamique</dt><dd>{value(q.acoustic.loudnessRangeLu,"LU")}</dd></div><div><dt>Silences prolongés</dt><dd>{value(q.acoustic.longSilenceSeconds,"s")}</dd></div><div><dt>Échantillonnage</dt><dd>{value(q.technical.sampleRate,"kHz",1000)}</dd></div><div><dt>Canaux</dt><dd>{q.technical.channels===2?"Stéréo":value(q.technical.channels,"")}</dd></div><div><dt>Résolution</dt><dd>{value(q.technical.bitDepth,"bits")}</dd></div><div><dt>Débit</dt><dd>{value(q.technical.bitrate,"kb/s",1000)}</dd></div></dl>
 {q.issues.length>0&&<ul>{q.issues.map((i,n)=><li key={i.code+n}>{qualityIssues[i.code]??i.code}</li>)}</ul>}
 <p>Les mesures ne jugent pas le mixage artistique. Une écoute humaine reste nécessaire avant diffusion.</p></div>;
}
const reviewReasons:Record<string,string>={SOUND_ISSUE:"Qualité sonore ou mixage insuffisant",RIGHTS_UNCONFIRMED:"Droits non confirmés",METADATA_ISSUE:"Crédits ou métadonnées à corriger",RIGHTS_AND_SOUND_VERIFIED:"Écoute et droits vérifiés"};
function EditorialReview({track,busy,act}:{track:OfficialTrack;busy:boolean;act:(action:OfficialAction)=>void}){
 const [listened,setListened]=useState(false),[rights,setRights]=useState(false),[reason,setReason]=useState<typeof REVIEW_REASONS[number]>("SOUND_ISSUE");
 if(track.status!=="SUBMITTED"||!track.submissionVersion)return null;
 if(track.review)return <div className={styles.soundReport}><strong>{track.review.decision==="APPROVED"?"Revue éditoriale validée":"Titre à corriger"}</strong><p>{reviewReasons[track.review.reason]} · {new Date(track.review.reviewedAt).toLocaleDateString("fr-FR")}</p><p>La décision est privée. Aucun morceau n’est publié publiquement.</p></div>;
 const submissionVersion=track.submissionVersion;
 return <div className={styles.editorialReview}><strong>Validation éditoriale et juridique</strong><p>Écoute le morceau et vérifie le justificatif de droits avant de prendre ta décision.</p>
  <label><input type="checkbox" checked={listened} onChange={e=>setListened(e.target.checked)}/> J’ai écouté le morceau et vérifié la qualité du mixage.</label>
  <label><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/> J’ai examiné le justificatif des droits et les crédits.</label>
  <button type="button" className={styles.primaryButton} disabled={busy||!listened||!rights} onClick={()=>{if(window.confirm("Confirmer la revue privée de ce titre, sans le publier ?"))act({action:"REVIEW",trackId:track.id,submissionVersion,decision:"APPROVED",reason:"RIGHTS_AND_SOUND_VERIFIED",listened:true,rightsVerified:true});}}>Valider la revue</button>
  <div className={styles.staffActions}><select aria-label={"Motif de refus "+track.title} value={reason} onChange={e=>{const r=REVIEW_REASONS.find(x=>x===e.target.value);if(r)setReason(r);}}>{REVIEW_REASONS.map(r=><option key={r} value={r}>{reviewReasons[r]}</option>)}</select>
  <button type="button" className={styles.logout} disabled={busy} onClick={()=>{if(window.confirm("Refuser cette version et demander une correction ?"))act({action:"REVIEW",trackId:track.id,submissionVersion,decision:"REJECTED",reason,listened,rightsVerified:rights});}}>Refuser la revue</button></div>
 </div>;
}
export function OfficialCatalogPanel({role}:{role:StaffDashboard["role"]}){
 const editor=role==="SUPER_ADMIN"||role==="EDITORIAL_MANAGER",audio=role==="SUPER_ADMIN"||role==="AUDIO_MANAGER";
 const [data,setData]=useState<OfficialCatalog|null>(null),[form,setForm]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [showForm,setShowForm]=useState(false);
 const running=useRef<AbortController|null>(null);
 async function act(action:OfficialAction,file?:File){
  if(running.current)return;
  const controller=new AbortController();running.current=controller;setBusy(true);setError("");
  try{
   const attaching=action.action==="ATTACH";
   if(attaching&&(!file||file.size<MIN_OFFICIAL_AUDIO||file.size>MAX_OFFICIAL_AUDIO)){setError("Fichier audio requis : 256 octets à 24 Mio.");return;}
   const res=await fetch("/api/local-staff/official"+(attaching?"?trackId="+encodeURIComponent(action.trackId):""),{
    method:"POST",headers:{"Content-Type":attaching?"application/octet-stream":"application/json"},body:attaching?file:JSON.stringify(action),cache:"no-store",redirect:"error",signal:controller.signal,
   });
   if(controller.signal.aborted)return;
   if(!res.ok){setError(res.status===403?"Ton rôle ne permet pas cette action.":res.status===409?"État du titre ou limite de stockage incompatible. Actualise la liste.":res.status===415?"Format audio non reconnu. Utilise MP3, WAV ou FLAC.":"Le catalogue privé est indisponible.");return;}
   const parsed=parseOfficialCatalog(await res.json());
   if(!parsed||controller.signal.aborted){if(!controller.signal.aborted)setError("Réponse du serveur non confirmée.");return;}
   setData(parsed);if(action.action==="CREATE"){setForm(initial);setShowForm(false);}
  }catch{if(!controller.signal.aborted)setError("Impossible de confirmer l’opération.");}
  finally{if(running.current===controller)running.current=null;if(!controller.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{void act({action:"LIST"});return()=>{running.current?.abort();running.current=null;};},[]);
 return <div className={styles.overview}>
  <div className={styles.overviewHero}><div><span className={styles.eyebrow}>ÉDITION · PRODUCTION · VALORISATION</span><h2>{OFFICIAL_PUBLISHER}</h2><p>Catalogue de l’entreprise. Le crédit des artistes et les droits restent identifiés pour chaque titre.</p></div><span className={styles.heroShield}><Disc3 size={44} strokeWidth={1.2}/></span></div>
  <section className={styles.panel} aria-label="Catalogue officiel de l’entreprise">
   <div className={styles.sectionTitle}><div><h2>Musique officielle</h2><p>{data?data.tracks.length+" titre(s) privé(s) · "+data.tracks.filter(t=>t.featured).length+" sélection(s) éditoriale(s)":"Catalogue privé"}</p></div><span className={styles.mutedBadge}>Publication publique verrouillée</span></div>
   {error&&<p className={styles.error} role="alert">{error}</p>}
   {busy&&<p className={styles.feedback} role="status">Traitement en cours…</p>}
   <div className={styles.officialToolbar}><button type="button" className={styles.iconButton} disabled={busy} onClick={()=>void act({action:"LIST"})}>Actualiser</button>{editor&&<button type="button" className={styles.primaryButton} disabled={busy} onClick={()=>setShowForm(v=>!v)}>{showForm?"Fermer le formulaire":"Ajouter un titre officiel"} <Disc3 size={17}/></button>}</div>
   {editor&&showForm&&<form className={styles.officialForm} onSubmit={e=>{e.preventDefault();if(form.rightsAttested)void act({action:"CREATE",title:form.title.trim(),artistCredit:form.artistCredit.trim(),rightsHolder:form.rightsHolder.trim(),authorizationRef:form.authorizationRef.trim(),rightsAttested:true});}}>
    <label>Titre du morceau<input required minLength={2} maxLength={160} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
    <label>Artiste crédité<input required minLength={2} maxLength={120} value={form.artistCredit} onChange={e=>setForm({...form,artistCredit:e.target.value})}/></label>
    <label>Titulaire des droits<input required minLength={2} maxLength={160} value={form.rightsHolder} onChange={e=>setForm({...form,rightsHolder:e.target.value})}/></label>
    <label>Référence de l’autorisation<input required minLength={3} maxLength={160} placeholder="Référence du contrat ou des droits détenus" value={form.authorizationRef} onChange={e=>setForm({...form,authorizationRef:e.target.value})}/></label>
    <label className={styles.officialCheck}><input type="checkbox" checked={form.rightsAttested} onChange={e=>setForm({...form,rightsAttested:e.target.checked})}/> Je confirme que l’entreprise dispose des droits nécessaires pour préparer ce titre et conserve le justificatif.</label>
    <button type="submit" className={styles.primaryButton} disabled={busy||!form.rightsAttested}>Créer le brouillon officiel</button>
   </form>}
   {data&&data.tracks.length===0&&<div className={styles.empty}><span className={styles.emptyIcon}><AudioLines size={24}/></span><strong>Aucun titre officiel.</strong><p>Les morceaux préparés pour le compte de l’entreprise apparaîtront ici.</p></div>}
   <div className={styles.officialGrid}>{data?.tracks.map(t=><article key={t.id} className={styles.officialTrack}>
    <div className={styles.officialTrackHeader}><span className={styles.serviceIcon}><FileAudio size={20}/></span><span className={t.status==="SUBMITTED"?styles.goodBadge:styles.mutedBadge}>{t.status==="SUBMITTED"?"En revue privée":"Brouillon"}</span>{t.featured&&<span className={styles.goodBadge}>Sélection éditoriale</span>}</div>
    <h3>{t.title}</h3><p>Artiste : {t.artistCredit}</p><p>Publication prévue : {OFFICIAL_PUBLISHER}</p><p>Droits : {t.rightsHolder} · Réf. {t.authorizationRef}</p>
    <div className={styles.note}><AudioLines size={20}/><div><strong>{t.audio?t.audio.format+" · "+(t.audio.sizeBytes/1048576).toFixed(2)+" Mio":"Audio non déposé"}</strong><p>{t.audio?"Fichier privé reçu. Analyse sonore obligatoire avant revue.":"MP3, WAV ou FLAC · 24 Mio maximum."}</p></div></div>
    {t.audio&&(t.audio.quality?<SoundReport q={t.audio.quality}/>:<div className={styles.note}><ShieldCheck size={19}/><div><strong>Analyse sonore en attente</strong><p>Le moteur local doit analyser le fichier avant de permettre la revue.</p></div></div>)}
    {t.audio?.quality?.verdict==="TECHNICAL_PASSED"&&<div className={styles.privateListen}><strong>Écoute privée staff</strong><audio controls controlsList="nodownload" preload="none" aria-label={"Écoute privée "+t.title} src={"/api/local-staff/official-preview?trackId="+encodeURIComponent(t.id)}/><p>Lecture réservée aux membres staff habilités.</p></div>}
    {editor&&t.status==="SUBMITTED"&&<EditorialReview key={t.submissionVersion} track={t} busy={busy} act={a=>void act(a)}/>}
    {t.review&& !editor&&<p className={styles.goodBadge}>{t.review.decision==="APPROVED"?"Revue validée":"Revue refusée"}</p>}
    <div className={styles.officialTrackActions}>
     {audio&&t.status==="DRAFT"&&!t.audio&&<label className={styles.officialUpload}><Upload size={17}/> Déposer l’audio<input type="file" aria-label={"Déposer audio "+t.title} accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void act({action:"ATTACH",trackId:t.id},f);}}/></label>}
     {audio&&t.status==="DRAFT"&&t.audio&&<button type="button" className={styles.logout} disabled={busy} onClick={()=>{if(window.confirm("Retirer uniquement ce fichier audio privé ?"))void act({action:"REMOVE_AUDIO",trackId:t.id});}}>Retirer l’audio</button>}
     {editor&&<button type="button" className={styles.iconButton} disabled={busy} onClick={()=>void act({action:"FEATURE",trackId:t.id,featured:!t.featured})}><Sparkles size={16}/>{t.featured?"Retirer de la sélection":"Sélectionner"}</button>}
     {editor&&t.status==="DRAFT"&&<button type="button" className={styles.primaryButton} disabled={busy||t.audio?.quality?.verdict!=="TECHNICAL_PASSED"} onClick={()=>void act({action:"SUBMIT",trackId:t.id})}>Soumettre à la revue</button>}
     {editor&&t.status==="SUBMITTED"&&<button type="button" className={styles.iconButton} disabled={busy} onClick={()=>void act({action:"REOPEN",trackId:t.id})}>Rouvrir le brouillon</button>}
    </div>
   </article>)}</div>
   <div className={styles.note}><ShieldCheck size={19}/><div><strong>Catalogue privé, sans publication automatique</strong><p>La sélection prépare la valorisation, sans mise en avant publique. La revue finale, le contrôle audio et les droits doivent être validés avant diffusion ou vente.</p></div></div>
  </section>
 </div>;
}
