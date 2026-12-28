"use client";
import {AcademyWorkspace} from "./AcademyWorkspace";
import { PremiumPoleExperience, type PremiumConfig } from "@/components/shared/PremiumPoleExperience";

const config = {
  "name": "Music Academy",
  "accent": "#60a5fa",
  "tag": "LEARN. CREATE. SUCCEED.",
  "headline": "Transformez votre passion en expertise.",
  "intro": "Des parcours gratuits et progressifs pour les créateurs et les professionnels de la musique. Les cours sont publiés par l’administration.",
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
 return <PremiumPoleExperience config={config}><AcademyWorkspace/></PremiumPoleExperience>;
}
