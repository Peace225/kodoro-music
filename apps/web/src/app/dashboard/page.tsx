"use client";

// Supprimez l'import de la Navbar si elle n'est plus utilisée ici
import { Disc3, TrendingUp, DollarSign, Users, PlusCircle, Play, Sparkles, BarChart3, Settings } from "lucide-react";

const ARTIST_TRACKS = [
  {
    id: "1",
    title: "Kodoro Anthem",
    genre: "Afrobeat",
    plays: "14,280",
    revenue: "142.50 $",
    aiMatch: "98%",
    coverUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "2",
    title: "Abidjan Bounce",
    genre: "Rap Ivoire",
    plays: "8,920",
    revenue: "89.20 $",
    aiMatch: "94%",
    coverUrl: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=60",
  },
];

export default function ArtistDashboardPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Navbar retirée d'ici car elle est déjà gérée par le Layout global */}

      {/* Contenu principal du tableau de bord artiste */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 space-y-10">
        {/* En-tête du profil artiste */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-zinc-800/80">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-500 p-1 shadow-xl shadow-violet-600/20">
              <div className="w-full h-full rounded-xl bg-zinc-900 flex items-center justify-center font-bold text-2xl text-violet-400">
                KM
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Kodoro All-Stars</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xs font-semibold">
                  Artiste Vérifié
                </span>
              </div>
              <p className="text-sm text-zinc-400 mt-1">Gérez vos productions, suivez vos écoutes et analysez vos performances.</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-sm font-medium transition flex items-center gap-2">
              <Settings className="w-4 h-4" /> Paramètres
            </button>
            <button className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition flex items-center gap-2 shadow-lg shadow-violet-600/30">
              <PlusCircle className="w-4 h-4" /> Publier un titre
            </button>
          </div>
        </div>

        {/* Grille des statistiques globales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-zinc-900/40 border border-zinc-800/80 p-5 flex flex-col gap-3 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-sm font-medium">Écoutes totales</span>
              <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100">23,200</div>
              <span className="text-xs text-emerald-400 font-medium flex items-center gap-1 mt-1">
                +18.4% ce mois-ci
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-900/40 border border-zinc-800/80 p-5 flex flex-col gap-3 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-sm font-medium">Revenus estimés</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100">231.70 $</div>
              <span className="text-xs text-emerald-400 font-medium flex items-center gap-1 mt-1">
                Prêt pour versement
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-900/40 border border-zinc-800/80 p-5 flex flex-col gap-3 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-sm font-medium">Auditeurs uniques</span>
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100">9,410</div>
              <span className="text-xs text-zinc-400 font-medium mt-1">Base active Abidjan / International</span>
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-900/40 border border-zinc-800/80 p-5 flex flex-col gap-3 shadow-lg">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-sm font-medium">Score IA Moyen</span>
              <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-zinc-100">96%</div>
              <span className="text-xs text-violet-400 font-medium mt-1">Optimisation algorithmique</span>
            </div>
          </div>
        </div>

        {/* Liste des morceaux de l'artiste */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold tracking-tight text-zinc-100 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-violet-400" /> Vos publications récentes
            </h2>
            <span className="text-xs text-zinc-400">{ARTIST_TRACKS.length} titres en ligne</span>
          </div>

          <div className="space-y-3">
            {ARTIST_TRACKS.map((track) => (
              <div
                key={track.id}
                className="group rounded-2xl bg-zinc-900/40 border border-zinc-800/80 p-4 flex items-center justify-between gap-4 hover:border-violet-500/50 transition"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-xl bg-zinc-800 overflow-hidden shrink-0">
                    <img src={track.coverUrl} alt={track.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex flex-col truncate">
                    <h4 className="font-semibold text-zinc-100 truncate group-hover:text-violet-400 transition">
                      {track.title}
                    </h4>
                    <span className="text-xs text-violet-400 font-medium mt-0.5">{track.genre}</span>
                  </div>
                </div>

                <div className="flex items-center gap-8">
                  <div className="hidden sm:flex flex-col text-right">
                    <span className="text-sm font-semibold text-zinc-200">{track.plays} écoutes</span>
                    <span className="text-xs text-emerald-400">{track.revenue}</span>
                  </div>

                  <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-medium">
                    <Sparkles className="w-3 h-3" />
                    <span>{track.aiMatch} IA</span>
                  </div>

                  <button className="w-10 h-10 rounded-xl bg-zinc-800 group-hover:bg-violet-600 text-zinc-300 group-hover:text-white flex items-center justify-center transition shadow-md">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}