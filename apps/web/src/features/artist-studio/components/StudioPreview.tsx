import Link from "next/link";
import { ArrowUpRight, AudioLines, Disc3, LayoutDashboard, ShieldCheck, Wallet } from "lucide-react";

const modules = [
  { title: "Pistes privées", detail: "Dépôt et contrôle audio", icon: AudioLines },
  { title: "Sorties", detail: "Single, EP, album", icon: Disc3 },
  { title: "Droits", detail: "Déclarations et revue", icon: ShieldCheck },
  { title: "Revenus", detail: "Relevé privé XAF", icon: Wallet },
];

export function StudioPreview() {
  return <section className="grid items-center gap-10 rounded-[32px] border border-white/5 bg-zinc-900 p-7 xl:grid-cols-2 xl:p-10">
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">Artist Studio Pro</p>
      <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Pilotez votre carrière comme une entreprise.</h2>
      <p className="mt-5 text-sm leading-relaxed text-zinc-400">
        Préparez vos sorties, gérez vos droits et retrouvez vos relevés privés depuis un espace sécurisé.
      </p>
      <Link href="/dashboard" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-5 py-3.5 text-sm font-bold text-black">
        Ouvrir mon dashboard artiste <ArrowUpRight className="h-4 w-4" />
      </Link>
    </div>
    <div className="min-w-0 rounded-3xl border border-white/10 bg-zinc-800 p-4 sm:p-6">
      <div className="flex items-center gap-3 border-b border-white/10 pb-5">
        <LayoutDashboard className="h-6 w-6 text-orange-400" aria-hidden="true"/>
        <div><p className="text-sm font-bold">Ton espace professionnel</p><p className="text-xs text-zinc-400">Accès après validation de la demande artiste</p></div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {modules.map(({title,detail,icon:Icon})=><div key={title} className="rounded-xl border border-white/10 bg-zinc-900 p-4">
          <Icon size={22} className="text-orange-400" aria-hidden="true"/>
          <h3 className="mt-3 text-sm font-bold">{title}</h3><p className="mt-1 text-xs text-zinc-400">{detail}</p>
        </div>)}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-zinc-400">Aucune statistique ou recette fictive. Les informations du compte sont disponibles uniquement dans le studio privé.</p>
    </div>
  </section>;
}
