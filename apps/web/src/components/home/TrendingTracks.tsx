"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Play, Pause, ArrowUpRight } from "lucide-react";

import type { Track } from "@/hooks/useAudioPlayer";
import { useAudio } from "@/context/AudioContext";

export function TrendingTracks({
  tracks,
}: {
  tracks: Track[];
}) {
  const audio = useAudio();
  const reduceMotion = useReducedMotion();

  return (
    <section>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">
            Sélection musicale
          </h2>

          <p className="mt-1 text-xs text-zinc-500">
            Catalogue de démonstration
          </p>
        </div>

        <Link
          href="/catalog"
          className="flex items-center gap-1 text-xs font-semibold text-orange-400"
        >
          Tout voir
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/5 bg-[#151517]">
        {tracks.map((track, index) => {
          const selected =
            audio.currentTrack?.id === track.id;

          const playing = selected && audio.isPlaying;

          return (
            <motion.div
              key={track.id}
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                delay: reduceMotion ? 0 : index * 0.04,
              }}
              className={`flex items-center gap-3 border-b border-white/5 px-3 py-3 last:border-0 sm:px-5 ${
                selected
                  ? "bg-orange-500/5"
                  : "hover:bg-white/5"
              }`}
            >
              <div className="flex w-6 shrink-0 items-center justify-center text-xs text-zinc-500">
                {playing ? (
                  <div
                    aria-label="En cours de lecture"
                    className="flex h-4 items-end gap-0.5"
                  >
                    {[0, 1, 2, 3].map((bar) => (
                      <motion.span
                        key={bar}
                        className="w-0.5 rounded-full bg-orange-400"
                        animate={{
                          height: reduceMotion
                            ? 10
                            : [5, 15, 8, 12, 5],
                        }}
                        transition={{
                          duration: 0.8,
                          repeat: reduceMotion ? 0 : Infinity,
                          delay: bar * 0.13,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  String(index + 1).padStart(2, "0")
                )}
              </div>

              <Image
                src={track.coverUrl || "/default-cover.svg"}
                alt=""
                width={46}
                height={46}
                className="h-[46px] w-[46px] shrink-0 rounded-lg object-cover"
              />

              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-semibold ${
                  selected ? "text-orange-400" : "text-white"
                }`}>
                  {track.title}
                </p>

                <p className="mt-1 truncate text-xs text-zinc-500">
                  {track.artist}
                </p>
              </div>

              <span className="hidden text-xs text-zinc-500 xl:block">
                {track.genre}
              </span>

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
                className="rounded-full p-3 text-orange-400 transition hover:bg-orange-500/10"
              >
                {playing
                  ? <Pause className="h-4 w-4 fill-current" />
                  : <Play className="h-4 w-4 fill-current" />
                }
              </button>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
