"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";

import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";

import { INITIAL_TRACKS } from "@/data/catalogData";
import { useAudio } from "@/context/AudioContext";

const slides = [
  {
    eyebrow: "KÖDÖRÖ SPOTLIGHT",
    title: "Le son de nos racines.",
    description:
      "Explorez les sonorités et les rythmes de l’Afrique centrale.",
    trackIndex: 0,
    accent: "#ff783e",
  },
  {
    eyebrow: "RUMBA EXPERIENCE",
    title: "Vibrez au rythme de Bangui.",
    description:
      "Un voyage musical entre tradition et modernité.",
    trackIndex: 1,
    accent: "#f5b85c",
  },
  {
    eyebrow: "AFRICAN SOUL",
    title: "Des voix sans frontières.",
    description:
      "Découvrez un univers musical riche en émotions.",
    trackIndex: 2,
    accent: "#16c9b5",
  },
];

export function CinematicHero() {
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);

  const reduceMotion = useReducedMotion();
  const audio = useAudio();

  const mouseX = useMotionValue(0);
  const springX = useSpring(mouseX, {
    stiffness: 70,
    damping: 25,
  });

  const imageX = useTransform(
    springX,
    [-1, 1],
    [-12, 12]
  );

  const slide = slides[active] ?? slides[0];

  if (!slide) return null;
  const track = INITIAL_TRACKS[slide.trackIndex];

  const playing =
    audio.currentTrack?.id === track?.id &&
    audio.isPlaying;

  function navigate(step: number) {
    setDirection(step);
    setActive((value) =>
      (value + step + slides.length) % slides.length
    );
  }

  function play() {
    if (!track) return;

    if (audio.currentTrack?.id === track.id) {
      audio.togglePlay();
    } else {
      audio.playTrack(track);
    }
  }

  return (
    <section
      aria-label="Sélections musicales"
      onMouseMove={(event) => {
        if (reduceMotion) return;

        const rect =
          event.currentTarget.getBoundingClientRect();

        mouseX.set(
          ((event.clientX - rect.left) / rect.width) * 2 - 1
        );
      }}
      onMouseLeave={() => mouseX.set(0)}
      className="relative isolate h-[350px] overflow-hidden rounded-[26px] border border-white/10 bg-zinc-900 sm:h-[390px]"
    >
      <AnimatePresence initial={false} mode="sync">
        <motion.div
          key={active}
          initial={{
            opacity: 0,
            scale: reduceMotion ? 1 : 1.08,
          }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduceMotion ? 0 : 0.85,
          }}
          className="absolute inset-0"
        >
          <motion.div
            style={{ x: reduceMotion ? 0 : imageX }}
            className="absolute -inset-4"
          >
            <Image
              src={
                track?.coverUrl ||
                "/default-cover.svg"
              }
              alt=""
              fill
              priority={active === 0}
              sizes="(max-width: 1024px) 100vw, 900px"
              className="object-cover object-center"
            />
          </motion.div>

          <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-black/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/10" />
        </motion.div>
      </AnimatePresence>

      <div className="absolute left-6 top-6 z-20 flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: slide.accent }}
        />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">
          Sélection éditoriale · Démo
        </span>
      </div>

      <div className="relative z-10 flex h-full max-w-xl flex-col justify-center px-6 pb-10 pt-12 sm:px-9">

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active}
            initial={{
              opacity: 0,
              x: reduceMotion ? 0 : direction * 25,
            }}
            animate={{ opacity: 1, x: 0 }}
            exit={{
              opacity: 0,
              x: reduceMotion ? 0 : direction * -15,
            }}
            transition={{ duration: reduceMotion ? 0 : 0.3 }}
          >
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mb-4 text-xs font-bold tracking-[0.2em]"
              style={{ color: slide.accent }}
            >
              {slide.eyebrow}
            </motion.p>

            <div className="overflow-hidden">
              <motion.h1
                initial={{
                  y: reduceMotion ? 0 : 35,
                  opacity: 0,
                }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.5,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="max-w-[470px] text-3xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl"
              >
                {slide.title}
              </motion.h1>
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                delay: reduceMotion ? 0 : 0.1,
              }}
              className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-300"
            >
              {slide.description}
            </motion.p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-6 flex flex-wrap items-center gap-3">

          <motion.button
            type="button"
            onClick={play}
            disabled={!track}
            whileHover={reduceMotion ? undefined : { scale: 1.04 }}
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-black"
            style={{ backgroundColor: slide.accent }}
          >
            {playing
              ? <Pause className="h-4 w-4 fill-current" />
              : <Play className="h-4 w-4 fill-current" />
            }

            {playing ? "Pause" : "Écouter la démo"}
          </motion.button>

          <Link
            href="/artist-studio"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            Espace artiste
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="absolute inset-x-6 bottom-5 z-20 flex items-center justify-between">

        <div className="flex items-center gap-2">
          {slides.map((item, index) => (
            <motion.button
              key={item.eyebrow}
              type="button"
              aria-label={`Sélection ${index + 1}`}
              aria-current={active === index}
              onClick={() => {
                setDirection(index >= active ? 1 : -1);
                setActive(index);
              }}
              animate={{
                width: active === index ? 26 : 7,
                opacity: active === index ? 1 : 0.4,
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.25,
              }}
              className="h-1.5 rounded-full bg-white"
            />
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Sélection précédente"
            onClick={() => navigate(-1)}
            className="rounded-full border border-white/15 bg-black/30 p-2.5 text-white backdrop-blur-md hover:bg-white/20"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label="Sélection suivante"
            onClick={() => navigate(1)}
            className="rounded-full border border-white/15 bg-black/30 p-2.5 text-white backdrop-blur-md hover:bg-white/20"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
