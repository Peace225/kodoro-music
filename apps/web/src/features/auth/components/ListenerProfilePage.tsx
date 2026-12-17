"use client";

import { useEffect,useRef,useState,type FormEvent } from "react";
import Link from "next/link";
import { Camera,CheckCircle2,Headphones,Trash2 } from "lucide-react";
import { COUNTRIES } from "../data/accountTypes";
import { useListenerAccount } from "./ListenerAccountProvider";
import ListenerAvatar from "./ListenerAvatar";
import ListenerSettingsPanel from "./ListenerSettingsPanel";
import type { DeletionResult } from "../services/listener-settings-contract";
import { updateListenerProfile,uploadListenerAvatar,removeListenerAvatar,profileErrorMessage } from "../services/listener-profile-api";
import { MAX_AVATAR_BYTES,allowedAvatarMime } from "../services/listener-profile-contract";

const field="mt-2 w-full rounded-xl border border-white/10 bg-[#09090b] px-4 py-3 text-white outline-none focus:border-[#ff783e]";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#ff783e] px-5 py-3 font-bold text-black hover:bg-[#ff925f] disabled:cursor-not-allowed disabled:opacity-50";
const secondary="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-zinc-200 hover:border-[#ff783e]/50 disabled:opacity-50";
const card="rounded-2xl border border-white/10 bg-[#151517] p-5 sm:p-6";

