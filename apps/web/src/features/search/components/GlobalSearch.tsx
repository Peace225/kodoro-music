"use client";

import {
  useState,
  useEffect,
  useRef,
} from "react";

import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";

import {
  Search,
  ArrowUpRight,
  X,
} from "lucide-react";

import { INITIAL_TRACKS } from "@/data/catalogData";
import { searchMusic } from "../services/musicSearch";

export function GlobalSearch() {
  const router = useRouter();
  const pathname = usePathname();

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState(false);

  const suggestions = query.trim()
    ? searchMusic(INITIAL_TRACKS, query).slice(0, 5)
    : [];

  const href = query.trim()
    ? `/search?q=${encodeURIComponent(query.trim())}`
    : "/search";

  useEffect(() => {
    setOpened(false);
  }, [pathname]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        inputRef.current?.focus();
        setOpened(true);
      }

      if (event.key === "Escape") {
        setOpened(false);
      }
    }

    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !wrapperRef.current?.contains(event.target)
      ) {
        setOpened(false);
      }
    }

    window.addEventListener("keydown", shortcut);
    window.addEventListener("pointerdown", outside);

    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("pointerdown", outside);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpened(false);
        }
      }}
      className="relative w-full min-w-0 max-w-[440px]"
    >

      <form
        role="search"
        onSubmit={event => {
          event.preventDefault();
          setOpened(false);
          router.push(href);
        }}
        className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#18181b] px-3 py-3 focus-within:border-orange-400"
      >

        <button
          type="submit"
          aria-label="Lancer la recherche"
          className="shrink-0 text-orange-400"
        >
          <Search size={18} />
        </button>

        <input
          ref={inputRef}
          aria-label="Recherche globale"
          value={query}
          maxLength={150}
          placeholder="Rechercher..."
          onFocus={() => setOpened(true)}
          onChange={event => {
            setQuery(event.target.value);
            setOpened(true);
          }}
          className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-zinc-400 sm:text-sm"
        />

        {query ? (
          <button
            type="button"
            aria-label="Effacer la recherche globale"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="shrink-0 text-zinc-400"
          >
            <X size={15} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-white/10 px-2 py-1 text-[10px] text-zinc-400 xl:block">
            ⌘ K
          </kbd>
        )}

      </form>

      {opened && (
        <section
          id="global-search-suggestions"
          aria-label="Suggestions musicales"
          className="absolute left-0 top-full z-50 mt-2 w-[min(85vw,440px)] sm:w-[min(75vw,440px)] max-h-[60dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#18181b] p-3 shadow-2xl"
        >

          <p className="px-2 py-2 text-[10px] font-bold uppercase tracking-widest text-orange-400">
            Suggestions musicales
          </p>

          {suggestions.map(({ track }) => (
            <Link
              key={track.id}
              href={`/catalog/${encodeURIComponent(track.id)}`}
              onClick={() => setOpened(false)}
              className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/5"
            >

              <Image
                src={track.coverUrl || "/default-cover.svg"}
                alt=""
                width={38}
                height={38}
                className="h-10 w-10 rounded-lg object-cover"
              />

              <span className="min-w-0 flex-1">

                <span className="block truncate text-sm font-bold">
                  {track.title}
                </span>

                <span className="block truncate text-xs text-zinc-400">
                  {track.artist}
                </span>

              </span>

              <ArrowUpRight size={14} />

            </Link>
          ))}

          {suggestions.length === 0 && (
            <p className="p-3 text-xs text-zinc-400">
              {query.trim()
                ? "Aucun titre correspondant."
                : "Saisissez un titre, un artiste ou un genre."}
            </p>
          )}

          <Link
            href={href}
            onClick={() => setOpened(false)}
            className="mt-2 flex items-center justify-between gap-3 border-t border-white/10 px-2 pt-4 text-xs font-bold text-orange-400"
          >
            Afficher tous les résultats
            <ArrowUpRight size={15} />
          </Link>

        </section>
      )}

    </div>
  );
}
