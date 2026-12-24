"use client";

import Link from "next/link";
import {CartHeaderLink} from "@/features/library/components/LocalCartControls";
import {ThemeToggle} from "@/components/theme/ThemeToggle";
import ListenerAccountMenu from "@/features/auth/components/ListenerAccountMenu";

import {
  Menu,
  UserRound,
} from "lucide-react";

import {
  GlobalSearch,
} from "@/features/search/components/GlobalSearch";

export function Topbar({
  onMenu,
}: {
  onMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 grid min-h-[76px] grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-b border-white/5 bg-[#09090b]/95 px-3 py-3 backdrop-blur-xl sm:flex sm:px-4 lg:px-6">

      <button
        type="button"
        onClick={onMenu}
        aria-label="Ouvrir la navigation"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-zinc-800 lg:hidden"
      >
        <Menu size={21} />
      </button>

      <div className="order-3 col-span-2 min-w-0 sm:order-none sm:flex-1">

        <GlobalSearch />

      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 sm:flex-nowrap sm:gap-3 sm:shrink-0">

        <ThemeToggle/>
        <CartHeaderLink/>
        <ListenerAccountMenu>
<Link
          href="/login"
          className="text-xs font-medium text-zinc-300 hover:text-white sm:text-sm"
        >
          Connexion
        </Link>

        <Link
          href="/register"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#ff783e] px-3 py-3 text-xs font-bold text-black sm:px-5"
        >
          <UserRound className="hidden h-4 w-4 sm:block" />

          Inscription
        </Link>
        </ListenerAccountMenu>

      </div>

    </header>
  );
}
