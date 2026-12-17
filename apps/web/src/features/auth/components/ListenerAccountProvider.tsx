"use client";

import { createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { readListenerProfile,ListenerProfileApiError } from "../services/listener-profile-api";
import { logoutExpressSession } from "../services/listener-express-api";
import type { ListenerProfile } from "../services/listener-profile-contract";

type AccountStatus="disabled"|"loading"|"guest"|"authenticated"|"unavailable";
export interface ListenerAccount {
  status:AccountStatus;
  profile:ListenerProfile|null;
  avatarRevision:number;
  refresh:()=>Promise<void>;
  commitProfile:(profile:ListenerProfile,avatarChanged?:boolean)=>void;
  logout:()=>Promise<void>;
  clearDeletedAccount:(userId:string)=>void;
}
const AccountContext=createContext<ListenerAccount|null>(null);
export function useListenerAccount(){return useContext(AccountContext);}

export function ListenerAccountProvider({enabled,children}:{enabled:boolean;children:ReactNode}){
  const pathname=usePathname();
  const [status,setStatus]=useState<AccountStatus>(enabled?"loading":"disabled");
  const [profile,setProfile]=useState<ListenerProfile|null>(null);
  const [avatarRevision,setAvatarRevision]=useState(0);
  const generation=useRef(0);
  const currentUser=useRef<string|null>(null);
  const refresh=useCallback(async()=>{
    const version=++generation.current;
    if(!enabled){currentUser.current=null;setProfile(null);setStatus("disabled");return;}
    try{
      const next=await readListenerProfile();
      if(version!==generation.current)return;
      currentUser.current=next.userId;setProfile(next);setStatus("authenticated");setAvatarRevision(v=>v+1);
    }catch(error){
      if(version!==generation.current)return;
      currentUser.current=null;setProfile(null);
      setStatus(error instanceof ListenerProfileApiError&&error.status===401?"guest":"unavailable");
    }
  },[enabled]);
  useEffect(()=>{void refresh();return()=>{generation.current++;};},[refresh,pathname]);
  const commitProfile=useCallback((next:ListenerProfile,avatarChanged=false)=>{
    if(currentUser.current!==next.userId)return;
    generation.current++;setProfile(next);setStatus("authenticated");
    if(avatarChanged)setAvatarRevision(v=>v+1);
  },[]);
  const logout=useCallback(async()=>{
    await logoutExpressSession();
    generation.current++;currentUser.current=null;setProfile(null);setStatus("guest");
  },[]);
  const clearDeletedAccount=useCallback((userId:string)=>{
    if(currentUser.current!==userId)return;
    generation.current++;currentUser.current=null;setProfile(null);setStatus("guest");setAvatarRevision(v=>v+1);
  },[]);
  return <AccountContext.Provider value={{status,profile,avatarRevision,refresh,commitProfile,logout,clearDeletedAccount}}>{children}</AccountContext.Provider>;
}
