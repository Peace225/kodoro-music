"use client";

import Image from "next/image";
import { Play, Pause, Disc3 } from "lucide-react";
import { Track } from "../hooks/useAudioPlayer";

interface TrackCardProps {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: (track: Track) => void;
}

export function TrackCard({
  track,
  isCurrent,
  isPlaying,
  onPlay,
}: TrackCardProps) {
  const active = isCurrent && isPlaying;

  return (
    <div
      onClick={() => onPlay(track)}
      className={`group relative flex items-center gap-4 p-3.5 rounded-2xl cursor-pointer transition-all duration-300 border ${
        isCurrent
          ? "bg-violet-950/30 border-violet-500/50 shadow-lg shadow-violet-500/10"
          : "bg-zinc-900/40 hover:bg-zinc-900/80 border-zinc-800/80 hover:border-zinc-700"
      }`}
    >
      {/* Pochette + Overlay Play/Pause */}
      <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden flex-shrink-0 bg-zinc-800">
        <Image
          src={track.coverUrl || "/default-cover.svg"}
          alt={track.title}
          fill
          sizes="80px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div
          className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center transition-opacity duration-200 ${
            active
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-md transform group-hover:scale-110 transition-transform">
            {active ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </div>
        </div>
      </div>

      {/* Informations sur le morceau */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-zinc-800/80 text-zinc-300 border border-zinc-700/60">
            {track.genre || "Non classe"}
          </span>
          {isCurrent && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-violet-400">
              <Disc3 className="w-3.5 h-3.5 animate-spin" />
              {isPlaying ? "En lecture" : "En pause"}
            </span>
          )}
        </div>

        <h3
          className={`text-base font-bold truncate transition-colors ${
            isCurrent ? "text-violet-300" : "text-zinc-100 group-hover:text-white"
          }`}
        >
          {track.title}
        </h3>
        <p className="text-sm text-zinc-400 truncate">{track.artist}</p>
      </div>

      {/* Bouton d'action rapide à droite */}
      <div className="pr-2">
        <button
          type="button"
          aria-label={active ? "Mettre en pause" : "Lire le morceau"}
          className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all ${
            active
              ? "border-violet-500 bg-violet-600/20 text-violet-300"
              : "border-zinc-800 bg-zinc-900/50 text-zinc-400 group-hover:border-zinc-600 group-hover:text-zinc-200"
          }`}
        >
          {active ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>
    </div>
  );
}