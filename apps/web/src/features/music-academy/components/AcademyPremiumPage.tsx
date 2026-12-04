"use client";
import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { GraduationCap } from "lucide-react";
import { PremiumPoleExperience, type PremiumConfig } from "@/components/shared/PremiumPoleExperience";

const config = {
  "name": "Music Academy",
  "accent": "#60a5fa",
  "tag": "LEARN. CREATE. SUCCEED.",
  "headline": "Transformez votre passion en expertise.",
  "intro": "Des parcours de formation envisagés pour les créateurs et les professionnels de la musique.",
  "image": "https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=1400&auto=format&fit=crop&q=80",
  "cta": "Explorer les parcours",
  "href": "#services",
  "secondary": "Découvrir la pédagogie",
  "sections": [
    [
      "Production musicale",
      "Enregistrement, arrangement et mixage.",
      "audio",
      ""
    ],
    [
      "Marketing musical",
      "Construire une stratégie de promotion.",
      "megaphone",
      ""
    ],
    [
      "Music Business",
      "Comprendre les modèles économiques.",
      "briefcase-business",
      ""
    ],
    [
      "Techniques vocales",
      "Développer sa pratique et son expression.",
      "mic",
      ""
    ],
    [
      "Droits musicaux",
      "Comprendre les droits et les contrats.",
      "book",
      ""
    ],
    [
      "Masterclass",
      "Rencontres et ateliers avec des intervenants.",
      "graduation-cap",
      ""
    ]
  ],
  "showcase": "Un parcours à votre rythme",
  "items": [
    [
      "Découvrir",
      "Identifier les compétences à développer."
    ],
    [
      "Pratiquer",
      "Appliquer les notions à un projet musical."
    ],
    [
      "Progresser",
      "Suivre ses acquis au fil des modules."
    ]
  ]
} as const satisfies PremiumConfig;

export function AcademyPremiumPage() {
  const [category,setCategory]=useState("Tous"); const reduced=useReducedMotion(); const courses=[{title:"Production musicale",kind:"Création"},{title:"Techniques vocales",kind:"Création"},{title:"Marketing musical",kind:"Business"},{title:"Droits musicaux",kind:"Business"}];
  return <PremiumPoleExperience config={config}>
    <section><h2 className="text-2xl font-black">Trouvez votre parcours</h2><div className="mt-4 flex flex-wrap gap-2">{["Tous","Création","Business"].map(x=><button type="button" key={x} aria-pressed={category===x} onClick={()=>setCategory(x)} className={"rounded-full px-4 py-2 text-sm "+(category===x?"bg-blue-400 text-black":"bg-zinc-800")}>{x}</button>)}</div><div className="mt-5 grid gap-3 sm:grid-cols-2"><AnimatePresence initial={false}>{courses.filter(x=>category==="Tous"||x.kind===category).map(x=><motion.article key={x.title} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduced?0:.25}} className="rounded-2xl border border-blue-400/15 bg-blue-950/20 p-6"><GraduationCap className="h-8 w-8 text-blue-400"/><h3 className="mt-4 font-bold">{x.title}</h3><p className="mt-2 text-xs text-zinc-400">Programme envisagé · {x.kind}</p></motion.article>)}</AnimatePresence></div></section>
  </PremiumPoleExperience>;
}
