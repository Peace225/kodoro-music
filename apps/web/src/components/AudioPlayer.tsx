"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Pause, Volume2, VolumeX, SkipBack, SkipForward, Disc } from "lucide-react";

interface Track {
  id: string;
  title: string;
  artist: string;
  src: string; // URL du fichier audio (.mp3, etc.)
  coverUrl?: string;
}

interface AudioPlayerProps {
  track: Track;
  onNext?: () => void;
  onPrevious?: () => void;
}

export default function AudioPlayer({ track, onNext, onPrevious }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  // Synchronisation de la source et lecture
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      if (isPlaying) {
        audioRef.current.play().catch((err) => console.log("Erreur de lecture auto :", err));
      }
    }
  }, [track]);

  // Gestion du Play / Pause
  const togglePlay = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch((err) => console.log("Lecture bloquée par le navigateur :", err));
    }
  };

  // Mise à jour du temps de lecture
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  // Chargement initial de la durée
  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  // Modification manuelle de la barre de progression (Seek)
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = Number(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  // Gestion du volume
  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = Number(e.target.value);
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
  };

  // Activer / Couper le son
  const toggleMute = () => {
    if (audioRef.current) {
      if (isMuted) {
        audioRef.current.volume = volume || 0.5;
        setIsMuted(false);
      } else {
        audioRef.current.volume = 0;
        setIsMuted(true);
      }
    }
  };

  // Formatage des secondes en mm:ss
  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-zinc-950/90 backdrop-blur-md border-t border-zinc-800 px-4 py-3 shadow-2xl">
      {/* Élément Audio HTML5 natif masqué */}
      <audio
        ref={audioRef}
        src={track.src}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => {
          setIsPlaying(false);
          if (onNext) onNext();
        }}
      />

      <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* 1. Informations sur le morceau */}
        <div className="flex items-center gap-3.5 w-full md:w-1/4 min-w-0">
          <div className="relative w-12 h-12 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex-shrink-0 flex items-center justify-center">
            {track.coverUrl ? (
              <img src={track.coverUrl} alt={track.title} className="w-full h-full object-cover" />
            ) : (
              <Disc className={`w-6 h-6 text-zinc-500 ${isPlaying ? "animate-spin text-purple-400" : ""}`} />
            )}
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-zinc-100 truncate">{track.title}</h4>
            <p className="text-xs text-zinc-400 truncate">{track.artist}</p>
          </div>
        </div>

        {/* 2. Contrôles de lecture & Barre de progression */}
        <div className="flex flex-col items-center gap-1.5 w-full md:w-2/4 max-w-xl">
          <div className="flex items-center gap-4">
            {/* Bouton Précédent */}
            <button
              onClick={onPrevious}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              disabled={!onPrevious}
              aria-label="Morceau précédent"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            {/* Bouton Play / Pause principal */}
            <button
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center shadow-lg shadow-purple-600/30 transition-transform active:scale-95 cursor-pointer"
              aria-label={isPlaying ? "Pause" : "Lecture"}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current translate-x-0.5" />
              )}
            </button>

            {/* Bouton Suivant */}
            <button
              onClick={onNext}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              disabled={!onNext}
              aria-label="Morceau suivant"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
          </div>

          {/* Timeline / Barre de progression */}
          <div className="w-full flex items-center gap-3 text-xs text-zinc-400">
            <span>{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-500 hover:accent-purple-400 transition-all"
            />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* 3. Contrôle du volume */}
        <div className="hidden md:flex items-center justify-end gap-3 w-1/4">
          <button
            onClick={toggleMute}
            className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label={isMuted ? "Activer le son" : "Couper le son"}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-5 h-5 text-rose-400" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            className="w-24 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-500 hover:accent-purple-400 transition-all"
          />
        </div>

      </div>
    </div>
  );
}