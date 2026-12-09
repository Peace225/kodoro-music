"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { AudioLines, Play, Pause, ArrowUpRight, Disc3 } from "lucide-react";

import type { Track } from "@/hooks/useAudioPlayer";
import { useAudio } from "@/context/AudioContext";
import { STREAMING_MOODS } from "../data/streamingShowcase";

export function StreamingExperience({
  tracks,
  selectedGenre,
  onSelectGenre,
}: {
  tracks: Track[];
  selectedGenre: string;
  onSelectGenre: (value: string) => void;
}) {
  const reduced = useReducedMotion();
  const audio = useAudio();

  return (
    <section className="grid gap-6 xl:grid-cols-[1.1fr_0.75fr]">
      <div className="rounded-[30px] border border-white/5 bg-[#151517] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-orange-400">
              Listening Flow
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight">
              Écoute immersive
            </h2>
          </div>

          <Link
            href="/catalog"
            className="inline-flex items-center gap-2 text-sm font-semibold text-orange-400"
          >
            Voir le catalogue
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onSelectGenre("Tous")}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              selectedGenre === "Tous"
                ? "bg-[#ff783e] text-black"
                : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            Tous
          </button>

          {STREAMING_MOODS.map((mood) => (
            <button
              key={mood}
              type="button"
              onClick={() => onSelectGenre(mood)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                selectedGenre === mood
                  ? "bg-[#ff783e] text-black"
                  : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {mood}
            </button>
          ))}
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-white/5">
          {tracks.slice(0, 6).map((track, index) => {
            const selected = audio.currentTrack?.id === track.id;
            const playing = selected && audio.isPlaying;

            return (
              <motion.div
                key={track.id}
                initial={reduced ? false : { opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{
                  duration: reduced ? 0 : 0.25,
                  delay: reduced ? 0 : index * 0.04,
                }}
                className={`flex items-center gap-3 border-b border-white/5 px-4 py-4 last:border-0 ${
                  selected ? "bg-orange-500/5" : "hover:bg-white/5"
                }`}
              >
                <div className="flex w-6 justify-center text-xs text-zinc-500">
                  {String(index + 1).padStart(2, "0")}
                </div>

                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-semibold ${selected ? "text-orange-400" : "text-white"}`}>
                    {track.title}
                  </p>
                  <p className="mt-1 truncate text-xs text-zinc-500">
                    {track.artist} · {track.genre || "Musique"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (selected) {
                      audio.togglePlay();
                    } else {
                      audio.playTrack(track);
                    }
                  }}
                  className="rounded-full p-3 text-orange-400 transition hover:bg-orange-500/10"
                  aria-label={playing ? `Pause ${track.title}` : `Lire ${track.title}`}
                >
                  {playing ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>

      <div className="space-y-6">
        <div className="overflow-hidden rounded-[30px] border border-white/5 bg-gradient-to-br from-[#171719] to-[#1d130e] p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-orange-500/10 p-3 text-orange-400">
              <AudioLines className="h-6 w-6" />
            </div>

            <div>
              <p className="text-sm font-bold">Audio Motion</p>
              <p className="text-xs text-zinc-500">
                Ambiance musicale dynamique
              </p>
            </div>
          </div>

          <div className="mt-8 flex h-32 items-end gap-2">
            {[24, 45, 33, 60, 52, 70, 44, 76, 58, 84, 63, 95].map((value, index) => (
              <motion.div
                key={index}
                initial={reduced ? false : { height: 0 }}
                whileInView={{ height: `${value}%` }}
                viewport={{ once: true }}
                transition={{
                  duration: reduced ? 0 : 0.7,
                  delay: reduced ? 0 : index * 0.03,
                }}
                className="flex-1 rounded-t-md bg-gradient-to-t from-orange-700/30 to-[#ff783e]"
              />
            ))}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-400">
            Une expérience de streaming plus vivante, plus artistique et plus immersive.
          </p>
        </div>

        <div className="rounded-[30px] border border-white/5 bg-[#151517] p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-teal-500/10 p-3 text-teal-400">
              <Disc3 className="h-6 w-6" />
            </div>

            <div>
              <p className="text-sm font-bold">Editorial Curation</p>
              <p className="text-xs text-zinc-500">
                Sélections et découverte
              </p>
            </div>
          </div>

          <ul className="mt-5 space-y-3 text-sm text-zinc-300">
            <li>• Hero premium avec slides musicaux</li>
            <li>• Cartes animées avec lecture directe</li>
            <li>• Filtres de genres dynamiques</li>
            <li>• Expérience visuelle plus commerciale</li>
          </ul>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Retour à l’accueil
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
