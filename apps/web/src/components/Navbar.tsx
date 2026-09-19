import Link from "next/link";
import { Music, Sparkles, User, Search } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-violet-500/20">
            <Music className="w-5 h-5" />
          </div>
          <span className="bg-gradient-to-r from-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            Kodoro Music
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
          <Link href="/catalog" className="hover:text-zinc-100 transition">Catalogue</Link>
          <Link href="/search" className="hover:text-zinc-100 transition flex items-center gap-1.5">
            <Search className="w-4 h-4 text-violet-400" />
            <span>Recherche IA</span>
          </Link>
          <Link href="/marketing" className="hover:text-zinc-100 transition flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span>Marketing</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition shadow-md shadow-violet-600/20 flex items-center gap-2"
          >
            <User className="w-4 h-4" />
            <span>Espace Artiste</span>
          </Link>
        </div>
      </div>
    </header>
  );
}