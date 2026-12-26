"use client";

import { useEffect,useRef,useState,type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight,ArrowLeft,Headphones,BriefcaseBusiness } from "lucide-react";
import type { LocalPhoneRegistrationConfig } from "../data/local-phone-registration";
import { ListenerExpressApiError,requestExpressOtp,completeExpressOtp } from "../services/listener-express-api";

import {safeSignupRole,signupDestination,SIGNUP_ROLES,SIGNUP_LABELS,type SignupRole} from "../data/workspace-signup";
import {safePurchaseReturn} from "../data/purchase-return";

type PublicConfig=Pick<LocalPhoneRegistrationConfig,"testPhone"|"terms"|"privacy">;
const field="w-full rounded-xl border border-white/10 bg-[#151517] px-4 py-3.5 text-base text-white outline-none focus:border-[#ff783e]";
const button="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff783e] px-4 py-3.5 font-bold text-black transition hover:bg-[#ff925f] disabled:cursor-not-allowed disabled:opacity-50";

function remaining(deadline:number,now:number){return Math.max(0,Math.ceil((deadline-now)/1000));}
function formatTime(seconds:number){return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");}
function messageFor(error:unknown,kind:"request"|"complete"){
  const status=error instanceof ListenerExpressApiError?error.status:0;
  if(status===429)return kind==="request"?"Patientez avant de demander un nouveau code.":"Trop de tentatives. Demandez un nouveau code.";
  if(status===400)return kind==="request"?"Vérifiez votre numéro de téléphone.":"Code incorrect ou expiré. Si nécessaire, demandez un nouveau code.";
  if(status===409)return "Impossible de terminer la connexion. Demandez un nouveau code.";
  if(status===0||status===503)return "Le simulateur local est indisponible. Vérifiez le terminal du backend.";
  return "Une erreur est survenue. Réessayez.";
}

export default function ListenerExpressForm({config,returnTo,role}:{config:PublicConfig;returnTo?:string;role?:SignupRole}){
  const router=useRouter();
  const purchase=safePurchaseReturn(returnTo);
  const [selectedRole,setSelectedRole]=useState<SignupRole>(safeSignupRole(role)??"fan");
  const chosen=purchase?"fan":selectedRole;
  const workspace=chosen!=="fan";
  const [step,setStep]=useState<"phone"|"code">("phone");
  const [phone,setPhone]=useState(config.testPhone);
  const [accepted,setAccepted]=useState(false);
  const [challengeId,setChallengeId]=useState("");
  const [code,setCode]=useState("");
  const [expiresAt,setExpiresAt]=useState(0);
  const [resendAt,setResendAt]=useState(0);
  const [now,setNow]=useState(()=>Date.now());
  const [locked,setLocked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const pending=useRef(false);
  useEffect(()=>{
    if(step!=="code")return;
    const timer=window.setInterval(()=>setNow(Date.now()),1000);
    return ()=>window.clearInterval(timer);
  },[step]);
  const expires=remaining(expiresAt,now),resend=remaining(resendAt,now);
  async function perform(kind:"request"|"complete",action:()=>Promise<void>){
    if(pending.current)return;
    pending.current=true;setBusy(true);setMessage("");
    try{await action();}
    catch(error){
      if(kind==="complete"&&error instanceof ListenerExpressApiError&&error.status===429)setLocked(true);
      setMessage(messageFor(error,kind));
    }finally{pending.current=false;setBusy(false);}
  }
  async function issue(){
    if(!accepted){setMessage("Acceptez les deux documents de test pour continuer.");return;}
    if(phone.trim()!==config.testPhone){setMessage("Utilisez le numéro de test indiqué.");return;}
    if(step==="code"&&resend>0)return;
    await perform("request",async()=>{
      const result=await requestExpressOtp(phone.trim());
      const time=Date.now();
      setNow(time);setChallengeId(result.challengeId);setCode("");
      setExpiresAt(time+result.expiresInSeconds*1000);setResendAt(time+result.resendAfterSeconds*1000);
      setLocked(false);setStep("code");
    });
  }
  async function complete(){
    if(!accepted||!challengeId||!/^[0-9]{6}$/.test(code)||expires===0||locked)return;
    await perform("complete",async()=>{
      await completeExpressOtp(challengeId,code,{
        termsDocumentId:config.terms.id,privacyDocumentId:config.privacy.id,
        acceptedTerms:true,acceptedPrivacy:true
      });
      setCode("");setChallengeId("");
      router.replace(purchase??signupDestination(chosen));
    });
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    if(step==="phone")void issue();else void complete();
  }
  function changePhone(){
    setStep("phone");setChallengeId("");setCode("");setMessage("");setLocked(false);
  }

  return(
    <div className="mx-auto w-full max-w-md">
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-zinc-300">
        {workspace?<BriefcaseBusiness size={20} className="text-[#ff783e]"/>:<Headphones size={20} className="text-[#ff783e]"/>} Espace {SIGNUP_LABELS[chosen].toLowerCase()}
      </div>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
        {step==="phone"?(workspace?"Accède à ton espace.":"Écoutez sans attendre."):"Vérifiez votre téléphone"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-zinc-400">
        {step==="phone"?"Inscrivez-vous ou connectez-vous avec votre numéro.":"Saisissez le code à six chiffres pour accéder à votre espace."}
      </p>
      {purchase&&<p className="mt-3 text-sm font-semibold text-orange-300">Après connexion, tu reviendras sur la sortie pour confirmer ton achat simulé.</p>}
      {workspace&&<p className="mt-3 text-sm font-medium text-zinc-400">Après vérification du téléphone, complète ton profil {SIGNUP_LABELS[chosen].toLowerCase()} et envoie ta demande au staff. Aucun accès n’est accordé automatiquement.</p>}
      <div className="mb-6 mt-5">
        <div className="mb-2 text-xs text-zinc-400">Étape {step==="phone"?1:2} sur 2</div>
        <div className="flex gap-2" aria-hidden="true">
          <div className="h-1.5 flex-1 rounded-full bg-[#ff783e]"/>
          <div className={"h-1.5 flex-1 rounded-full "+(step==="code"?"bg-[#ff783e]":"bg-zinc-800")}/>
        </div>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          {step==="phone"?(
            <>
              {!purchase&&!safeSignupRole(role)&&<label className="block space-y-2"><span className="text-sm font-medium">Profil souhaité</span><select className={field} value={selectedRole} onChange={e=>setSelectedRole(safeSignupRole(e.target.value)??"fan")}>{SIGNUP_ROLES.map(item=><option key={item} value={item}>{SIGNUP_LABELS[item]}</option>)}</select></label>}
              <label className="block space-y-2">
                <span className="text-sm font-medium">Numéro de téléphone</span>
                <input type="tel" autoComplete="tel" required maxLength={16} value={phone}
                  onChange={e=>{setPhone(e.target.value);setMessage("");}} className={field}/>
              </label>
              <p className="text-xs text-zinc-400">Test local : {config.testPhone}. Aucun SMS réel.</p>
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#151517] p-3">
                <label className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-300">
                  <input type="checkbox" checked={accepted} required onChange={e=>{setAccepted(e.target.checked);setMessage("");}}
                    className="mt-1 accent-[#ff783e]"/>
                  J’accepte les conditions et la politique de confidentialité de test.
                </label>
                <div className="flex flex-col gap-2 pl-5 text-xs text-zinc-400">
                  <details><summary className="cursor-pointer text-[#ff9b6e]">{config.terms.title}</summary><p className="mt-2">{config.terms.content}</p></details>
                  <details><summary className="cursor-pointer text-[#ff9b6e]">{config.privacy.title}</summary><p className="mt-2">{config.privacy.content}</p></details>
                </div>
              </div>
            </>
          ):(
            <>
              <p className="text-sm text-zinc-300">Code pour <strong>{phone}</strong>.</p>
              <p className="text-xs text-[#ffb18d]">Test local : récupérez le code dans le terminal NestJS.</p>
              <label className="block space-y-2">
                <span className="text-sm font-medium">Code OTP à six chiffres</span>
                <input type="text" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6}
                  value={code} onChange={e=>{setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6));setMessage("");}}
                  className={field+" text-center font-mono text-2xl tracking-[0.35em]"}/>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-zinc-400">{expires>0?"Expire dans "+formatTime(expires):"Code expiré"}</span>
                <button type="button" disabled={resend>0||busy} onClick={()=>void issue()}
                  className="font-semibold text-[#ff783e] disabled:text-zinc-500">
                  {resend>0?"Renvoyer dans "+formatTime(resend):"Renvoyer le code"}
                </button>
              </div>
            </>
          )}
          {message&&<p role="alert" className="rounded-xl border border-[#ff783e]/25 bg-[#ff783e]/10 p-3 text-sm text-[#ffb18d]">{message}</p>}
          <button type="submit" className={button}
            disabled={busy||(step==="phone"?!accepted:locked||expires===0||code.length!==6)}>
            {busy?"Veuillez patienter…":step==="phone"?"Recevoir mon code":workspace?"Accéder à mon espace":"Commencer à écouter"}<ArrowRight size={17}/>
          </button>
        </fieldset>
        {step==="phone"?(
          <Link href="/register" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16}/> Autres profils</Link>
        ):(
          <button type="button" disabled={busy} onClick={changePhone} className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16}/> Changer de numéro</button>
        )}
      </form>
    </div>
  );
}
