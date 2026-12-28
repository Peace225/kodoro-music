"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { PremiumPoleExperience, type PremiumConfig } from "@/components/shared/PremiumPoleExperience";

const config = {
  "name": "Music Pay",
  "accent": "#16c9b5",
  "tag": "CRÉER. MONÉTISER. GRANDIR.",
  "headline": "Votre musique a de la valeur.",
  "intro": "Une infrastructure de rémunération musicale en développement, pensée pour la transparence et les paiements accessibles.",
  "image": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1400&auto=format&fit=crop&q=80",
  "cta": "Ouvrir mon espace Music Pay",
  "href": "/artist-studio/workspace/music-pay",
  "secondary": "Comprendre les revenus",
  "sections": [
    [
      "Mobile Money",
      "Orange Money, MTN MoMo, Moov Money et Wave : intégrations envisagées selon les pays et les prestataires habilités.",
      "smartphone",
      ""
    ],
    [
      "Paiements diaspora",
      "Achats internationaux selon les moyens disponibles.",
      "credit-card",
      ""
    ],
    [
      "Royalties",
      "Suivi et répartition des revenus selon les droits.",
      "chart",
      ""
    ],
    [
      "Transactions",
      "Historique et rapprochement des opérations.",
      "history",
      ""
    ],
    [
      "Reversements",
      "Versements aux bénéficiaires éligibles.",
      "wallet",
      ""
    ],
    [
      "Sécurité",
      "Contrôles, traçabilité et protection des données.",
      "shield-check",
      ""
    ]
  ],
  "showcase": "Un aperçu de vos futurs revenus",
  "items": [
    [
      "Ventes musicales",
      "Données issues des achats confirmés."
    ],
    [
      "Répartition",
      "Ventilation des revenus selon les droits."
    ],
    [
      "Reversements",
      "Traitement via un partenaire habilité."
    ]
  ]
} as const satisfies PremiumConfig;

export function PayPremiumPage() {
  const [amount,setAmount]=useState(5000); const [share,setShare]=useState(70); const reduced=useReducedMotion();
  return <PremiumPoleExperience config={config}>
    <section className="rounded-2xl border border-emerald-400/30 p-6"><h2 className="text-2xl font-bold">Mon espace Music Pay</h2><p className="mt-2">Relevé des achats simulés de tes sorties, calcul de retrait local et accès aux ventes confirmées. Aucun paiement ni retrait réel.</p><Link href="/artist-studio/workspace/music-pay" className="mt-4 inline-flex rounded-full bg-emerald-400 px-5 py-3 font-bold text-black">Consulter mes revenus de démonstration</Link></section>
    <section className="rounded-[28px] border border-emerald-400/20 bg-[#10231e] p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Simulateur pédagogique · Aucun paiement réel</p><h2 className="mt-3 text-2xl font-black">Comprendre la répartition d&apos;une vente</h2><label className="mt-6 block text-sm" htmlFor="sale">Montant fictif (FCFA)</label><input id="sale" type="range" min={500} max={10000} step={500} value={amount} onChange={e=>setAmount(Number(e.target.value))} className="mt-4 w-full accent-emerald-400"/><p className="mt-3 text-2xl font-black">{amount.toLocaleString("fr-FR")} FCFA</p><label className="mt-5 block text-sm" htmlFor="share">Part artiste hypothétique : {share}%</label><input id="share" type="range" min={0} max={100} value={share} onChange={e=>setShare(Number(e.target.value))} className="mt-4 w-full accent-emerald-400"/><div className="mt-5 flex h-3 overflow-hidden rounded-full bg-zinc-700"><motion.div animate={{width:`${share}%`}} transition={{duration:reduced?0:.3}} className="bg-emerald-400"/></div><div className="mt-5 grid grid-cols-2 gap-3"><div><p className="text-xs text-zinc-300">Part artiste</p><p className="text-xl font-bold">{Math.round(amount*share/100).toLocaleString("fr-FR")} F</p></div><div><p className="text-xs text-zinc-300">Autres parts</p><p className="text-xl font-bold">{(amount-Math.round(amount*share/100)).toLocaleString("fr-FR")} F</p></div></div><p className="mt-5 text-xs text-zinc-400">Hypothèses libres, hors frais et taxes. Aucun tarif ni partage contractuel annoncé.</p></section>
  </PremiumPoleExperience>;
}
