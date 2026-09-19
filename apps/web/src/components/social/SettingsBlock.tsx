"use client";

import { useState } from "react";
import Link from "next/link";
import { Settings, Bell, Globe, Volume2, ChevronRight } from "lucide-react";

export function SettingsBlock() {
  const [notifications, setNotifications] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  const [soundEffects, setSoundEffects] = useState(true);

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4 shadow-xl space-y-3">
      {/* HEADER */}
      <div className="flex items-center justify-between px-1">
        <h3 className="font-bold text-sm text-zinc-100 flex items-center gap-2">
          <Settings className="w-4 h-4 text-violet-400" /> Paramètres rapides
        </h3>
        <Link
          href="/settings"
          className="text-[10px] text-violet-400 hover:underline font-medium flex items-center gap-0.5"
        >
          Tout voir <ChevronRight className="w-3 h-3" />
        </Link>
      </div>

      {/* OPTIONS INTERACTIVES */}
      <div className="space-y-2">
        {/* Notifications */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/50 border border-zinc-800/60">
          <div className="flex items-center gap-2.5">
            <Bell className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs text-zinc-200 font-medium">Notifications</span>
          </div>
          <button
            type="button"
            onClick={() => setNotifications(!notifications)}
            className={`w-8 h-4.5 rounded-full transition-colors relative p-0.5 cursor-pointer ${
              notifications ? "bg-violet-600" : "bg-zinc-800"
            }`}
          >
            <div
              className={`w-3.5 h-3.5 rounded-full bg-white transition-transform shadow-sm ${
                notifications ? "translate-x-3.5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Profil public */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/50 border border-zinc-800/60">
          <div className="flex items-center gap-2.5">
            <Globe className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs text-zinc-200 font-medium">Profil public</span>
          </div>
          <button
            type="button"
            onClick={() => setIsPublic(!isPublic)}
            className={`w-8 h-4.5 rounded-full transition-colors relative p-0.5 cursor-pointer ${
              isPublic ? "bg-violet-600" : "bg-zinc-800"
            }`}
          >
            <div
              className={`w-3.5 h-3.5 rounded-full bg-white transition-transform shadow-sm ${
                isPublic ? "translate-x-3.5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Mode Audio / Sons */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/50 border border-zinc-800/60">
          <div className="flex items-center gap-2.5">
            <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs text-zinc-200 font-medium">Lecteur audio actif</span>
          </div>
          <button
            type="button"
            onClick={() => setSoundEffects(!soundEffects)}
            className={`w-8 h-4.5 rounded-full transition-colors relative p-0.5 cursor-pointer ${
              soundEffects ? "bg-violet-600" : "bg-zinc-800"
            }`}
          >
            <div
              className={`w-3.5 h-3.5 rounded-full bg-white transition-transform shadow-sm ${
                soundEffects ? "translate-x-3.5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}