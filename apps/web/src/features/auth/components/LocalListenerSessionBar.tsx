"use client";

import { useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import { Headphones,LogOut } from "lucide-react";
import { readExpressSession,logoutExpressSession } from "../services/listener-express-api";
import type { ExpressListenerSession } from "../services/listener-express-contract";

export default function LocalListenerSessionBar(){
  const router=useRouter();
  const [session,setSession]=useState<ExpressListenerSession|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    void readExpressSession().then(value=>{if(active)setSession(value);}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  if(!session)return null;
  async function logout(){
    if(busy)return;
    setBusy(true);setError("");
    try{
      await logoutExpressSession();
      setSession(null);
      router.replace("/register/phone");
    }catch{setError("Déconnexion indisponible. Réessayez.");}
    finally{setBusy(false);}
  }
  return(
    <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#151517] px-4 py-3 text-sm sm:mx-6">
      <span className="flex items-center gap-2 text-zinc-200"><Headphones className="text-[#ff783e]" size={18}/> Session auditeur active</span>
      <button type="button" onClick={()=>void logout()} disabled={busy} className="inline-flex items-center gap-2 font-semibold text-zinc-300 hover:text-white disabled:opacity-50">
        <LogOut size={16}/>{busy?"Déconnexion…":"Déconnexion"}
      </button>
      {error&&<p role="alert" className="w-full text-[#ffb18d]">{error}</p>}
    </div>
  );
}
