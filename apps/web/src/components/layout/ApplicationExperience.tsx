"use client";

import type {ReactNode} from "react";
import {usePathname} from "next/navigation";
import {AudioProvider} from "@/context/AudioContext";
import {GlobalAudioPlayerBar} from "@/components/GlobalAudioPlayerBar";
import {ProfessionalWorkspaceShell} from "@/components/layout/ProfessionalWorkspaceShell";
import {PlatformShell} from "@/components/layout/PlatformShell";
import {ToastProvider} from "@/components/social/ToastProvider";
import {ListenerAccountProvider} from "@/features/auth/components/ListenerAccountProvider";
import {PrivacyConsent} from "@/features/privacy/components/PrivacyConsent";

export function isStaffPath(pathname:string|null):boolean{
 return pathname==="/admin"||(typeof pathname==="string"&&pathname.startsWith("/admin/"));
}
export function isWorkspacePath(pathname:string|null):boolean{
 return typeof pathname==="string"&&["/dashboard","/artist-studio/access","/artist-studio/workspace","/business/professional","/business/organization"].some(route=>pathname===route||pathname.startsWith(route+"/"));
}
export function ApplicationExperience({children,listenerEnabled}:{children:ReactNode;listenerEnabled:boolean}){
 const pathname=usePathname();
 if(isStaffPath(pathname))return <>{children}</>;
 if(isWorkspacePath(pathname))return <ToastProvider>
  <ListenerAccountProvider enabled={listenerEnabled}>
   <ProfessionalWorkspaceShell>{children}</ProfessionalWorkspaceShell>
  </ListenerAccountProvider>
  <PrivacyConsent/>
 </ToastProvider>;
 return <ToastProvider>
  <AudioProvider>
   <ListenerAccountProvider enabled={listenerEnabled}>
    <PlatformShell>{children}</PlatformShell>
   </ListenerAccountProvider>
   <GlobalAudioPlayerBar/>
   <PrivacyConsent/>
  </AudioProvider>
 </ToastProvider>;
}
