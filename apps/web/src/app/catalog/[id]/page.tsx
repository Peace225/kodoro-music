// apps/web/src/app/catalog/[id]/page.tsx
import Image from "next/image";
import { notFound } from "next/navigation";
import { Play, Heart, Share2, Download, Music, Disc } from "lucide-react";

interface TrackPageProps {
  params: {
    id: string;
  };
}

// Données fictives ou simulation de récupération par ID (à remplacer par votre appel API ou Base de données Prisma)
async function getTrackDetails(id: string) {
  // Simulation d'un catalogue de morceaux
  const tracks: Record<string, any> = {
    "1": {
      id: "1",
      title: "Kodoro Anthem",
      artist: "Kodoro All-Stars",
      genre: "Afro-fusion",
      duration: "3:45",
      releaseDate: "2026",
      coverUrl: "/images/catalog/kodoro-anthem.jpg", // Remplacez par votre image ou URL
      plays: "24,500",
      description: "L'hymne officiel mêlant rythmes traditionnels centrafricains et sonorités urbaines contemporaines.",
    },
    "2": {
      id: "2",
      title: "Bangui la Coquette",
      artist: "Oubangui Vibe",
      genre: "Rumba RCA",
      duration: "4:12",
      releaseDate: "2026",
      coverUrl: "/images/catalog/bangui.jpg",
      plays: "18,200",
      description: "Une rumba envoûtante qui célèbre la beauté et la douceur de vivre au bord du fleuve Oubangui.",
    },
  };

  return tracks[id] || null;
}

export default async function TrackDetailPage({ params }: TrackPageProps) {
  const track = await getTrackDetails(params.id);

  if (!track) {
    notFound();
  }

  return (
    <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-8">
      {/* En-tête du morceau : Illustration & Infos principales */}
      <div className="relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 p-6 md:p-10 flex flex-col md:flex-row gap-8 items-center md:items-end">
        
        {/* Pochette du morceau */}
        <div className="relative w-56 h-56 md:w-72 md:h-72 rounded-xl overflow-hidden shadow-2xl bg-zinc-800 flex-shrink-0 border border-zinc-700">
          <div className="absolute inset-0 flex items-center justify-center text-zinc-600">
            {/* Icône de secours si l'image ne charge pas */}
            <Disc className="w-24 h-24 animate-pulse" />
          </div>
          {/* Si vous avez une vraie image, décommentez la ligne ci-dessous : */}
          {/* <Image src={track.coverUrl} alt={track.title} fill className="object-cover" /> */}
        </div>

        {/* Informations textuelles */}
        <div className="flex-1 flex flex-col gap-3 text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 self-center md:self-start px-3 py-1 rounded-full text-xs font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <Music className="w-3.5 h-3.5" />
            {track.genre}
          </span>

          <h1 className="text-3xl md:text-5xl font-extrabold text-zinc-100 tracking-tight">
            {track.title}
          </h1>

          <p className="text-xl font-medium text-zinc-300">
            Par <span className="text-white underline underline-offset-4 decoration-purple-500">{track.artist}</span>
          </p>

          <p className="text-sm text-zinc-400 max-w-2xl mt-1">
            {track.description}
          </p>

          {/* Métadonnées (Durée, écoutes, date) */}
          <div className="flex items-center justify-center md:justify-start gap-6 text-xs text-zinc-400 mt-2 pt-4 border-t border-zinc-800">
            <span>Durée : <strong className="text-zinc-200">{track.duration}</strong></span>
            <span>Écoutes : <strong className="text-zinc-200">{track.plays}</strong></span>
            <span>Sortie : <strong className="text-zinc-200">{track.releaseDate}</strong></span>
          </div>

          {/* Boutons d'action principaux */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-4">
            <button className="flex items-center gap-2 px-6 py-3 rounded-full bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-all shadow-lg shadow-purple-600/30 cursor-pointer">
              <Play className="w-5 h-5 fill-current" />
              Écouter le morceau
            </button>

            <button className="flex items-center gap-2 px-5 py-3 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium transition-all border border-zinc-700 cursor-pointer">
              <Heart className="w-4 h-4 text-rose-500" />
              Favori
            </button>

            <button className="flex items-center gap-2 px-4 py-3 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium transition-all border border-zinc-700 cursor-pointer">
              <Share2 className="w-4 h-4" />
              Partager
            </button>
          </div>
        </div>
      </div>

      {/* Section secondaire : Informations additionnelles */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Colonne de gauche : Crédits et détails */}
        <div className="lg:col-span-2 rounded-2xl bg-zinc-900 border border-zinc-800 p-6 flex flex-col gap-4">
          <h2 className="text-xl font-bold text-zinc-100">À propos de l'artiste</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            {track.artist} s'impose sur la scène musicale avec des créations authentiques qui fusionnent les codes traditionnels et les exigences des plateformes modernes. Retrouvez l'ensemble de ses exclusivités certifiées sur la plateforme.
          </p>
        </div>

        {/* Colonne de droite : Actions rapides / Téléchargement */}
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 flex flex-col justify-between gap-6">
          <div>
            <h3 className="text-lg font-bold text-zinc-100 mb-2">Fichiers & Ressources</h3>
            <p className="text-xs text-zinc-400">Accédez aux versions haute fidélité pour vos diffusions et projets.</p>
          </div>
          <button className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-sm border border-zinc-700 transition-all cursor-pointer">
            <Download className="w-4 h-4 text-purple-400" />
            Télécharger le média (HQ)
          </button>
        </div>
      </div>

      {/* Section : Morceaux similaires / Recommandés */}
      <div className="mt-4 pt-8 border-t border-zinc-800 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Music className="w-5 h-5 text-purple-400" />
            Morceaux similaires
          </h2>
          <span className="text-xs text-zinc-400">Dans le même genre</span>
        </div>

        {/* Grille des morceaux similaires */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              id: "2",
              title: "Bangui la Coquette",
              artist: "Oubangui Vibe",
              genre: "Rumba RCA",
              duration: "4:12",
            },
            {
              id: "4",
              title: "Banguissois Ngana",
              artist: "Léopard 236",
              genre: "Rap Centrafricain",
              duration: "3:50",
            },
            {
              id: "5",
              title: "Singila Nzapa",
              artist: "Chœur du Mont-Carmel",
              genre: "Gospel Sango",
              duration: "5:05",
            },
          ].map((item) => (
            <a
              key={item.id}
              href={`/catalog/${item.id}`}
              className="group p-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-purple-500/50 transition-all flex items-center justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0 group-hover:bg-purple-600/20 transition-colors">
                  <Play className="w-4 h-4 text-zinc-400 group-hover:text-purple-400 transition-colors fill-current" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-zinc-200 group-hover:text-white truncate transition-colors">
                    {item.title}
                  </h4>
                  <p className="text-xs text-zinc-400 truncate">
                    {item.artist} <span className="text-zinc-600">•</span> {item.genre}
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-zinc-500 flex-shrink-0">
                {item.duration}
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}