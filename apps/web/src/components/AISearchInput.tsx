"use client";

import { Search, Sparkles } from "lucide-react";

interface AISearchBarProps {
  value?: string;
  onChange?: (value: string) => void;
  onAISearch?: () => void;
}

export function AISearchBar({ value, onChange, onAISearch }: AISearchBarProps) {
  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <div className="flex items-center gap-2 rounded-2xl bg-zinc-900/60 border border-zinc-800 px-4 py-3 shadow-xl backdrop-blur-md focus-within:border-violet-500/50 transition">
        <Search className="w-5 h-5 text-zinc-400 shrink-0" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder="Rechercher par ambiance, genre ou description IA (ex: 'Morceau afrobeat entraînant')..."
          className="w-full bg-transparent text-zinc-100 placeholder-zinc-500 text-sm focus:outline-none"
        />
        <button
          type="button"
          onClick={onAISearch}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600/25 border border-violet-500/40 text-violet-300 text-xs font-semibold hover:bg-violet-600/40 transition shrink-0 shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>IA Search</span>
        </button>
      </div>
    </div>
  );
}