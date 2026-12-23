"use client";

import Link from "next/link";
import {AudioAcceptanceRules} from "@/features/audio/components/AudioAcceptanceRules";
import { useEffect,useRef,useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { artistAudioRequest,ArtistAudioApiError } from "../services/artist-audio-api";
import { MAX_AUDIO_BYTES,MIN_AUDIO_BYTES,type ArtistAudioRequest,type DraftAudioSnapshot } from "../services/artist-audio-contract";
const button="rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const analysisLabels = {
  TECHNICAL_PASSED: "Contrôle technique réussi",
  TECHNICAL_FAILED: "Contrôle technique échoué",
  CORRECTION_REQUIRED: "Correction audio nécessaire",
  MANUAL_REVIEW: "Vérification manuelle nécessaire",
} as const;
const issueLabels: Record<string,string> = {
  INVALID_SIZE:"Taille du fichier hors limites.",
  PROBE_FAILED:"Impossible de lire le format audio.",
  INVALID_AUDIO_STREAMS:"Une seule piste audio est attendue.",
  UNSUPPORTED_FORMAT:"Format ou codec non autorisé.",
  INVALID_DURATION:"Durée audio invalide.",
  LOW_SAMPLE_RATE:"Fréquence d’échantillonnage inférieure à 44,1 kHz.",
  LOW_BIT_DEPTH:"Résolution audio inférieure à 16 bits ou inconnue.",
  CHANNEL_REVIEW:"Nombre de canaux à vérifier.",
  LOW_MP3_BITRATE:"Débit MP3 inférieur à 320 kb/s. Demande le master WAV/FLAC original ou un MP3 natif conforme.",
  DECODE_FAILED:"Impossible de décoder le fichier.",
  LOUDNESS_UNAVAILABLE:"Niveau sonore non mesurable.",
  SILENT_OR_VERY_QUIET:"Fichier silencieux ou niveau très faible.",
  PEAK_UNAVAILABLE:"Niveau de crête non mesurable.",
  TRUE_PEAK_REVIEW:"Niveau de crête au-dessus du seuil recommandé.",
};

