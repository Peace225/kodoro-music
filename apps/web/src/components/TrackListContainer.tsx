"use client";

import { Track } from "@/hooks/useAudioPlayer";
import { Disc3, Play, Pause } from "lucide-react";

interface TrackListContainerProps {
  tracks: Track[];
  currentTrackId?: string;
  isPlaying?: boolean;
  onPlayTrack: (track: Track) => void;
}

export function TrackListContainer({
  tracks,
  currentTrackId,
  isPlaying,
  onPlayTrack,
}: TrackListContainerProps) {
  if (!tracks || tracks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-zinc-500 bg-zinc-900/20 rounded-2xl border border-zinc-800/60">
        <Disc3 className="w-12 h-12 mb-3 animate-spin text-violet-500/40" />
        <p className="text-zinc-400 font-medium">Aucun morceau disponible pour le moment.</p>
        <p className="text-xs text-zinc-500 mt-1">Explorez le catalogue ou ajoutez de nouveaux titres.</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-lg font-bold tracking-tight text-zinc-100">Morceaux récents</h3>
        <span className="text-xs font-medium text-zinc-400 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800">
          {tracks.length} titres disponibles
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tracks.map((track) => {
          const isCurrent = currentTrackId === track.id;

          return (
            <div
              key={track.id}
              onClick={() => onPlayTrack(track)}
              className={`group relative rounded-2xl bg-zinc-900/40 border p-4 transition-all duration-300 flex items-center gap-4 cursor-pointer hover:border-violet-500/50 hover:bg-zinc-900/70 shadow-lg ${
                isCurrent ? "border-violet-500 bg-violet-950/10 shadow-violet-600/5" : "border-zinc-800/80"
              }`}
            >
              {/* Miniature avec indicateur de lecture */}
              <div className="relative w-16 h-16 rounded-xl bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center shadow-md">
                {track.coverUrl ? (
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                ) : (
                  <div className="text-zinc-500 font-bold text-sm tracking-wider">KM</div>
                )}
                
                <div className={`absolute inset-0 bg-black/50 transition-opacity flex items-center justify-center text-white ${
                  isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                }`}>
                  {isCurrent && isPlaying ? (
                    <Pause className="w-5 h-5 fill-white" />
                  ) : (
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  )}
                </div>
              </div>

              {/* Informations du titre */}
              <div className="flex-1 min-w-0">
                <h4 className={`font-semibold truncate transition ${
                  isCurrent ? "text-violet-400" : "text-zinc-100 group-hover:text-violet-400"
                }`}>
                  {track.title}
                </h4>
                <p className="text-sm text-zinc-400 truncate mt-0.5">{track.artist}</p>
              </div>

              {/* Badge d'état actif */}
              {isCurrent && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-violet-400 text-xs font-medium shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                  <span>En cours</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}