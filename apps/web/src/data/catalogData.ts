import { Track } from "../hooks/useAudioPlayer";

export const CATALOG_GENRES = [
  "Tous",
  "Rumba RCA",
  "Rap Centrafricain",
  "Zouk RCA",
  "Gospel Sango",
  "Afro-fusion 236",
  "Traditionnel",
] as const;

export const INITIAL_TRACKS: Track[] = [
  {
    id: "1",
    title: "Kodoro Anthem",
    artist: "Kodoro All-Stars",
    genre: "Afro-fusion 236",
    coverUrl:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  },
  {
    id: "2",
    title: "Bangui la Coquette",
    artist: "Oubangui Vibe",
    genre: "Rumba RCA",
    coverUrl:
      "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
  },
  {
    id: "3",
    title: "Mbi Ye Mo (Sango Love)",
    artist: "Diva de Bangui",
    genre: "Zouk RCA",
    coverUrl:
      "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
  },
  {
    id: "4",
    title: "Banguissois Ngana",
    artist: "Léopard 236",
    genre: "Rap Centrafricain",
    coverUrl:
      "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=600&auto=format&fit=crop&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
  },
  {
    id: "5",
    title: "Singila Nzapa",
    artist: "Chœur du Mont-Carmel",
    genre: "Gospel Sango",
    coverUrl:
      "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3",
  },
  {
    id: "6",
    title: "Rythme de la Lobaye",
    artist: "Les Troubadours du Fleuve",
    genre: "Traditionnel",
    coverUrl:
      "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&auto=format&fit=crop&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3",
  },
];