"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Music2,
  House,
  Search,
  Compass,
  Disc3,
  Heart,
  Library,
  ListMusic,
  Users,
  History,
  X,
} from "lucide-react";

import { POLES } from "@/features/poles";
import { PoleIcon } from "@/components/shared/PoleIcon";

const navigation = [
  { label: "Accueil", href: "/", icon: House },
  { label: "Recherche", href: "/search", icon: Search },
  { label: "Découvrir", href: "/streaming", icon: Compass },
  { label: "Catalogue", href: "/catalog", icon: Disc3 },
];

const library = [
  { label: "Mes favoris", href: "/library/favorites", icon: Heart },
  { label: "Mes achats", href: "/library/purchases", icon: Library },
  { label: "Mes playlists", href: "/library/playlists", icon: ListMusic },
  { label: "Écoutés récemment", href: "/library/history", icon: History },
];

export function PlatformSidebar({
  onNavigate,
  onClose,
}: {
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const pathname = usePathname();

  function linkClass(href: string) {
    const active = pathname === href;

    return `flex items-center gap-3 rounded-xl px-3 py-2
      text-[13px] font-medium transition ${
        active
          ? "bg-orange-500/10 text-[#ff783e]"
          : "text-zinc-400 hover:bg-white/5 hover:text-white"
      }`;
  }

  return (
    <aside className="flex h-full flex-col overflow-y-auto border-r border-white/5 bg-[#121214] px-3 py-4">

      <div className="mb-5 flex items-center justify-between">
        <Link href="/" onClick={onNavigate}
          className="flex items-center gap-3">
          <div className="rounded-xl bg-[#ff783e] p-2.5 text-black">
            <Music2 className="h-6 w-6" />
          </div>

          <div>
            <p className="text-lg font-black leading-none">
              KÖDÖRÖ
            </p>
            <p className="mt-1 text-[10px] font-bold tracking-[0.3em] text-[#ff783e]">
              MUSIC
            </p>
          </div>
        </Link>

        {onClose && (
          <button type="button"
            aria-label="Fermer le menu"
            onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Navigation musicale"
        className="space-y-0.5">
        {navigation.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={pathname === href ? "page" : undefined}
            className={linkClass(href)}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="my-4 border-t border-white/5" />

      <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
        Les sept pôles d’innovation
      </p>

      <nav aria-label="Les sept pôles" className="space-y-0.5">
        {POLES.map((pole) => (
          <Link
            key={pole.id}
            href={pole.href}
            onClick={onNavigate}
            aria-current={pathname === pole.href ? "page" : undefined}
            className={linkClass(pole.href)}
          >
            <PoleIcon id={pole.id}
              className="h-[18px] w-[18px] shrink-0" />
            {pole.name}
          </Link>
        ))}

      </nav>

      <div className="my-4 border-t border-white/5" />

      <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
        Communauté professionnelle
      </p>

      <nav aria-label="Communauté professionnelle">
        <Link href="/business/community"
          onClick={onNavigate}
          className={linkClass("/business/community")}>
          <Users className="h-[18px] w-[18px]" />
          Communauté musicale
        </Link>
      </nav>

      <div className="my-4 border-t border-white/5" />

      <Link
        href="/library"
        onClick={onNavigate}
        className={linkClass("/library")}
      >
        <Library className="h-[18px] w-[18px]" />
        Ma bibliothèque
      </Link>

      <nav aria-label="Ma bibliothèque" className="ml-3 space-y-1">
        {library.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={pathname === href ? "page" : undefined}
            className={linkClass(href)}
          >
            <Icon className="h-[18px] w-[18px]" />
            {label}
          </Link>
        ))}
      </nav>

    </aside>
  );
}
