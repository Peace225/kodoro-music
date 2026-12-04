import { INITIAL_TRACKS, CATALOG_GENRES } from "@/data/catalogData";
import { EDITORIAL_COLLECTIONS } from "@/data/editorialCollections";


export const STREAMING_SLIDES = [
  {
    id: "roots",
    eyebrow: "KÖDÖRÖ STREAMING",
    title: "Le son africain, en immersion totale.",
    description:
      "Découvrez les artistes, les titres et les albums qui portent l'énergie de l'Afrique centrale et au-delà.",
    accent: "#ff783e",
    trackIndex: 0,
    image:
      "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1600&auto=format&fit=crop&q=85",
  },
  {
    id: "stage",
    eyebrow: "SÉLECTION ÉDITORIALE",
    title: "Des talents à écouter, aimer et soutenir.",
    description:
      "Une expérience musicale premium pensée pour révéler les artistes et fluidifier l'écoute.",
    accent: "#16c9b5",
    trackIndex: 1,
    image:
      "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1600&auto=format&fit=crop&q=85",
  },
  {
    id: "night",
    eyebrow: "AMBIANCES AFRICAINES",
    title: "Votre prochaine obsession musicale commence ici.",
    description:
      "Plongez dans un catalogue vivant, des découvertes éditoriales et une lecture continue.",
    accent: "#f5b85c",
    trackIndex: 2,
    image:
      "https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=1600&auto=format&fit=crop&q=85",
  },
] as const;

export const STREAMING_STATS = [
  {
    label: "Titres démo",
    value: String(INITIAL_TRACKS.length),
  },
  {
    label: "Artistes démo",
    value: String(new Set(INITIAL_TRACKS.map(t => t.artist)).size),
  },
  {
    label: "Genres",
    value: String(CATALOG_GENRES.filter(g => g !== "Tous").length),
  },
  {
    label: "Sélections",
    value: String(EDITORIAL_COLLECTIONS.length),
  },
] as const;

export const STREAMING_MOODS = CATALOG_GENRES.filter(
  genre => genre !== "Tous"
);
