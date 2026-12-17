"use client";

import { useEffect,useRef,useState,type ReactNode } from "react";
import Link from "next/link";
import { usePathname,useRouter } from "next/navigation";
import { ChevronDown,UserRound,Settings,Library,Heart,LogOut,Camera } from "lucide-react";
import ListenerAvatar from "./ListenerAvatar";
import { useListenerAccount } from "./ListenerAccountProvider";

export default function ListenerAccountMenu({children}:{children:ReactNode}){
  const account=useListenerAccount();
  const router=useRouter(),pathname=usePathname();
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const container=useRef<HTMLDivElement>(null);
  useEffect(()=>{setOpen(false);setError("");},[pathname]);
  useEffect(()=>{
    if(!open)return;
    function outside(event:PointerEvent){if(container.current&&!container.current.contains(event.target as Node))setOpen(false);}
    function escape(event:KeyboardEvent){if(event.key==="Escape")setOpen(false);}
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
  },[open]);
  if(!account||account.status==="disabled"||account.status==="guest")return <>{children}</>;
  if(account.status==="loading")return <span aria-label="Chargement du compte" className="h-11 w-11 animate-pulse rounded-full bg-zinc-800"/>;
  const profile=account.profile;
  if(account.status==="unavailable"||!profile)return <button type="button" onClick={()=>void account.refresh()} className="text-xs text-zinc-400 hover:text-white">Session indisponible · Réessayer</button>;
  const currentAccount=account;
  const label=profile.displayName||"Mon compte";
  async function logout(){
    if(busy)return;
    setBusy(true);setError("");
    try{await currentAccount.logout();setOpen(false);router.replace("/register/phone");}
    catch{setError("Déconnexion indisponible. Réessayez.");}
    finally{setBusy(false);}
  }
  const item="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/5 focus-visible:outline focus-visible:outline-[#ff783e]";
  return <div className="relative shrink-0" ref={container}>
    <button type="button" aria-label="Menu de mon compte" aria-expanded={open} onClick={()=>setOpen(value=>!value)}
      className="flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[#151517] p-1.5 pr-2.5 hover:border-[#ff783e]/50">
      <ListenerAvatar profile={profile} revision={account.avatarRevision} className="h-9 w-9 text-sm"/>
      <span className="hidden max-w-32 truncate text-sm font-semibold sm:block">{label}</span>
      <ChevronDown size={15} className="text-zinc-400"/>
    </button>
    {open&&<div className="absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-white/10 bg-[#151517] p-2 shadow-2xl">
      <div className="flex items-center gap-3 border-b border-white/10 px-3 py-3">
        <ListenerAvatar profile={profile} revision={account.avatarRevision} className="h-11 w-11"/>
        <div className="min-w-0"><p className="truncate font-bold text-white">{label}</p><p className="truncate text-xs text-zinc-400">@{profile.username}</p></div>
      </div>
      <nav aria-label="Menu auditeur" className="mt-2">
        <Link href="/profile" onClick={()=>setOpen(false)} className={item}><UserRound size={17}/> Mon profil</Link>
        <Link href="/profile#photo" onClick={()=>setOpen(false)} className={item}><Camera size={17}/> Modifier ma photo</Link>
        <Link href="/profile#parametres" onClick={()=>setOpen(false)} className={item}><Settings size={17}/> Paramètres</Link>
        <Link href="/library" onClick={()=>setOpen(false)} className={item}><Library size={17}/> Ma bibliothèque</Link>
        <Link href="/library/favorites" onClick={()=>setOpen(false)} className={item}><Heart size={17}/> Mes favoris</Link>
        <button type="button" onClick={()=>void logout()} disabled={busy} className={item+" mt-2 border-t border-white/10 text-[#ff9b76]"}>
          <LogOut size={17}/>{busy?"Déconnexion…":"Déconnexion"}
        </button>
        {error&&<p role="alert" className="p-2 text-xs text-[#ffb18d]">{error}</p>}
      </nav>
    </div>}
  </div>;
}
