import type { ReactNode } from "react";
import Link from "next/link";
import { getLocalPhoneRegistrationConfig } from "../../features/auth/data/local-phone-registration";

export default function LoginLayout({children}:{children:ReactNode}){
  return <>
    {getLocalPhoneRegistrationConfig()&&(
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#151517] px-5 py-3 text-sm">
        <span className="text-zinc-200">Vous êtes auditeur ?</span>
        <Link href="/register/phone" className="font-bold text-[#ff783e] hover:underline">Connexion par téléphone</Link>
      </div>
    )}
    {children}
  </>;
}
