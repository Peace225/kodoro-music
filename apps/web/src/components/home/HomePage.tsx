"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import {
  motion,
  AnimatePresence,
  LayoutGroup,
  useReducedMotion,
} from "framer-motion";

import { ArrowUpRight } from "lucide-react";

import {
  INITIAL_TRACKS,
  CATALOG_GENRES,
} from "@/data/catalogData";

import { POLES } from "@/features/poles";
import { PoleIcon } from "@/components/shared/PoleIcon";

import { CinematicHero } from "./CinematicHero";
import { MusicCard } from "./MusicCard";
import { MusicDiscovery } from "@/features/discovery/components/MusicDiscovery";

export function HomePage() {
  const [genre, setGenre] = useState<string>("Tous");
  const reduceMotion = useReducedMotion();

  const tracks = useMemo(() => {
    if (genre === "Tous") return INITIAL_TRACKS;

    return INITIAL_TRACKS.filter(
      (track) => track.genre === genre
    );
  }, [genre]);

  return (
    <main className="min-w-0 space-y-8 px-4 py-5 sm:px-6">

      {/* FILTRES DE GENRES */}

      <LayoutGroup id="home-genres">
        <div className="flex flex-wrap gap-2">
          {CATALOG_GENRES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={genre === item}
              onClick={() => setGenre(item)}
              className="relative isolate whitespace-nowrap rounded-full border border-white/5 px-4 py-2 text-xs font-semibold"
            >
              {genre === item && (
                <motion.span
                  layoutId={
                    reduceMotion
                      ? undefined
                      : "active-genre"
                  }
                  className="absolute inset-0 -z-10 rounded-full bg-[#ff783e]"
                  transition={{
                    type: "spring",
                    stiffness: 400,
                    damping: 35,
                  }}
                />
              )}

              <span className={
                genre === item
                  ? "text-black"
                  : "text-zinc-400"
              }>
                {item}
              </span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      {/* BANNIERE CINEMATIQUE */}

      <CinematicHero />

      {/* DECOUVERTE MUSICALE */}

      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-400">
              Explorez la musique
            </p>

            <h2 className="mt-1 text-xl font-bold sm:text-2xl">
              {genre === "Tous"
                ? "Découvertes musicales"
                : genre}
            </h2>
          </div>

          <Link
            href="/catalog"
            className="flex items-center gap-1 text-xs font-semibold text-zinc-400 hover:text-orange-400"
          >
            Tout voir
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <motion.div
          layout={!reduceMotion}
          className="grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          <AnimatePresence mode="popLayout">
            {tracks.slice(0, 4).map((track, index) => (
              <motion.div
                key={track.id}
                layout={!reduceMotion}
                exit={{ opacity: 0 }}
              >
                <MusicCard
                  track={track}
                  index={index}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {tracks.length === 0 && (
          <p className="rounded-xl bg-zinc-900 p-6 text-sm text-zinc-400">
            Aucun titre dans cette sélection.
          </p>
        )}

        <p className="mt-3 text-[11px] text-zinc-500">
          Titres et illustrations de démonstration.
        </p>
      </section>

      {/* TITRES MUSICAUX */}

      <MusicDiscovery />

      {/* SEPT POLES */}

      <section className="border-t border-white/5 pt-8">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-400">
          Notre écosystème
        </p>

        <h2 className="mt-2 text-2xl font-black tracking-tight">
          Sept pôles. Une ambition.
        </h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {POLES.map((pole, index) => (
            <motion.div
              key={pole.id}
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 15 }
              }
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: reduceMotion ? 0 : 0.35,
                delay: reduceMotion
                  ? 0
                  : index % 2 * 0.07,
              }}
            >
              <Link
                href={pole.href}
                className="group flex h-full items-start gap-4 rounded-2xl border border-white/5 bg-[#151517] p-5 transition hover:border-orange-500/30 hover:bg-[#202023]"
              >
                <div className="shrink-0 rounded-xl bg-orange-500/10 p-3 text-orange-400">
                  <PoleIcon
                    id={pole.id}
                    className="h-5 w-5"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">
                    {pole.name}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {pole.description}
                  </p>
                </div>

                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-orange-400" />
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ESPACE PROFESSIONNEL */}

      <section className="relative overflow-hidden rounded-2xl border border-violet-500/15 bg-gradient-to-r from-violet-950/50 to-zinc-900 p-7">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-400">
          Music Business
        </p>

        <h2 className="mt-3 text-2xl font-bold">
          Connectez vos talents.
        </h2>

        <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-400">
          Découvrez un espace de collaboration dédié
          aux professionnels de la musique.
        </p>

        <Link
          href="/business/community"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-3 text-sm font-bold text-white"
        >
          Community Hub
          <ArrowUpRight className="h-4 w-4" />
        </Link>

        <p className="mt-3 text-xs text-zinc-500">
          Aperçu de démonstration
        </p>
      </section>


    </main>
  );
}
