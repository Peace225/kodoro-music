import { Play, Heart } from "lucide-react";

interface TrackProps {
  title: string;
  artist: string;
  coverUrl?: string;
  duration: string;
}

export function MusicTrackCard({ title, artist, coverUrl, duration }: TrackProps) {
  return (
    <div className="group relative rounded-2xl bg-zinc-900/40 border border-zinc-800/80 p-4 hover:border-violet-500/50 transition duration-300 flex items-center gap-4">
      <div className="relative w-16 h-16 rounded-xl bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
        {coverUrl ? (
          <img src={coverUrl} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
        ) : (
          <div className="text-zinc-600 font-bold text-lg">KM</div>
        )}
        <button className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
          <Play className="w-6 h-6 fill-white" />
        </button>
      </div>

      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-zinc-100 truncate group-hover:text-violet-400 transition">{title}</h4>
        <p className="text-sm text-zinc-400 truncate">{artist}</p>
      </div>

      <div className="flex items-center gap-2 text-zinc-400">
        <span className="text-xs">{duration}</span>
        <button className="p-2 hover:text-violet-400 transition">
          <Heart className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}