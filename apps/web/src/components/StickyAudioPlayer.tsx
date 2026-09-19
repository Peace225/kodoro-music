"use client";

import { useState, useEffect } from "react";
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2, 
  VolumeX, 
  Heart, 
  Shuffle, 
  Repeat,
  Mic2,
  ChevronDown, // <-- Nouvel icône pour masquer
  Music        // <-- Nouvel icône pour le bouton flottant
} from "lucide-react";

export function StickyAudioPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false); // <-- Nouvel état

  const togglePlay = () => setIsPlaying(!isPlaying);
  const toggleMute = () => setIsMuted(!isMuted);

  // Simulation de la progression de la lecture
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress((prev) => (prev >= 100 ? 0 : prev + 0.5));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Formatage du temps (ex: 65 -> "1:05")
  const formatTime = (value: number) => {
    const totalSeconds = Math.floor((value / 100) * 222); // Simulation d'un morceau de 3m42s
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
  };

  // VUE MINIMISÉE (Bouton flottant)
  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-[0_10px_40px_rgba(16,185,129,0.4)] transition-transform hover:scale-110 cursor-pointer animate-in zoom-in"
        title="Ouvrir le lecteur audio"
      >
        <Music className="w-6 h-6" />
        {/* Petit point rouge si la musique joue en fond */}
        {isPlaying && (
          <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-red-500 border-2 border-zinc-950 rounded-full animate-pulse" />
        )}
      </button>
    );
  }

  // VUE MAXIMISÉE (Lecteur complet)
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-800/60 px-4 py-3 flex items-center justify-between shadow-[0_-10px_40px_rgba(0,0,0,0.4)] animate-in slide-in-from-bottom-full duration-300">
      
      {/* GAUCHE : Infos du morceau et Artwork */}
      <div className="flex items-center gap-3 w-1/4 min-w-[150px] lg:min-w-[180px]">
        <div className="relative w-10 h-10 lg:w-12 lg:h-12 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-900 flex items-center justify-center overflow-hidden shrink-0 shadow-lg shadow-emerald-900/20">
          <div className="absolute inset-0 bg-black/20" />
          <Mic2 className="w-4 h-4 lg:w-5 lg:h-5 text-white/80 z-10" />
        </div>
        <div className="flex flex-col truncate">
          <span className="text-xs lg:text-sm font-bold text-zinc-100 truncate cursor-pointer hover:underline">
            Bangui Vibes
          </span>
          <span className="text-[10px] lg:text-xs text-zinc-400 truncate cursor-pointer hover:text-zinc-300 hover:underline">
            Ténor 236
          </span>
        </div>
        <button 
          onClick={() => setIsLiked(!isLiked)}
          className="ml-1 lg:ml-2 transition-colors duration-200 hidden sm:block"
        >
          <Heart className={`w-4 h-4 ${isLiked ? "fill-emerald-500 text-emerald-500" : "text-zinc-400 hover:text-white"}`} />
        </button>
      </div>

      {/* CENTRE : Contrôles de lecture et Barre de progression */}
      <div className="flex flex-col items-center w-2/4 max-w-xl gap-1">
        <div className="flex items-center gap-4 sm:gap-6">
          <button className="text-zinc-400 hover:text-white transition hidden sm:block">
            <Shuffle className="w-4 h-4" />
          </button>
          <button className="text-zinc-300 hover:text-white transition">
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          
          <button 
            onClick={togglePlay} 
            className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center bg-white hover:bg-zinc-200 text-black rounded-full transition shadow-lg shadow-white/10"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
            ) : (
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current ml-1" />
            )}
          </button>

          <button className="text-zinc-300 hover:text-white transition">
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
          <button className="text-zinc-400 hover:text-white transition hidden sm:block">
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Barre de progression avec Range Input */}
        <div className="w-full flex items-center gap-2 text-[10px] text-zinc-400 font-medium">
          <span className="w-8 text-right">{formatTime(progress)}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="flex-1 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none"
            style={{
              background: `linear-gradient(to right, #10b981 ${progress}%, #27272a ${progress}%)`
            }}
          />
          <span className="w-8">3:42</span>
        </div>
      </div>

      {/* DROITE : Contrôle du volume ET Bouton pour masquer */}
      <div className="flex items-center justify-end w-1/4 gap-2 sm:gap-4">
        
        {/* Le contrôle de volume (Caché sur petit mobile pour gagner de la place) */}
        <div className="hidden md:flex items-center gap-2">
          <button onClick={toggleMute} className="text-zinc-400 hover:text-white transition">
            {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min="0"
            max="100"
            value={isMuted ? 0 : volume}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              if (isMuted) setIsMuted(false);
            }}
            className="w-20 lg:w-24 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-zinc-300 focus:outline-none hover:accent-emerald-500 transition-all"
            style={{
              background: `linear-gradient(to right, ${isMuted ? '#27272a' : '#d4d4d8'} ${isMuted ? 0 : volume}%, #27272a ${isMuted ? 0 : volume}%)`
            }}
          />
        </div>

        {/* Séparateur visuel sur Desktop */}
        <div className="hidden md:block w-px h-5 bg-zinc-800/80 mx-1" />

        {/* Bouton Masquer (Visible sur toutes les tailles d'écran) */}
        <button 
          onClick={() => setIsMinimized(true)}
          className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800/80 rounded-xl transition cursor-pointer shrink-0"
          title="Masquer le lecteur"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      </div>

    </div>
  );
}