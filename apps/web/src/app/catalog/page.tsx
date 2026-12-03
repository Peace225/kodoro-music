"use client";

import { useState, useMemo } from "react";
import { Sparkles, Music2, Filter, Disc3 } from "lucide-react";
import { AISearchBar as AISearchInput } from "../../components/AISearchInput";
import { TrackCard } from "../../components/TrackCard";
import { useAudioPlayer } from "../../hooks/useAudioPlayer";
import { INITIAL_TRACKS, CATALOG_GENRES } from "../../data/catalogData";

export default function CatalogPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("Tous");
  const audioPlayer = useAudioPlayer();

  const filteredTracks = useMemo(() => {
    return INITIAL_TRACKS.filter((track) => {
      const matchesSearch =
        track.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        track.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (track.genre ?? "").toLowerCase().includes(searchQuery.toLowerCase());

      const matchesGenre =
        selectedGenre === "Tous" ||
        (track.genre ?? "").toLowerCase() === selectedGenre.toLowerCase();

      return matchesSearch && matchesGenre;
    });
  }, [searchQuery, selectedGenre]);

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-100 overflow-hidden flex flex-col">
      {/* Glow d'arrière-plan */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-tr from-violet-600/15 via-indigo-500/10 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-8 pt-12 pb-24 space-y-12">
        {/* En-tête de la page */}
        <section className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-medium tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>EXCLUSIVITÉS & CATALOGUE CERTIFIÉ</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-black tracking-tight">
            Catalogue Musical{" "}
            <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              Kodoro
            </span>
          </h1>

          <p className="text-sm md:text-base text-zinc-400 max-w-xl mx-auto font-normal leading-relaxed">
            Explorez les productions originales haute fidélité, découvrez de nouveaux talents et filtrez instantanément grâce au moteur IA.
          </p>
        </section>

        {/* Barre de recherche et filtres */}
        <section className="space-y-6">
          <AISearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            onAISearch={() =>
              console.log("Recherche IA activée pour :", searchQuery)
            }
          />

          <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
            <div className="flex items-center gap-1.5 mr-2 text-zinc-500 text-xs font-semibold uppercase tracking-wider">
              <Filter className="w-3.5 h-3.5" />
              <span>Genres :</span>
            </div>
            {CATALOG_GENRES.map((genre) => {
              const isSelected = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                    isSelected
                      ? "bg-violet-600 text-white shadow-lg shadow-violet-600/25 border border-violet-500"
                      : "bg-zinc-900/80 text-zinc-400 border border-zinc-800/80 hover:bg-zinc-800 hover:text-zinc-200"
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </section>

        {/* Section de la liste de lecture */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
            <div className="flex items-center gap-2">
              <Disc3 className="w-5 h-5 text-violet-400" />
              <h2 className="text-lg font-bold tracking-tight">
                {selectedGenre === "Tous"
                  ? "Tous les morceaux"
                  : `Sélection ${selectedGenre}`}
              </h2>
            </div>
            <span className="text-xs font-medium px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
              {filteredTracks.length}{" "}
              {filteredTracks.length > 1 ? "titres disponibles" : "titre disponible"}
            </span>
          </div>

          {filteredTracks.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTracks.map((track) => (
                <TrackCard
                  key={track.id}
                  track={track}
                  isCurrent={audioPlayer.currentTrack?.id === track.id}
                  isPlaying={audioPlayer.isPlaying}
                  onPlay={audioPlayer.playTrack}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-16 rounded-2xl bg-zinc-900/30 border border-dashed border-zinc-800">
              <Music2 className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-zinc-400 text-sm font-medium">
                Aucun morceau ne correspond à vos critères.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedGenre("Tous");
                }}
                className="mt-4 text-xs text-violet-400 hover:underline font-semibold"
              >
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}