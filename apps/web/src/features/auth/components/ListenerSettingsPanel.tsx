"use client";

import { useEffect,useRef,useState,type FormEvent } from "react";
import Link from "next/link";
import { openPrivacyPreferences } from "../../privacy/services/privacyStorage";
import { useRouter } from "next/navigation";
import { CheckCircle2,Globe,LogOut,ShieldCheck,Smartphone,Trash2 } from "lucide-react";
import type { ListenerAccount } from "./ListenerAccountProvider";
import type { ListenerProfile } from "../services/listener-profile-contract";
import { LISTENER_LANGUAGES,isListenerLanguage,type ListenerLanguage,type DeletionResult,type DeletionChallenge } from "../services/listener-settings-contract";
import { updateListenerLanguage,revokeOtherListenerSessions,requestListenerDeletion,confirmListenerDeletion,
  ListenerSettingsApiError,settingsErrorMessage } from "../services/listener-settings-api";

const card="rounded-2xl border border-white/10 bg-[#151517] p-5 sm:p-6";
const field="w-full rounded-xl border border-white/10 bg-[#09090b] px-3 py-3 text-sm text-white outline-none focus:border-[#ff783e] disabled:opacity-50";
const secondary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-zinc-100 hover:border-[#ff783e]/50 disabled:cursor-not-allowed disabled:opacity-50";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#ff783e] px-4 py-2.5 text-sm font-bold text-black hover:bg-[#ff925f] disabled:cursor-not-allowed disabled:opacity-50";
const danger="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-bold text-red-300 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50";
const finalDanger="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50";
type Operation="language"|"sessions"|"request"|"confirm"|"logout";
type Step="closed"|"warning"|"code";

export default function ListenerSettingsPanel({account,profile,disabled,onBusyChange,onDeleted}:{
  account:ListenerAccount;profile:ListenerProfile;disabled:boolean;
  onBusyChange:(busy:boolean)=>void;onDeleted:(result:DeletionResult)=>void;
}){
  const router=useRouter(),pending=useRef(false),otpRef=useRef<HTMLInputElement>(null);
  const [language,setLanguage]=useState<ListenerLanguage>(isListenerLanguage(profile.preferredLanguage)?profile.preferredLanguage:"fr");
  const [busy,setBusy]=useState<Operation|null>(null);
  const [notice,setNotice]=useState(""),[error,setError]=useState("");
  const [feedbackTarget,setFeedbackTarget]=useState<Operation|null>(null);
  const [step,setStep]=useState<Step>("closed");
  const [challenge,setChallenge]=useState<DeletionChallenge|null>(null),[code,setCode]=useState("");
  const [expiresAt,setExpiresAt]=useState(0),[resendAt,setResendAt]=useState(0),[now,setNow]=useState(()=>Date.now());
  const [locked,setLocked]=useState(false);
  useEffect(()=>{if(isListenerLanguage(profile.preferredLanguage))setLanguage(profile.preferredLanguage);},[profile.preferredLanguage]);
  useEffect(()=>{
    if(step==="closed")return;
    setNow(Date.now());
    const interval=window.setInterval(()=>setNow(Date.now()),1000);
    return()=>window.clearInterval(interval);
  },[step]);
  useEffect(()=>{if(step==="code")otpRef.current?.focus();},[step,challenge?.challengeId]);
  const remaining=Math.max(0,Math.ceil((expiresAt-now)/1000)),resendSeconds=Math.max(0,Math.ceil((resendAt-now)/1000));
  const blocked=disabled||busy!==null;
  function clearMessages(){setNotice("");setError("");}
  async function perform(kind:Operation,operation:()=>Promise<void>){
    if(disabled||pending.current)return;
    pending.current=true;setBusy(kind);setFeedbackTarget(kind);onBusyChange(true);clearMessages();
    try{await operation();}
    catch(e){
      setError(settingsErrorMessage(e,kind));
      if(e instanceof ListenerSettingsApiError){
        if(e.status===401)await account.refresh();
        if(kind==="confirm"&&e.status===429)setLocked(true);
        if(kind==="request"&&e.status===429){
          const time=Date.now();setNow(time);setResendAt(Math.max(resendAt,time+60000));
        }
      }
    }finally{pending.current=false;setBusy(null);onBusyChange(false);}
  }
  async function saveLanguage(){
    if(language===profile.preferredLanguage)return;
    await perform("language",async()=>{
      const result=await updateListenerLanguage(language);
      setLanguage(result.preferredLanguage);
      await account.refresh();
      setNotice("Langue préférée enregistrée.");
    });
  }
  async function revokeOthers(){
    await perform("sessions",async()=>{
      const result=await revokeOtherListenerSessions();
      setNotice(result.revoked===0?"Aucune autre session active.":result.revoked===1?"L’autre session a été déconnectée.":result.revoked+" autres sessions ont été déconnectées.");
    });
  }
  async function logout(){
    await perform("logout",async()=>{await account.logout();router.replace("/register/phone");});
  }
  function cancelDeletion(){
    if(blocked)return;
    setStep("closed");setChallenge(null);setCode("");setLocked(false);setExpiresAt(0);clearMessages();
  }
  async function issue(){
    if(step==="closed"||resendSeconds>0)return;
    await perform("request",async()=>{
      const next=await requestListenerDeletion();
      const time=Date.now();setNow(time);setChallenge(next);setCode("");setLocked(false);
      setExpiresAt(time+next.expiresInSeconds*1000);setResendAt(time+next.resendAfterSeconds*1000);setStep("code");
      setNotice("Code de suppression envoyé. Consultez le terminal du simulateur local.");
    });
  }
  async function confirm(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!challenge||!/^\d{6}$/.test(code)||remaining<=0||locked)return;
    await perform("confirm",async()=>{
      const result=await confirmListenerDeletion(challenge.challengeId,code);
      setChallenge(null);setCode("");onDeleted(result);
    });
  }
  const timeLabel=Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0");
  const feedback=(kinds:Operation[])=>feedbackTarget&&kinds.includes(feedbackTarget)&&(notice||error)?
    <p role={error?"alert":"status"} className={"mt-3 rounded-xl border px-4 py-3 text-sm "+(error?"border-red-500/25 bg-red-500/10 text-red-200":"border-emerald-500/20 bg-emerald-500/10 text-emerald-300")}>{error||notice}</p>:null;

  return <section id="parametres" className="space-y-5 scroll-mt-28" aria-labelledby="listener-settings-title">
    <div className={card}>
      <h2 id="listener-settings-title" className="text-xl font-bold">Paramètres du compte</h2>
      <div className="mt-5 divide-y divide-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span className="flex items-center gap-2 text-sm text-zinc-400"><Smartphone size={17}/> Téléphone</span>
          <span className="flex items-center gap-2 text-sm"><CheckCircle2 size={16} className="text-emerald-400"/>{profile.phoneE164}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="text-zinc-400">Connexion</span><span>Code OTP · Sans mot de passe</span></div>
        <div className="flex flex-wrap justify-between gap-2 py-3 text-sm">
          <span className="text-zinc-400">Confidentialité du profil</span>
          <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-[#ff783e]"/>{profile.isPublic?"Public":"Privé"}</span>
        </div>
        <div className="py-4">
          <label htmlFor="listener-language" className="mb-2 flex items-center gap-2 text-sm font-semibold"><Globe size={17} className="text-zinc-400"/> Langue préférée</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select id="listener-language" value={language} disabled={blocked} onChange={event=>{
              if(isListenerLanguage(event.target.value))setLanguage(event.target.value);
            }} className={field}>
              {LISTENER_LANGUAGES.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <button type="button" className={primary+" shrink-0"} disabled={blocked||language===profile.preferredLanguage} onClick={()=>void saveLanguage()}>
              {busy==="language"?"Enregistrement…":"Enregistrer la langue"}
            </button>
          </div>
          <p className="mt-2 text-xs text-zinc-500">La préférence n’entraîne pas encore de traduction de l’interface.</p>
          {feedback(["language"])}
        </div>
        <div className="space-y-3 pt-4">
          <button type="button" disabled={blocked} onClick={openPrivacyPreferences} className={secondary}>
            Préférences de confidentialité
          </button>
          <p className="text-xs text-zinc-400">Ces préférences sont enregistrées sur cet appareil.</p>
          <Link href="/legal" className="inline-block text-sm font-medium text-[#ff9d72] hover:underline">Conditions et confidentialité</Link>
        </div>
      </div>
    </div>
    <div className={card}>
      <h3 className="text-lg font-bold">Sécurité et sessions</h3>
      <div className="mt-4 flex flex-col gap-4">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div><p className="text-sm font-semibold">Autres appareils</p><p className="mt-1 text-xs text-zinc-400">Gardez uniquement votre session actuelle.</p></div>
          <button type="button" disabled={blocked} onClick={()=>void revokeOthers()} className={secondary+" shrink-0"}>
            <ShieldCheck size={16}/>{busy==="sessions"?"Déconnexion…":"Déconnecter les autres appareils"}
          </button>
        </div>
        <button type="button" disabled={blocked} onClick={()=>void logout()} className={secondary+" self-start"}>
          <LogOut size={16}/>{busy==="logout"?"Déconnexion…":"Se déconnecter"}
        </button>
        {feedback(["sessions","logout"])}
      </div>
    </div>
    <div className="rounded-2xl border border-red-500/20 bg-[#151517] p-5 sm:p-6">
      <h3 className="flex items-center gap-2 text-lg font-bold text-red-200"><Trash2 size={19} className="text-red-400"/> Supprimer le compte</h3>
      {step==="closed"?<>
        <p className="mt-2 text-sm text-zinc-400">Supprimez définitivement votre compte et les données qui lui sont associées.</p>
        <button type="button" disabled={blocked} onClick={()=>{clearMessages();setStep("warning");}} className={danger+" mt-4"}>Supprimer mon compte</button>
      </>:<>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">Cette action est irréversible. Votre profil, vos sessions et vos données associées en base seront supprimés. Les données enregistrées uniquement sur cet appareil sont distinctes.</p>
        {step==="warning"?<div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={blocked||resendSeconds>0} onClick={()=>void issue()} className={danger}>
            {busy==="request"?"Envoi…":resendSeconds>0?"Réessayer dans "+resendSeconds+" s":"Envoyer le code de suppression"}
          </button>
          <button type="button" disabled={blocked} onClick={cancelDeletion} className={secondary}>Annuler</button>
        </div>:<form onSubmit={confirm} className="mt-4 space-y-3">
          <p className="text-sm text-zinc-400">Saisissez le code réservé à la suppression. Aucun SMS réel n’est envoyé en mode local.</p>
          <label htmlFor="listener-deletion-code" className="block text-sm font-semibold">Code de suppression à six chiffres</label>
          <input ref={otpRef} id="listener-deletion-code" value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,"").slice(0,6))}
            inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required
            disabled={blocked||remaining===0||locked} className={field+" max-w-xs text-center text-lg tracking-widest"} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <span>{locked?"Code bloqué":remaining>0?"Expire dans "+timeLabel:"Code expiré"}</span>
            <button type="button" disabled={blocked||resendSeconds>0} onClick={()=>void issue()} className="font-semibold text-[#ff9d72] hover:underline disabled:text-zinc-500">
              {resendSeconds>0?"Renvoyer dans "+resendSeconds+" s":"Renvoyer un code"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={finalDanger} disabled={blocked||code.length!==6||remaining<=0||locked}>
              {busy==="confirm"?"Suppression…":"Supprimer définitivement"}
            </button>
            <button type="button" disabled={blocked} onClick={cancelDeletion} className={secondary}>Annuler</button>
          </div>
        </form>}
      </>}
      {feedback(["request","confirm"])}
    </div>
  </section>;
}
