"use client";

import { useState } from "react";
import Link from "next/link";
import {ThemeToggle} from "@/components/theme/ThemeToggle";
import { usePathname } from "next/navigation";
import {
  Music2,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";

import { POLES } from "@/features/poles";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  function isActive(href: string) {
    return pathname === href ||
      pathname.startsWith(`${href}/`);
  }

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-800 bg-[#09090b]/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-20 max-w-[1600px] items-center justify-between gap-5 px-4">

        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="flex shrink-0 items-center gap-2.5"
        >
          <div className="rounded-xl bg-[#ff783e] p-2.5 text-zinc-950">
            <Music2 className="h-6 w-6" />
          </div>

          <div>
            <p className="text-sm font-black tracking-wide text-white">
              KÖDÖRÖ
            </p>
            <p className="text-[10px] font-bold tracking-[0.3em] text-[#ff783e]">
              MUSIC
            </p>
          </div>
        </Link>

        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-5 2xl:flex"
        >
          {POLES.map((pole) => (
            <Link
              key={pole.id}
              href={pole.href}
              aria-current={isActive(pole.href) ? "page" : undefined}
              className={`whitespace-nowrap text-xs font-medium transition hover:text-orange-400 ${
                isActive(pole.href)
                  ? "text-orange-400"
                  : "text-zinc-400"
              }`}
            >
              {pole.name}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle/>
          <Link
            href="/artist-studio"
            onClick={() => setMenuOpen(false)}
            className="hidden items-center gap-2 rounded-xl bg-[#ff783e] px-4 py-2.5 text-sm font-bold text-zinc-950 sm:flex"
          >
            Espace artiste
            <ArrowUpRight className="h-4 w-4" />
          </Link>

          <button
            type="button"
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            aria-controls="kodoro-mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
            className="rounded-xl border border-zinc-800 p-2.5 text-zinc-200 2xl:hidden"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="kodoro-mobile-menu"
          aria-label="Navigation des pôles"
          className="grid gap-2 border-t border-zinc-800 bg-[#09090b] p-4 sm:grid-cols-2 2xl:hidden"
        >
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="rounded-xl px-4 py-3 font-semibold hover:bg-zinc-900"
          >
            Accueil
          </Link>

          {POLES.map((pole) => (
            <Link
              key={pole.id}
              href={pole.href}
              aria-current={isActive(pole.href) ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
              className={`rounded-xl px-4 py-3 text-sm ${
                isActive(pole.href)
                  ? "bg-orange-500/10 text-orange-400"
                  : "text-zinc-300 hover:bg-zinc-900"
              }`}
            >
              {pole.name}
            </Link>
          ))}

          <Link
            href="/business/community"
            onClick={() => setMenuOpen(false)}
            className="rounded-xl px-4 py-3 text-sm text-violet-400 hover:bg-violet-500/10"
          >
            Community Hub — Démonstration
          </Link>
        </nav>
      )}
    </header>
  );
}
