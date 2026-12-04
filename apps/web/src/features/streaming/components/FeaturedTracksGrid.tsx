"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Play, Pause, Heart } from "lucide-react";

import type { Track } from "@/hooks/useAudioPlayer";
import { useAudio } from "@/context/AudioContext";

export function FeaturedTracksGrid({
  tracks,
}: {
  tracks: Track[];
}) {
  const audio = useAudio();
  const reduced = useReducedMotion();

  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-teal-400">
            Sélection musicale
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            Titres à découvrir
          </h2>
        </div>

        <p className="hidden text-xs text-zinc-500 md:block">
          Démo musicale immersive
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tracks.slice(0, 6).map((track, index) => {
          const selected = audio.currentTrack?.id === track.id;
          const playing = selected && audio.isPlaying;

          return (
            <motion.article
              key={track.id}
              initial={reduced ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: reduced ? 0 : 0.4,
                delay: reduced ? 0 : index * 0.05,
              }}
              whileHover={reduced ? undefined : { y: -5 }}
              className={`group overflow-hidden rounded-[26px] border transition ${
                selected
                  ? "border-orange-500/35 bg-orange-500/5"
                  : "border-white/5 bg-[#151517] hover:border-white/15 hover:bg-[#1b1b1f]"
              }`}
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <Image
                  src={track.coverUrl || "/default-cover.svg"}
                  alt={`Illustration de ${track.title}`}
                  fill
                  sizes="(max-width: 1280px) 50vw, 33vw"
                  className="object-cover transition duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />

                <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                  <span className="rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
                    {track.genre || "Musique"}
                  </span>

                  <button
                    type="button"
                    className="rounded-full border border-white/15 bg-black/35 p-2 text-white backdrop-blur"
                    disabled
                    title="Favoris disponibles dans le catalogue"
                    aria-label="Favoris disponibles dans le catalogue"
                  >
                    <Heart className="h-4 w-4" />
                  </button>
                </div>

                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-black text-white">
                      {track.title}
                    </p>
                    <p className="mt-1 truncate text-sm text-zinc-300">
                      {track.artist}
                    </p>
                  </div>

                  <motion.button
                    type="button"
                    onClick={() => {
                      if (selected) {
                        audio.togglePlay();
                      } else {
                        audio.playTrack(track);
                      }
                    }}
                    whileTap={reduced ? undefined : { scale: 0.92 }}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ff783e] text-black shadow-xl"
                    aria-label={playing ? `Pause ${track.title}` : `Lire ${track.title}`}
                  >
                    {playing ? (
                      <Pause className="h-5 w-5 fill-current" />
                    ) : (
                      <Play className="h-5 w-5 fill-current" />
                    )}
                  </motion.button>
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-zinc-400">
                    Découvrez ce titre de démonstration.
                  </p>

                  {playing && (
                    <div className="flex h-4 items-end gap-0.5" aria-hidden="true">
                      {[0, 1, 2, 3].map((bar) => (
                        <motion.span
                          key={bar}
                          className="w-0.5 rounded-full bg-orange-400"
                          animate={reduced ? undefined : { height: [4, 14, 7, 12, 4] }}
                          transition={{
                            duration: 0.8,
                            repeat: reduced ? 0 : Infinity,
                            delay: bar * 0.12,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
