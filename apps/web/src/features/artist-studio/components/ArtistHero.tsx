"use client";

import Image from "next/image";
import Link from "next/link";

import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";

import {
  ArrowUpRight,
  ArrowRight,
  Mic2,
  AudioLines,
} from "lucide-react";

const words = [
  "Votre talent",
  "mérite une",
  "scène mondiale.",
];

export function ArtistHero() {
  const reduced = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const springX = useSpring(pointerX, {
    stiffness: 65,
    damping: 24,
  });

  const springY = useSpring(pointerY, {
    stiffness: 65,
    damping: 24,
  });

  const imageX = useTransform(
    springX, [-1, 1], [-16, 16]
  );

  const imageY = useTransform(
    springY, [-1, 1], [-10, 10]
  );

  return (
    <section
      onMouseMove={(event) => {
        if (reduced) return;

        const rect =
          event.currentTarget.getBoundingClientRect();

        pointerX.set(
          ((event.clientX - rect.left) / rect.width) * 2 - 1
        );

        pointerY.set(
          ((event.clientY - rect.top) / rect.height) * 2 - 1
        );
      }}
      onMouseLeave={() => {
        pointerX.set(0);
        pointerY.set(0);
      }}
      className="relative isolate flex min-h-[520px] items-center overflow-hidden rounded-[32px] border border-white/10 bg-[#20150f]"
    >
      <motion.div
        initial={reduced ? false : {
          scale: 1.1,
          opacity: 0,
        }}
        animate={{
          scale: 1,
          opacity: 1,
        }}
        transition={{
          duration: reduced ? 0 : 1.4,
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
            src="https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=1600&auto=format&fit=crop&q=85"
            alt=""
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 80vw"
            className="object-cover object-center"
          />
        </motion.div>
      </motion.div>

      <div className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-black/10" />

      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />

      <motion.div
        aria-hidden="true"
        style={{
          x: reduced ? 0 : imageX,
          y: reduced ? 0 : imageY,
        }}
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-orange-600/15 blur-[110px]"
      />

      <div className="relative z-10 w-full px-6 py-20 sm:px-12">

        <motion.div
          initial={reduced ? false : {
            opacity: 0,
            y: 12,
          }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.5 }}
          className="mb-7 inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-400/10 px-4 py-2 text-[10px] font-bold tracking-[0.2em] text-orange-300"
        >
          <Mic2 className="h-4 w-4" />
          KÖDÖRÖ ARTIST STUDIO
        </motion.div>

        <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">

          {words.map((word, index) => (
            <span
              key={word}
              className="block overflow-hidden py-0.5"
            >
              <motion.span
                initial={reduced ? false : {
                  y: "110%",
                  opacity: 0,
                }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  duration: reduced ? 0 : 0.8,
                  delay: reduced ? 0 : index * 0.13,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`block ${
                  index === 2
                    ? "bg-gradient-to-r from-[#ff783e] to-amber-200 bg-clip-text text-transparent"
                    : "text-white"
                }`}
              >
                {word}
              </motion.span>
            </span>
          ))}

        </h1>

        <motion.p
          initial={reduced ? false : {
            opacity: 0,
            y: 15,
          }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: reduced ? 0 : 0.45,
            duration: reduced ? 0 : 0.6,
          }}
          className="mt-6 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base"
        >
          De votre première création à votre prochaine
          grande scène. Découvrez un écosystème conçu
          pour accompagner les artistes africains,
          développer leur audience et valoriser leurs œuvres.
        </motion.p>

        <motion.div
          initial={reduced ? false : {
            opacity: 0,
            y: 15,
          }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: reduced ? 0 : 0.65,
            duration: reduced ? 0 : 0.5,
          }}
          className="mt-8 flex flex-wrap gap-3"
        >
          <motion.div
            whileHover={reduced ? undefined : {
              scale: 1.035,
            }}
            whileTap={reduced ? undefined : {
              scale: 0.97,
            }}
          >
            <Link
              href="/artist-studio/access"
              className="inline-flex items-center gap-3 rounded-full bg-[#ff783e] px-6 py-4 text-sm font-bold text-black shadow-[0_0_35px_rgba(255,120,62,0.2)] transition hover:bg-orange-300"
            >
              Demander un accès artiste
              <ArrowUpRight className="h-5 w-5" />
            </Link>
          </motion.div>

          <a
            href="#studio-services"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            Découvrir nos services
            <ArrowRight className="h-4 w-4" />
          </a>
        </motion.div>

        <p className="mt-5 text-xs text-zinc-400">
          La demande d’accès ne permet pas encore de déposer ni de publier.
        </p>
      </div>

      <div className="absolute bottom-6 right-6 hidden items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-xl lg:flex">

        <AudioLines className="h-7 w-7 text-[#ff783e]" />

        <div
          aria-hidden="true"
          className="flex h-8 items-center gap-1"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map((bar) => (
            <motion.span
              key={bar}
              animate={{
                scaleY: reduced
                  ? 0.5
                  : [0.3, 1, 0.5, 0.8, 0.3],
              }}
              transition={{
                duration: 1.2,
                repeat: reduced ? 0 : Infinity,
                delay: bar * 0.12,
              }}
              className="h-7 w-1 rounded-full bg-orange-400"
            />
          ))}
        </div>

      </div>
    </section>
  );
}
