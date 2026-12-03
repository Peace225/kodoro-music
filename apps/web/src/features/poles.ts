export const POLES = [
  {
    id: "streaming",
    number: "01",
    name: "Music Streaming",
    href: "/streaming",
    category: "Distribution musicale",
    description:
      "Découvrez les talents africains, écoutez leurs créations et soutenez directement les artistes.",
    features: [
      "Catalogue musical",
      "Découverte des artistes",
      "Playlists et bibliothèque",
      "Achats musicaux",
    ],
  },
  {
    id: "artist-studio",
    number: "02",
    name: "Artist Studio",
    href: "/artist-studio",
    category: "Gestion de carrière",
    description:
      "Des outils professionnels pour publier, promouvoir et développer votre carrière musicale.",
    features: [
      "Publication musicale",
      "Gestion des albums",
      "Statistiques et audience",
      "Marketing artistique",
    ],
  },
  {
    id: "business",
    number: "03",
    name: "Music Business",
    href: "/business",
    category: "Économie musicale",
    description:
      "Connectez-vous aux professionnels de la musique et développez de nouvelles opportunités.",
    features: [
      "Community Hub",
      "Marketplace professionnelle",
      "Collaborations artistiques",
      "Opportunités professionnelles",
    ],
  },
  {
    id: "pay",
    number: "04",
    name: "Music Pay",
    href: "/pay",
    category: "Inclusion financière",
    description:
      "Une infrastructure de paiement pensée pour la rémunération transparente des artistes.",
    features: [
      "Paiements Mobile Money",
      "Paiements internationaux",
      "Suivi des transactions",
      "Répartition des revenus",
    ],
  },
  {
    id: "academy",
    number: "05",
    name: "Music Academy",
    href: "/academy",
    category: "Formation",
    description:
      "Développez vos compétences musicales, entrepreneuriales et professionnelles.",
    features: [
      "Production musicale",
      "Marketing digital",
      "Droits d'auteur",
      "Entrepreneuriat musical",
    ],
  },
  {
    id: "live",
    number: "06",
    name: "Music Live",
    href: "/live",
    category: "Événementiel",
    description:
      "Connectez les artistes, les organisateurs et les publics autour des événements musicaux.",
    features: [
      "Concerts et festivals",
      "Billetterie numérique",
      "Réservation d'artistes",
      "Agenda culturel",
    ],
  },
  {
    id: "heritage",
    number: "07",
    name: "Music Heritage",
    href: "/heritage",
    category: "Patrimoine culturel",
    description:
      "Préserver, valoriser et transmettre les patrimoines musicaux africains.",
    features: [
      "Archives musicales",
      "Instruments traditionnels",
      "Langues africaines",
      "Transmission culturelle",
    ],
  },
] as const;

export type Pole = (typeof POLES)[number];
export type PoleId = Pole["id"];
