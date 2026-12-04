"use client";
import { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Ticket } from "lucide-react";
import { PremiumPoleExperience, type PremiumConfig } from "@/components/shared/PremiumPoleExperience";

const config = {
  "name": "Music Live",
  "accent": "#fb7185",
  "tag": "VIVEZ LA MUSIQUE.",
  "headline": "La musique se vit.",
  "intro": "Une passerelle entre artistes, organisateurs et publics pour faire vibrer les scènes africaines.",
  "image": "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1400&auto=format&fit=crop&q=80",
  "cta": "Voir les événements",
  "href": "#live-events",
  "secondary": "Organiser un événement",
  "sections": [
    [
      "Concerts",
      "Découvrir les futures annonces de concerts.",
      "mic",
      ""
    ],
    [
      "Festivals",
      "Explorer les univers des festivals musicaux.",
      "calendar",
      ""
    ],
    [
      "Billetterie",
      "Achat de billets et validation prévus.",
      "ticket",
      ""
    ],
    [
      "Booking artistique",
      "Mise en relation avec les organisateurs.",
      "handshake",
      ""
    ],
    [
      "Agenda culturel",
      "Retrouver les événements publiés et validés.",
      "calendar",
      ""
    ],
    [
      "Espace organisateur",
      "Préparer et gérer ses événements.",
      "users",
      ""
    ]
  ],
  "showcase": "De la scène au public",
  "items": [
    [
      "Publier",
      "Préparer un événement et ses informations."
    ],
    [
      "Promouvoir",
      "Faire connaître sa programmation."
    ],
    [
      "Accueillir",
      "Gérer les accès et les billets confirmés."
    ]
  ]
} as const satisfies PremiumConfig;

export function LivePremiumPage() {
  const [format,setFormat]=useState("Concerts"); const reduced=useReducedMotion(); const venues=[{title:"Concerts",image:"https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600"},{title:"Festivals",image:"https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600"},{title:"Sessions live",image:"https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=600"}];
  return <PremiumPoleExperience config={config}>
    <section id="live-events" className="scroll-mt-28"><h2 className="text-2xl font-black">Explorez les scènes</h2><div className="mt-5 grid gap-4 sm:grid-cols-3">{venues.map(v=><button type="button" key={v.title} aria-pressed={format===v.title} onClick={()=>setFormat(v.title)} className={"relative isolate min-h-40 overflow-hidden rounded-2xl border p-5 text-left "+(format===v.title?"border-rose-400":"border-white/10")}><Image src={v.image} alt="" fill sizes="(max-width:640px) 100vw, 300px" className="-z-20 object-cover"/><div className="absolute inset-0 -z-10 bg-black/65"/><Ticket className="h-7 w-7 text-rose-300"/><h3 className="mt-5 text-xl font-black">{v.title}</h3></button>)}</div><motion.div key={format} initial={reduced?false:{opacity:0}} animate={{opacity:1}} className="mt-4 rounded-xl border border-rose-400/20 p-5 text-sm text-zinc-300">{format} · Aucun événement confirmé dans ce prototype.</motion.div></section>
  </PremiumPoleExperience>;
}
