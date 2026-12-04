"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  Play,
  Pause,
  TrendingUp,
  Clock3,
  ArrowUpRight,
} from "lucide-react";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import { useAudio } from "@/context/AudioContext";
import type { Track } from "@/hooks/useAudioPlayer";

import {
  getEditorialChart,
  formatTrackDuration,
  type ChartMode,
} from "../services/chartService";

interface MusicChartsProps {
  tracks: readonly Track[];
  limit?: number;
}

export function MusicCharts({
  tracks,
  limit = 10,
}: MusicChartsProps) {
  const audio = useAudio();
  const reduced = useReducedMotion();

  const [mode, setMode] =
    useState<ChartMode>("tracks");

  const entries = useMemo(
    () => getEditorialChart(tracks, mode, limit),
    [tracks, mode, limit]
  );

  return (
    <section aria-label="Classements musicaux">

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">

        <div>

          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-orange-400">
            <TrendingUp size={16} />
            Classements Ködörö
          </p>

          <h2 className="mt-2 text-2xl font-black">
            La sélection du moment
          </h2>

          <p className="mt-2 text-xs text-zinc-400">
            Classement éditorial de démonstration
          </p>

        </div>

        <div className="flex rounded-full border border-white/10 bg-[#18181b] p-1">

          {([
            ["tracks", "Morceaux"],
            ["artists", "Artistes"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                mode === value
                  ? "bg-[#ff783e] text-black"
                  : "text-zinc-300 hover:bg-white/5"
              }`}
            >
              {label}
            </button>
          ))}

        </div>

      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151517]">

        <div className="flex items-center gap-3 border-b border-white/10 bg-white/[0.02] px-3 py-3 text-[10px] font-bold uppercase tracking-wider text-zinc-400 sm:px-5">

          <span className="w-7 shrink-0 text-center">
            #
          </span>

          <span className="flex-1">
            {mode === "tracks" ? "Titre" : "Artiste"}
          </span>

          {mode === "tracks" && (
            <span className="hidden w-12 items-center justify-center sm:flex">
              <Clock3 size={15} aria-label="Durée" />
            </span>
          )}

          <span className="w-10 shrink-0 text-center">
            Lecture
          </span>

        </div>

        <AnimatePresence mode="wait" initial={false}>

          <motion.div
            key={mode}
            initial={reduced ? false : {
              opacity: 0,
              y: 7,
            }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reduced ? 0 : 0.2,
            }}
          >

            {entries.map(({ position, track }) => {
              const selected =
                audio.currentTrack?.id === track.id;

              const playing =
                selected && audio.isPlaying;

              const duration = selected
                ? audio.duration || track.duration
                : track.duration;

              return (
                <div
                  key={track.id}
                  className={`flex min-w-0 items-center gap-3 border-b border-white/5 p-3 last:border-0 sm:px-5 ${
                    selected
                      ? "bg-orange-500/5"
                      : "hover:bg-white/5"
                  }`}
                >

                  <span className={`w-7 shrink-0 text-center text-base font-black tabular-nums ${
                    position <= 3
                      ? "text-orange-400"
                      : "text-zinc-400"
                  }`}>
                    {String(position).padStart(2, "0")}
                  </span>

                  <Image
                    src={track.coverUrl || "/default-cover.svg"}
                    alt=""
                    width={46}
                    height={46}
                    className={`h-[46px] w-[46px] shrink-0 object-cover ${
                      mode === "artists"
                        ? "rounded-full"
                        : "rounded-lg"
                    }`}
                  />

                  <div className="min-w-0 flex-1">

                    <Link
                      href={
                        mode === "tracks"
                          ? `/catalog/${encodeURIComponent(track.id)}`
                          : `/search?q=${encodeURIComponent(track.artist)}`
                      }
                      className={`block truncate text-sm font-bold hover:text-orange-400 ${
                        selected ? "text-orange-400" : ""
                      }`}
                    >
                      {mode === "tracks"
                        ? track.title
                        : track.artist}
                    </Link>

                    <p className="mt-1 truncate text-xs text-zinc-400">
                      {mode === "tracks"
                        ? track.artist
                        : track.genre || "Musique"}
                    </p>

                    {mode === "tracks" && (
                      <p className="mt-1 truncate text-[11px] text-zinc-400 sm:hidden">
                        {formatTrackDuration(duration)}
                      </p>
                    )}

                  </div>

                  {mode === "tracks" && (
                    <span
                      title="Durée du morceau"
                      className="hidden w-12 text-center text-xs tabular-nums text-zinc-400 sm:block"
                    >
                      {formatTrackDuration(duration)}
                    </span>
                  )}

                  <button
                    type="button"
                    aria-label={
                      playing
                        ? `Pause ${track.title}`
                        : `Écouter ${track.title}`
                    }
                    onClick={() => {
                      if (selected) {
                        audio.togglePlay();
                      } else {
                        audio.playTrack(track);
                      }
                    }}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-500/10 text-orange-400 transition hover:bg-[#ff783e] hover:text-black"
                  >
                    {playing
                      ? <Pause size={17} fill="currentColor" />
                      : <Play size={17} fill="currentColor" />}
                  </button>

                </div>
              );
            })}

            {entries.length === 0 && (
              <p className="p-8 text-center text-sm text-zinc-400">
                Aucun titre dans cette sélection.
              </p>
            )}

          </motion.div>

        </AnimatePresence>

      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

        <p className="max-w-lg text-[11px] leading-relaxed text-zinc-400">
          Ordre éditorial provisoire.
          Les classements statistiques seront disponibles
          après intégration des données d&apos;écoute vérifiées.
        </p>

        <Link
          href="/catalog"
          className="inline-flex items-center gap-1 text-xs font-bold text-orange-400"
        >
          Voir le catalogue
          <ArrowUpRight size={14} />
        </Link>

      </div>

    </section>
  );
}