export default function ListenerProfilePage(){
  const account=useListenerAccount(),profile=account?.profile;
  const fileInput=useRef<HTMLInputElement>(null);
  const pending=useRef(false);
  const [username,setUsername]=useState(""),[name,setName]=useState(""),[country,setCountry]=useState("");
  const [busy,setBusy]=useState<"save"|"upload"|"remove"|null>(null);
  const [settingsBusy,setSettingsBusy]=useState(false);
  const [deletionResult,setDeletionResult]=useState<DeletionResult|null>(null);
  const [error,setError]=useState(""),[message,setMessage]=useState("");
  const userId=profile?.userId,storedUsername=profile?.username,storedName=profile?.displayName,
    storedCountry=profile?.countryCode;
  useEffect(()=>{
    if(!userId||!storedUsername)return;
    setUsername(storedUsername);setName(storedName??"");setCountry(storedCountry??"");
  },[userId,storedUsername,storedName,storedCountry]);

  if(deletionResult)return <main className="mx-auto max-w-lg px-6 py-16 text-center">
    <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-emerald-500/10 text-emerald-400"><CheckCircle2 size={32}/></div>
    <h1 className="text-3xl font-black">Compte supprimé</h1>
    <p className="mt-3 text-zinc-300">Votre compte a été supprimé et vos sessions sont terminées.</p>
    {deletionResult.avatarCleanupPending&&<p role="alert" className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Nettoyage des photos en attente. Le compte est supprimé, mais le stockage local doit encore être vérifié.</p>}
    <Link href="/streaming" className={primary+" mt-6"}>Retour à la musique</Link>
  </main>;
  if(!account||account.status==="loading")return <div className="p-8 text-zinc-400">Chargement de votre profil…</div>;
  if(account.status==="unavailable")return <div className="p-8"><h1 className="text-2xl font-bold">Profil indisponible</h1><button className={primary+" mt-4"} onClick={()=>void account.refresh()}>Réessayer</button></div>;
  if(account.status!=="authenticated"||!profile)return <div className="mx-auto max-w-lg p-8 text-center">
    <h1 className="text-2xl font-bold">Connectez-vous à votre compte</h1>
    <Link href="/register/phone" className={primary+" mt-5"}>Connexion par téléphone</Link>
  </div>;
  const currentAccount=account,currentProfile=profile;
  const dirty=username.trim().toLowerCase()!==profile.username||name.trim()!==(profile.displayName??"")||
    country!==(profile.countryCode??"");
  async function perform(kind:"save"|"upload"|"remove",action:()=>Promise<void>){
    if(pending.current||settingsBusy)return;
    pending.current=true;setBusy(kind);setError("");setMessage("");
    try{await action();}
    catch(error){setError(profileErrorMessage(error));}
    finally{pending.current=false;setBusy(null);}
  }
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!dirty)return;
    await perform("save",async()=>{
      const next=await updateListenerProfile({username:username.trim().toLowerCase(),displayName:name.trim()||null,
        countryCode:country||null,biography:currentProfile.biography});
      currentAccount.commitProfile(next);
      setMessage("Profil enregistré.");
    });
  }
  async function upload(file:File|undefined){
    if(!file)return;
    if(!allowedAvatarMime(file.type)||file.size===0||file.size>MAX_AVATAR_BYTES){
      setError("Choisissez une image JPEG, PNG ou WebP de 3 Mo maximum.");
      if(fileInput.current)fileInput.current.value="";
      return;
    }
    await perform("upload",async()=>{
      const next=await uploadListenerAvatar(file);
      currentAccount.commitProfile(next,true);setMessage("Photo de profil mise à jour.");
    });
    if(fileInput.current)fileInput.current.value="";
  }
  async function remove(){
    await perform("remove",async()=>{
      const next=await removeListenerAvatar();
      currentAccount.commitProfile(next,true);setMessage("Photo supprimée.");
    });
  }
  const countryExists=COUNTRIES.some(([key])=>key===country);
  return <main className="mx-auto w-full max-w-5xl px-4 pb-12 pt-8 sm:px-6">
    <Link href="/streaming" className="mb-5 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><Headphones size={16}/> Retour à la musique</Link>
    <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Mon profil</h1>
    <p className="mt-2 text-sm text-zinc-400">Personnalisez votre espace auditeur.</p>
    {(message||error)&&<div role={error?"alert":"status"} className={"mt-5 rounded-xl border p-3 text-sm "+(error?"border-[#ff783e]/30 bg-[#ff783e]/10 text-[#ffb18d]":"border-emerald-500/20 bg-emerald-500/10 text-emerald-300")}>{error||message}</div>}
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(230px,300px)_minmax(0,1fr)]">
      <aside className="space-y-4">
        <section id="photo" className={card+" scroll-mt-28 text-center"}>
          <div className="relative mx-auto mb-4 w-fit">
            <ListenerAvatar profile={currentProfile} revision={account.avatarRevision} className="h-28 w-28 text-3xl"/>
            <button type="button" aria-label="Choisir une photo" disabled={busy!==null||settingsBusy} onClick={()=>fileInput.current?.click()}
              className="absolute bottom-0 right-0 grid h-10 w-10 place-items-center rounded-full border-2 border-[#151517] bg-[#ff783e] text-black disabled:opacity-50"><Camera size={19}/></button>
          </div>
          <h2 className="break-words text-xl font-bold">{currentProfile.displayName||"Auditeur"}</h2>
          <p className="mt-1 truncate text-sm text-zinc-400">@{currentProfile.username}</p>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Fichier de photo de profil"
            className="sr-only" disabled={busy!==null||settingsBusy} onChange={event=>void upload(event.target.files?.[0])}/>
          <button type="button" className={primary+" mt-5 w-full"} disabled={busy!==null||settingsBusy} onClick={()=>fileInput.current?.click()}>
            <Camera size={16}/>{busy==="upload"?"Envoi…":currentProfile.hasAvatar?"Changer ma photo":"Ajouter une photo"}
          </button>
          {currentProfile.hasAvatar&&<button type="button" disabled={busy!==null||settingsBusy} onClick={()=>void remove()} className={secondary+" mt-2 w-full"}>
            <Trash2 size={15}/>{busy==="remove"?"Suppression…":"Supprimer la photo"}</button>}
          <p className="mt-3 text-xs text-zinc-500">JPG, PNG ou WebP · 3 Mo maximum</p>
        </section>
        <div className={card+" space-y-3"}>
          <Link href="/library" className="block text-sm font-semibold hover:text-[#ff783e]">Ma bibliothèque</Link>
          <Link href="/library/favorites" className="block text-sm font-semibold hover:text-[#ff783e]">Mes favoris</Link>
          <Link href="/library/playlists" className="block text-sm font-semibold hover:text-[#ff783e]">Mes playlists</Link>
        </div>
      </aside>
      <div className="space-y-5">
        <section className={card}>
          <h2 className="text-xl font-bold">Informations personnelles</h2>
          <form onSubmit={save} className="mt-5 space-y-5">
            <fieldset disabled={busy!==null||settingsBusy} className="space-y-5">
              <label className="block text-sm font-medium">Nom d’affichage
                <input value={name} onChange={e=>setName(e.target.value)} maxLength={120} className={field} placeholder="Votre nom ou surnom" autoComplete="name"/>
              </label>
              <label className="block text-sm font-medium">Nom d’utilisateur
                <input value={username} onChange={e=>setUsername(e.target.value.toLowerCase())} minLength={3} maxLength={50}
                  pattern="[a-z0-9_.\-]{3,50}" required className={field} autoComplete="username"/>
                <span className="mt-1.5 block text-xs font-normal text-zinc-500">Lettres minuscules, chiffres, points et tirets.</span>
              </label>
              <label className="block text-sm font-medium">Pays de résidence
                <select value={country} onChange={e=>setCountry(e.target.value)} className={field}>
                  <option value="">Non renseigné</option>
                  {country&&!countryExists&&<option value={country}>{country}</option>}
                  {COUNTRIES.map(([code,label])=><option key={code} value={code}>{label}</option>)}
                </select>
              </label>
              <button type="submit" disabled={busy!==null||settingsBusy||!dirty} className={primary}>{busy==="save"?"Enregistrement…":"Enregistrer les modifications"}</button>
            </fieldset>
          </form>
        </section>
        <ListenerSettingsPanel key={currentProfile.userId} account={currentAccount} profile={currentProfile}
          disabled={busy!==null} onBusyChange={setSettingsBusy} onDeleted={result=>{
            setDeletionResult(result);currentAccount.clearDeletedAccount(currentProfile.userId);
          }}/>
      </div>
    </div>
  </main>;
}
