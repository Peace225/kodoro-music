"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import type { ListenerProfile } from "../services/listener-profile-contract";

export default function ListenerAvatar({profile,revision,className=""}:{profile:ListenerProfile;revision:number;className?:string}){
  const src="/api/local-listener/profile/avatar?v="+revision;
  const [failedSrc,setFailedSrc]=useState("");
  const initials=profile.displayName?.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join("")??"";
  return <span className={"relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#ff783e]/15 font-bold text-[#ff9d72] "+className}>
    {profile.hasAvatar&&failedSrc!==src?(
      // Private same-origin image: do not route it through the Next image
      // optimizer, which cannot forward the listener's HttpOnly cookie.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="Photo de profil" className="h-full w-full object-cover" onError={()=>setFailedSrc(src)}/>
    ):initials?<span aria-hidden="true">{initials}</span>:<UserRound className="h-1/2 w-1/2" aria-hidden="true"/>}
  </span>;
}
