"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Play, Pause } from "lucide-react";

import type { Track } from "@/hooks/useAudioPlayer";
import { useAudio } from "@/context/AudioContext";

export function MusicCard({
  track,
  index = 0,
}: {
  track: Track;
  index?: number;
}) {
  const audio = useAudio();
  const reduceMotion = useReducedMotion();

  const selected =
    audio.currentTrack?.id === track.id;

  const playing = selected && audio.isPlaying;

  function toggle() {
    if (selected) {
      audio.togglePlay();
    } else {
      audio.playTrack(track);
    }
  }

  return (
    <motion.article
      layout={!reduceMotion}
      initial={
        reduceMotion
          ? false
          : { opacity: 0, y: 14 }
      }
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{
        duration: reduceMotion ? 0 : 0.3,
        delay: reduceMotion ? 0 : index * 0.04,
      }}
      whileHover={
        reduceMotion ? undefined : { y: -4 }
      }
      className={`group min-w-0 rounded-2xl border p-3 transition-colors ${
        selected
          ? "border-orange-500/40 bg-orange-500/5"
          : "border-white/5 bg-[#151517] hover:bg-[#202023]"
      }`}
    >
      <div className="relative aspect-square overflow-hidden rounded-xl">
        <Image
          src={track.coverUrl || "/default-cover.svg"}
          alt={`Illustration de ${track.title}`}
          fill
          sizes="(max-width: 640px) 50vw, 250px"
          className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-110"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

        <motion.button
          type="button"
          aria-label={
            playing
              ? `Mettre en pause ${track.title}`
              : `Écouter ${track.title}`
          }
          onClick={toggle}
          whileTap={
            reduceMotion ? undefined : { scale: 0.9 }
          }
          className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#ff783e] text-black shadow-xl"
        >
          {playing
            ? <Pause className="h-5 w-5 fill-current" />
            : <Play className="h-5 w-5 fill-current" />
          }
        </motion.button>
      </div>

      <h3 className="mt-3 truncate text-sm font-bold text-white">
        {track.title}
      </h3>

      <p className="mt-1 truncate text-xs text-zinc-400">
        {track.artist}
      </p>

      <p className="mt-2 truncate text-[10px] font-medium uppercase tracking-wide text-orange-400">
        {track.genre || "Musique"}
      </p>
    </motion.article>
  );
}
