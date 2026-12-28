"use client";
import Link from "next/link";
import { Users } from "lucide-react";
import { PremiumPoleExperience, type PremiumConfig } from "@/components/shared/PremiumPoleExperience";

const config = {
  "name": "Music Business",
  "accent": "#a78bfa",
  "tag": "CONNECTER. COLLABORER. CRÉER.",
  "headline": "Les bonnes connexions changent une carrière.",
  "intro": "Un réseau pensé pour rapprocher artistes, producteurs, managers et professionnels de la musique.",
  "image": "https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=1400&auto=format&fit=crop&q=80",
  "cta": "Ouvrir mon espace professionnel",
  "href": "/business/professional",
  "secondary": "Découvrir les prestations",
  "sections": [
    [
      "Community Hub",
      "Retrouvez le prototype de communauté professionnelle.",
      "users",
      "/business/community"
    ],
    [
      "Marketplace",
      "Studios, beatmakers et prestations musicales publiées par leurs prestataires.",
      "store",
      "/business/marketplace"
    ],
    [
      "Collaborations",
      "Envoyez une demande privée aux prestataires.",
      "handshake",
      "/business/marketplace"
    ],
    [
      "Opportunités",
      "Appels à projets, missions et rencontres professionnelles.",
      "briefcase-business",
      ""
    ],
    [
      "Réseau professionnel",
      "Construisez votre réseau artistique.",
      "network",
      ""
    ],
    [
      "Services musicaux",
      "Valorisez vos compétences et vos prestations.",
      "mic",
      ""
    ]
  ],
  "showcase": "Du talent à la collaboration",
  "items": [
    [
      "Créer son profil",
      "Présenter ses compétences et ses projets."
    ],
    [
      "Rencontrer",
      "Identifier des partenaires complémentaires."
    ],
    [
      "Collaborer",
      "Construire des projets musicaux ensemble."
    ]
  ]
} as const satisfies PremiumConfig;

export function BusinessPremiumPage() {

  return <PremiumPoleExperience config={config}>
    <section className="grid gap-4 md:grid-cols-2"><div className="rounded-2xl border border-violet-400/20 bg-violet-950/25 p-6"><Users className="h-8 w-8 text-violet-400"/><h2 className="mt-4 text-2xl font-black">Le Community Hub</h2><p className="mt-3 text-sm text-zinc-300">Stories, publications, messagerie et collaborations : retrouvez notre prototype existant.</p><Link href="/business/community" className="mt-5 inline-flex rounded-full bg-violet-500 px-5 py-3 text-sm font-bold text-white">Entrer dans la communauté</Link></div><div className="rounded-2xl border border-white/10 bg-[#151517] p-6"><h2 className="text-xl font-bold">Univers professionnels</h2><div className="mt-5 flex flex-wrap gap-2">{["Artistes","Producteurs","Managers","Beatmakers","Studios","Ingénieurs son"].map(x=><span key={x} className="rounded-full bg-white/5 px-3 py-2 text-sm">{x}</span>)}</div><p className="mt-5 text-xs text-zinc-400">Découvre les prestations réellement publiées sur la marketplace.</p><div className="mt-4 flex flex-wrap gap-2"><Link href="/business/professional" className="rounded-full border border-current px-4 py-2 text-sm font-bold">Espace professionnel</Link><Link href="/business/marketplace" className="rounded-full bg-violet-500 px-4 py-2 text-sm font-bold text-white">Marketplace des services</Link><Link href="/business/organization" className="rounded-full bg-[#ff783e] px-4 py-2 text-sm font-bold text-black">Espace organisation</Link></div></div></section>
  </PremiumPoleExperience>;
}
