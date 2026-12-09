"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Landmark } from "lucide-react";
import { PremiumPoleExperience, type PremiumConfig } from "@/components/shared/PremiumPoleExperience";

const config = {
  "name": "Music Heritage",
  "accent": "#e6b85c",
  "tag": "ROOTS. MEMORY. LEGACY.",
  "headline": "Nos rythmes racontent notre histoire.",
  "intro": "Préserver et transmettre les patrimoines musicaux africains avec les communautés et les détenteurs de droits.",
  "image": "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=1400&auto=format&fit=crop&q=80",
  "cta": "Explorer le patrimoine",
  "href": "#services",
  "secondary": "Découvrir la démarche",
  "sections": [
    [
      "Archives sonores",
      "Préservation des enregistrements autorisés.",
      "audio",
      ""
    ],
    [
      "Instruments",
      "Découverte des pratiques instrumentales.",
      "music",
      ""
    ],
    [
      "Langues africaines",
      "Valorisation des expressions musicales et linguistiques.",
      "book",
      ""
    ],
    [
      "Transmission orale",
      "Mémoire et savoirs transmis entre générations.",
      "users",
      ""
    ],
    [
      "Cultures et traditions",
      "Documentation contextualisée avec les communautés.",
      "landmark",
      ""
    ],
    [
      "Contributions",
      "Collecte encadrée par consentement et droits.",
      "shield-check",
      ""
    ]
  ],
  "showcase": "Préserver pour transmettre",
  "items": [
    [
      "Documenter",
      "Identifier les sources et les contextes."
    ],
    [
      "Autoriser",
      "Recueillir les consentements et les droits nécessaires."
    ],
    [
      "Transmettre",
      "Partager les contenus dont la diffusion est autorisée."
    ]
  ]
} as const satisfies PremiumConfig;

export function HeritagePremiumPage() {
  const [collection,setCollection]=useState("Archives sonores"); const reduced=useReducedMotion(); const collections=[{title:"Archives sonores",description:"Inventorier les enregistrements et leurs ayants droit."},{title:"Instruments",description:"Documenter les instruments, leurs usages et leurs contextes culturels."},{title:"Mémoire orale",description:"Recueillir les témoignages avec le consentement des personnes et communautés."}];
  return <PremiumPoleExperience config={config}>
    <section><h2 className="text-2xl font-black">Collections à constituer</h2><div className="mt-5 grid gap-4 sm:grid-cols-3">{collections.map(x=><button key={x.title} type="button" aria-pressed={collection===x.title} onClick={()=>setCollection(x.title)} className={"rounded-2xl border bg-[#20190e] p-5 text-left "+(collection===x.title?"border-amber-400":"border-white/10")}><Landmark className="h-8 w-8 text-amber-300"/><h3 className="mt-5 font-bold">{x.title}</h3></button>)}</div><motion.div key={collection} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-950/20 p-6"><h3 className="text-xl font-bold">{collection}</h3><p className="mt-3 text-sm text-zinc-300">{collections.find(x=>x.title===collection)?.description}</p><p className="mt-4 text-xs text-amber-200">Aucun contenu patrimonial n&apos;est publié sans vérification des droits et consentements.</p></motion.div></section>
  </PremiumPoleExperience>;
}
