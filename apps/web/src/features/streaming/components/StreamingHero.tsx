"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  motion,
  AnimatePresence,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";

import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Headphones,
  ArrowUpRight,
} from "lucide-react";

import { useAudio } from "@/context/AudioContext";
import { INITIAL_TRACKS } from "@/data/catalogData";
import { STREAMING_SLIDES, STREAMING_STATS } from "../data/streamingShowcase";

export function StreamingHero() {
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);

  const reduced = useReducedMotion();
  const audio = useAudio();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const smoothX = useSpring(pointerX, { stiffness: 70, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 70, damping: 22 });

  const imageX = useTransform(smoothX, [-1, 1], [-18, 18]);
  const imageY = useTransform(smoothY, [-1, 1], [-12, 12]);

  const slide = STREAMING_SLIDES[active] ?? STREAMING_SLIDES[0];
  if (!slide) return null;

  const track = INITIAL_TRACKS[slide.trackIndex] ?? INITIAL_TRACKS[0];
  if (!track) return null;

  const isPlaying =
    audio.currentTrack?.id === track.id && audio.isPlaying;

  function navigate(step: number) {
    setDirection(step);
    setActive((value) => (value + step + STREAMING_SLIDES.length) % STREAMING_SLIDES.length);
  }

  function toggleTrack() {
    if (!track) return;

    if (audio.currentTrack?.id === track.id) {
      audio.togglePlay();
    } else {
      audio.playTrack(track);
    }
  }

  return (
    <section
      onMouseMove={(event) => {
        if (reduced) return;

        const rect = event.currentTarget.getBoundingClientRect();

        pointerX.set(((event.clientX - rect.left) / rect.width) * 2 - 1);
        pointerY.set(((event.clientY - rect.top) / rect.height) * 2 - 1);
      }}
      onMouseLeave={() => {
        pointerX.set(0);
        pointerY.set(0);
      }}
      className="relative isolate overflow-hidden rounded-[34px] border border-white/10 bg-[#121214]"
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={slide.id}
          initial={{
            opacity: 0,
            scale: reduced ? 1 : 1.06,
          }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduced ? 0 : 0.75,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="absolute inset-0"
        >
          <motion.div
            style={{
              x: reduced ? 0 : imageX,
              y: reduced ? 0 : imageY,
            }}
            className="absolute -inset-6"
          >
            <Image
              src={slide.image}
              alt=""
              fill
              priority={active === 0}
              sizes="(max-width: 1280px) 100vw, 1200px"
              className="object-cover object-center"
            />
          </motion.div>

          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-black/15" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/10" />
        </motion.div>
      </AnimatePresence>

      <motion.div
        aria-hidden="true"
        style={{
          x: reduced ? 0 : imageX,
          y: reduced ? 0 : imageY,
        }}
        className="pointer-events-none absolute -right-24 top-8 h-72 w-72 rounded-full bg-orange-500/20 blur-[120px]"
      />

      <div className="relative z-10 px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="grid gap-8 xl:grid-cols-[1.15fr_0.55fr] xl:items-end">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/20 bg-orange-500/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.25em] text-orange-300">
              <Headphones className="h-4 w-4" />
              {slide.eyebrow}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={slide.id}
                initial={{
                  opacity: 0,
                  x: reduced ? 0 : direction * 20,
                }}
                animate={{ opacity: 1, x: 0 }}
                exit={{
                  opacity: 0,
                  x: reduced ? 0 : direction * -16,
                }}
                transition={{ duration: reduced ? 0 : 0.35 }}
                className="mt-6"
              >
                <h1 className="max-w-3xl text-4xl font-black leading-[1.02] tracking-tight text-white sm:text-5xl xl:text-6xl">
                  {slide.title}
                </h1>

                <p className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                  {slide.description}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-8 flex flex-wrap gap-3">
              <motion.button
                type="button"
                onClick={toggleTrack}
                whileHover={reduced ? undefined : { scale: 1.03 }}
                whileTap={reduced ? undefined : { scale: 0.97 }}
                className="inline-flex items-center gap-3 rounded-full bg-[#ff783e] px-6 py-4 text-sm font-bold text-black shadow-[0_0_35px_rgba(255,120,62,0.25)]"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
                {isPlaying ? "Mettre en pause" : "Écouter maintenant"}
              </motion.button>

              <Link
                href="/catalog"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Ouvrir le catalogue
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 flex items-center gap-2">
              {STREAMING_SLIDES.map((item, index) => (
                <motion.button
                  key={item.id}
                  type="button"
                  aria-label={`Slide ${index + 1}`}
                  onClick={() => {
                    setDirection(index >= active ? 1 : -1);
                    setActive(index);
                  }}
                  animate={{
                    width: active === index ? 30 : 8,
                    opacity: active === index ? 1 : 0.45,
                  }}
                  transition={{ duration: reduced ? 0 : 0.25 }}
                  className="h-2 rounded-full bg-white"
                />
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            <div className="rounded-[28px] border border-white/10 bg-black/35 p-5 backdrop-blur-xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-orange-300">
                En lecture
              </p>

              <div className="mt-4 flex items-center gap-4">
                <div className="relative h-20 w-20 overflow-hidden rounded-2xl">
                  <Image
                    src={track.coverUrl || "/default-cover.svg"}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-white">
                    {track.title}
                  </p>
                  <p className="mt-1 truncate text-sm text-zinc-300">
                    {track.artist}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-wide text-orange-300">
                    {track.genre || "Musique"}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {STREAMING_STATS.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-black/35 p-4 backdrop-blur-xl"
                >
                  <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                    {item.label}
                  </p>
                  <p className="mt-2 text-xl font-black text-white">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                aria-label="Précédent"
                onClick={() => navigate(-1)}
                className="rounded-full border border-white/15 bg-black/35 p-3 text-white backdrop-blur-xl hover:bg-white/15"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Suivant"
                onClick={() => navigate(1)}
                className="rounded-full border border-white/15 bg-black/35 p-3 text-white backdrop-blur-xl hover:bg-white/15"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
