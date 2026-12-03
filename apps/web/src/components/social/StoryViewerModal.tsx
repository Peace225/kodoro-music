"use client";

import { useState, useEffect } from "react";
import { X, Heart, Send, MoreHorizontal, Smile } from "lucide-react";

// Types pour définir la structure d'une Story
export interface Story {
  id: string;
  username: string;
  userAvatar: string;
  mediaUrl: string; // URL de l'image ou vidéo
  timeAgo: string;
}

interface StoryViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  stories: Story[];
  initialIndex?: number;
}

export function StoryViewerModal({ isOpen, onClose, stories, initialIndex = 0 }: StoryViewerModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Remettre à zéro quand la modale s'ouvre avec un nouvel index
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
      setProgress(0);
      setIsPaused(false);
    }
  }, [isOpen, initialIndex]);

  // Gestion de la progression automatique (ex: 5 secondes par story)
  useEffect(() => {
    if (!isOpen || isPaused) return;

    const DURATION = 5000; // 5 secondes
    const INTERVAL = 50; // Mise à jour toutes les 50ms
    const step = (INTERVAL / DURATION) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          handleNext();
          return 0;
        }
        return prev + step;
      });
    }, INTERVAL);

    return () => clearInterval(timer);
  }, [isOpen, isPaused, currentIndex]);

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose(); // Ferme la modale si c'est la dernière story
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    } else {
      setProgress(0); // Recommence la première story au début
    }
  };

  if (!isOpen || stories.length === 0) return null;

  const currentStory = stories[currentIndex];

  if (!currentStory) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-center items-center bg-black/95 backdrop-blur-md">
      {/* Conteneur principal de la Story (Format mobile centré sur Desktop) */}
      <div className="relative w-full h-full sm:w-[400px] sm:h-[85vh] sm:rounded-2xl bg-zinc-900 overflow-hidden flex flex-col">
        
        {/* IMAGE/VIDEO DE FOND */}
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${currentStory.mediaUrl})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />
        </div>

        {/* ZONES DE CLIC INVISIBLES (Navigation) */}
        <div className="absolute inset-0 z-10 flex">
          <div 
            className="w-1/3 h-full cursor-pointer" 
            onClick={handlePrev}
            onPointerDown={() => setIsPaused(true)}
            onPointerUp={() => setIsPaused(false)}
            onPointerLeave={() => setIsPaused(false)}
          />
          <div 
            className="w-2/3 h-full cursor-pointer" 
            onClick={handleNext}
            onPointerDown={() => setIsPaused(true)}
            onPointerUp={() => setIsPaused(false)}
            onPointerLeave={() => setIsPaused(false)}
          />
        </div>

        {/* HEADER : Barre de progression et Infos */}
        <div className="absolute top-0 left-0 right-0 z-20 p-4">
          {/* Barres de progression */}
          <div className="flex gap-1 mb-4">
            {stories.map((_, index) => (
              <div key={index} className="h-0.5 flex-1 bg-white/30 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-white rounded-full transition-all duration-75 ease-linear"
                  style={{ 
                    width: index === currentIndex ? `${progress}%` : 
                           index < currentIndex ? '100%' : '0%' 
                  }}
                />
              </div>
            ))}
          </div>

          {/* En-tête Utilisateur */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full border border-zinc-500 overflow-hidden">
                <img src={currentStory.userAvatar} alt="avatar" className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center gap-2 drop-shadow-md">
                <span className="font-semibold text-white text-sm">{currentStory.username}</span>
                <span className="text-zinc-300 text-xs">{currentStory.timeAgo}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="p-1 text-white hover:bg-white/20 rounded-full transition">
                <MoreHorizontal className="w-5 h-5" />
              </button>
              <button 
                onClick={onClose}
                className="p-1 text-white hover:bg-white/20 rounded-full transition"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        {/* FOOTER : Input de réponse et Réactions */}
        <div className="absolute bottom-0 left-0 right-0 z-20 p-4 flex items-center gap-3">
          <div className="flex-1 relative">
            <input 
              type="text" 
              placeholder="Répondre à cette story..." 
              className="w-full bg-black/40 border border-white/30 text-white text-sm rounded-full py-3 px-5 placeholder:text-zinc-300 focus:outline-none focus:border-white focus:bg-black/60 transition backdrop-blur-sm"
              onFocus={() => setIsPaused(true)}
              onBlur={() => setIsPaused(false)}
            />
          </div>
          
          <button className="p-3 text-white hover:bg-white/20 rounded-full transition cursor-pointer shrink-0">
            <Heart className="w-6 h-6" />
          </button>
          <button className="p-3 text-white hover:bg-white/20 rounded-full transition cursor-pointer shrink-0">
            <Send className="w-6 h-6" />
          </button>
        </div>

      </div>
    </div>
  );
}