function DraftAudioForm({draftId}:{draftId:string}){
  const [view,setView]=useState<DraftAudioSnapshot|null>(null);
  const [file,setFile]=useState<File|null>(null);
  const [rights,setRights]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [notice,setNotice]=useState("");
  const [problem,setProblem]=useState("");
  const [code,setCode]=useState<number|null>(null);
  const [busy,setBusy]=useState(false);
  const active=useRef<AbortController|null>(null);
  const input=useRef<HTMLInputElement|null>(null);

  async function submit(request:ArtistAudioRequest,upload?:File){
    if(active.current)return;
    const controller=new AbortController();
    active.current=controller;setBusy(true);setProblem("");setNotice("");setCode(null);
    try{
      const result=await artistAudioRequest(request,controller.signal,upload);
      if(controller.signal.aborted)return;
      setView(result);setFile(null);setRights(false);setConfirm(false);
      if(input.current)input.current.value="";
      if(request.action==="ATTACH")setNotice("Fichier enregistré en privé. Analyse audio en attente.");
      if(request.action==="REMOVE")setNotice("Fichier retiré du brouillon.");
    }catch(error){
      if(controller.signal.aborted)return;
      const result=error instanceof ArtistAudioApiError?error.status:0;
      setCode(result);
      if([401,403,404,409,0,502,503].includes(result))setView(null);
      setProblem(result===413?"Le fichier dépasse 24 Mio."
        :result===415?"Le format WAV, FLAC ou MP3 n’a pas été reconnu."
        :result===409?"Un fichier est déjà joint, ou ton quota de stockage local est atteint."
        :result===400?"Vérifie le fichier et la confirmation des droits."
        :"Impossible de confirmer l’état du dépôt. Revérifie avant de réessayer.");
    }finally{
      if(active.current===controller)active.current=null;
      if(!controller.signal.aborted)setBusy(false);
    }
  }

  useEffect(()=>{void submit({action:"READ",draftId});return()=>{active.current?.abort();active.current=null;};},[draftId]);
  if(code===401)return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
  if(code===403)return <Link href="/artist-studio/access" className="underline">La demande artiste doit être approuvée.</Link>;
  if(code===404)return <p>Ce brouillon n’est pas disponible pour ton compte.</p>;
  if(!view)return problem?<div className="space-y-3"><p role="alert">{problem}</p>
    <button type="button" className={button} disabled={busy} onClick={()=>void submit({action:"READ",draftId})}>Revérifier le dépôt</button></div>
    :<p role="status">Vérification du brouillon…</p>;

  return <div className="space-y-4">
    {notice&&<p role="status">{notice}</p>}
    {problem&&<p role="alert">{problem}</p>}
    {view.audio?<div className="space-y-3">
      <p>Fichier {view.audio.format} · {(view.audio.sizeBytes/(1024*1024)).toFixed(2)} Mio</p>
      {view.audio.analysis ? <div className="space-y-2">
        <p><strong>{analysisLabels[view.audio.analysis.verdict]}</strong> · Fichier privé, non publié.</p>
        {view.audio.analysis.issues.length>0 && <ul className="list-disc pl-5">
          {view.audio.analysis.issues.map((issue,index)=><li key={issue.code+index}>{issueLabels[issue.code]??issue.code}</li>)}
        </ul>}
      </div> : <p>Déposé en privé, non publié. Analyse audio en attente.</p>}
      {view.audio.previewAvailable===true && <section className="space-y-2">
        <h2 className="font-semibold">Aperçu privé autorisé</h2>
        <audio controls preload="none" className="max-w-full" aria-label="Écouter l’aperçu privé"
          src={"/api/local-listener/draft-preview?draftId="+encodeURIComponent(draftId)} />
        <p className="text-sm opacity-80">Écoute réservée à ton compte. Rien n’est publié dans le catalogue.</p>
      </section>}
      {confirm?<div role="group" aria-label="Confirmer le retrait du fichier" className="flex gap-3">
        <button type="button" className={button} disabled={busy} onClick={()=>void submit({action:"REMOVE",draftId})}>Confirmer le retrait</button>
        <button type="button" className={button} disabled={busy} onClick={()=>setConfirm(false)}>Annuler</button>
      </div>:<button type="button" className={button} disabled={busy} onClick={()=>setConfirm(true)}>Retirer le fichier</button>}
    </div>:<form className="space-y-4" onSubmit={event=>{
      event.preventDefault();
      if(file&&rights&&file.size>=MIN_AUDIO_BYTES&&file.size<=MAX_AUDIO_BYTES)void submit({action:"ATTACH",draftId,rights:"1"},file);
    }}>
      <label className="flex flex-col gap-2">Fichier audio (WAV, FLAC ou MP3, 24 Mio max.)
        <input ref={input} type="file" accept=".wav,.flac,.mp3,audio/wav,audio/flac,audio/mpeg" required disabled={busy}
          onChange={event=>{
            const chosen=event.target.files?.[0]??null;
            if(chosen&&(chosen.size<MIN_AUDIO_BYTES||chosen.size>MAX_AUDIO_BYTES)){
              event.target.value="";setFile(null);setProblem("Choisis un fichier audio de 256 octets à 24 Mio.");
            }else{setFile(chosen);setProblem("");}
          }}/>
      </label>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={rights} required disabled={busy} onChange={event=>setRights(event.target.checked)}/>
        <span>Je confirme détenir les droits nécessaires ou l’autorisation de déposer ce fichier.</span>
      </label>
      <button className={button} type="submit" disabled={busy||!file||!rights}>{busy?"Envoi en cours…":"Déposer le fichier"}</button>
    </form>}
  </div>;
}

export function ArtistDraftAudioPage({draftId}:{draftId:string}){
  const account=useListenerAccount();
  return <main className="mx-auto max-w-2xl space-y-4 px-5 py-10">
    <Link className="underline" href="/artist-studio/workspace">Retour aux brouillons privés</Link>
    <h1 className="text-3xl font-bold">Dépôt audio privé</h1>
    <p>Le fichier reste lié à ce brouillon. Une analyse est lancée séparément avant toute revue de publication.</p>
    <AudioAcceptanceRules/>
    {account?.status==="authenticated"&&account.profile?.userId
      ?<DraftAudioForm key={JSON.stringify([account.profile.userId,draftId])} draftId={draftId}/>
      :account?.status==="loading"?<p role="status">Vérification de ta session…</p>
      :account?.status==="guest"?<Link href="/login" className="underline">Connecte-toi pour accéder au dépôt</Link>
      :<p>Le dépôt est indisponible dans cet environnement.</p>}
  </main>;
}
