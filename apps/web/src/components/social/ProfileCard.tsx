"use client";

import { SocialImage } from "@/components/shared/SocialImage";
import { useState, useRef } from "react";
import { Sparkles, Camera } from "lucide-react";

interface ProfileCardProps {
  name?: string;
  handle?: string;
  avatarText?: string;
  followers?: string;
  projects?: string;
  aiScore?: string;
  isVerified?: boolean;
}

export function ProfileCard({
  name = "Ködörö All-Stars",
  handle = "@kodoro_official",
  avatarText = "KM",
  followers = "24.5k",
  projects = "1.2k",
  aiScore = "98%",
  isVerified = true,
}: ProfileCardProps) {
  const [avatarImage, setAvatarImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const imageUrl = URL.createObjectURL(file);
      setAvatarImage(imageUrl);
    }
  };

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-5 shadow-xl relative overflow-hidden">
      <div className="h-16 bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 absolute top-0 left-0 right-0 -z-0 opacity-80" />
      <div className="relative z-10 pt-4 flex flex-col items-center text-center">
        
        {/* Avatar interactif avec bouton de modification au survol */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="relative group cursor-pointer mb-3"
          title="Modifier la photo de profil"
        >
          <div className="w-20 h-20 rounded-2xl bg-zinc-900 p-1 ring-4 ring-zinc-950 shadow-xl overflow-hidden">
            {avatarImage ? (
              <SocialImage width={80} height={80} src={avatarImage} alt={name} className="w-full h-full object-cover rounded-xl" />
            ) : (
              <div className="w-full h-full bg-violet-600 rounded-xl flex items-center justify-center font-extrabold text-2xl text-white">
                {avatarText}
              </div>
            )}
          </div>
          {/* Overlay au survol */}
          <div className="absolute inset-0 bg-black/60 rounded-2xl opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center text-white text-[10px] font-semibold gap-0.5">
            <Camera className="w-4 h-4 text-violet-400" />
            <span>Modifier</span>
          </div>
        </div>

        {/* Input file caché */}
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          onChange={handleImageChange}
          className="hidden"
        />

        <h3 className="font-bold text-lg text-zinc-100">{name}</h3>
        <p className="text-xs text-violet-400 font-medium">{handle}</p>

        {isVerified && (
          <div className="flex items-center gap-1 mt-2 px-2.5 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-semibold">
            <Sparkles className="w-3 h-3" /> Artiste Vérifié
          </div>
        )}

        <div className="grid grid-cols-3 w-full gap-2 mt-5 pt-4 border-t border-zinc-800/80 text-center">
          <div>
            <span className="block text-sm font-bold text-zinc-100">{followers}</span>
            <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Abonnés</span>
          </div>
          <div>
            <span className="block text-sm font-bold text-zinc-100">{projects}</span>
            <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Projets</span>
          </div>
          <div>
            <span className="block text-sm font-bold text-zinc-100">{aiScore}</span>
            <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Score IA</span>
          </div>
        </div>
      </div>
    </div>
  );
}