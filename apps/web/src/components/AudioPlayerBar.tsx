"use client";

import { Play, Pause, SkipBack, SkipForward, Volume2, Heart, Shuffle, Repeat } from "lucide-react";
import { Track } from "@/hooks/useAudioPlayer";

interface AudioPlayerBarProps {
  isPlaying: boolean;
  currentTrack: Track | null;
  currentTime: number;
  duration: number;
  volume: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onChangeVolume: (volume: number) => void;
}

export function AudioPlayerBar({
  isPlaying,
  currentTrack,
  currentTime,
  duration,
  volume,
  onTogglePlay,
  onSeek,
  onChangeVolume,
}: AudioPlayerBarProps) {
  if (!currentTrack) return null;

  // Formater les secondes en MM:SS
  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const progressPercent = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-zinc-950/90 backdrop-blur-xl border-t border-zinc-800/80 px-6 py-3 flex items-center justify-between text-zinc-100 shadow-2xl">
      {/* Informations du morceau en cours */}
      <div className="flex items-center gap-4 w-1/4 min-w-[200px]">
        <div className="w-12 h-12 rounded-xl bg-zinc-800 overflow-hidden shrink-0">
          <img
            src={currentTrack.coverUrl || "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=60"}
            alt={currentTrack.title}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex flex-col truncate">
          <h4 className="font-semibold text-sm truncate text-zinc-100">{currentTrack.title}</h4>
          <p className="text-xs text-zinc-400 truncate">{currentTrack.artist}</p>
        </div>
        <button className="text-zinc-400 hover:text-violet-400 transition ml-2">
          <Heart className="w-4 h-4" />
        </button>
      </div>

      {/* Contrôles centraux et barre de progression */}
      <div className="flex flex-col items-center gap-2 w-2/4 max-w-xl">
        <div className="flex items-center gap-6">
          <button className="text-zinc-400 hover:text-zinc-100 transition">
            <Shuffle className="w-4 h-4" />
          </button>
          <button className="text-zinc-300 hover:text-white transition">
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          <button
            onClick={onTogglePlay}
            className="w-10 h-10 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition shadow-lg shadow-violet-600/30"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button className="text-zinc-300 hover:text-white transition">
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
          <button className="text-zinc-400 hover:text-zinc-100 transition">
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full flex items-center gap-3 text-xs text-zinc-400">
          <span>{formatTime(currentTime)}</span>
          <div
            className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden cursor-pointer group relative"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const width = rect.width;
              const newTime = (clickX / width) * duration;
              onSeek(newTime);
            }}
          >
            <div
              className="h-full bg-violet-500 group-hover:bg-violet-400 transition-all relative"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Contrôle du volume */}
      <div className="flex items-center justify-end gap-3 w-1/4 min-w-[150px]">
        <Volume2 className="w-5 h-5 text-zinc-400" />
        <div
          className="w-24 h-1.5 bg-zinc-800 rounded-full overflow-hidden cursor-pointer group relative"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const width = rect.width;
            const newVol = Math.max(0, Math.min(1, clickX / width));
            onChangeVolume(newVol);
          }}
        >
          <div
            className="h-full bg-zinc-400 group-hover:bg-violet-400 transition-all"
            style={{ width: `${volume * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}