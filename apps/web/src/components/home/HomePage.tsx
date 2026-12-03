"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Music2,
  Globe2,
  AudioLines,
  Headphones,
  Disc3,
} from "lucide-react";

import { POLES } from "@/features/poles";
import { PoleIcon } from "@/components/shared/PoleIcon";

export function HomePage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">

      {/* HERO PRINCIPAL */}
      <section className="relative isolate overflow-hidden py-20 lg:py-28">
        <div
          aria-hidden="true"
          className="absolute -right-40 top-0 h-[500px] w-[500px] rounded-full bg-orange-600/15 blur-[130px]"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 lg:grid-cols-2">

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.6 }}
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-500/20 bg-orange-500/10 px-4 py-2 text-xs font-semibold text-orange-300">
              <Globe2 className="h-4 w-4" />
              L&apos;ÉCOSYSTÈME MUSICAL AFRICAIN
            </div>

            <h1 className="text-5xl font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Nos rythmes.
              <br />
              Nos talents.
              <br />
              <span className="bg-gradient-to-r from-[#ff783e] to-amber-300 bg-clip-text text-transparent">
                Notre avenir.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              Ködörö Music ambitionne de réunir les artistes,
              les auditeurs et les professionnels autour
              d&apos;un écosystème musical africain accessible,
              inclusif et innovant.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/streaming"
                className="inline-flex items-center gap-2 rounded-xl bg-[#ff783e] px-6 py-3.5 font-bold text-zinc-950 transition hover:bg-orange-300"
              >
                Explorer la musique
                <ArrowRight className="h-5 w-5" />
              </Link>

              <Link
                href="/artist-studio"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-6 py-3.5 font-semibold transition hover:border-orange-400"
              >
                Espace artiste
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <p className="mt-6 text-xs text-zinc-500">
              Né en Afrique centrale. Pensé pour les talents africains.
            </p>
          </motion.div>

          {/* VISUEL MUSICAL ORIGINAL */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.8 }}
            className="relative flex aspect-square max-h-[490px] items-center justify-center overflow-hidden rounded-[2.5rem] border border-orange-400/15 bg-gradient-to-br from-zinc-900 via-[#20150f] to-zinc-950"
          >
            <div className="absolute inset-10 rounded-full border border-orange-400/10" />
            <div className="absolute inset-20 rounded-full border border-orange-400/15" />

            <motion.div
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={{
                duration: 35,
                repeat: Infinity,
                ease: "linear",
              }}
              className="relative flex h-[65%] w-[65%] items-center justify-center rounded-full border border-zinc-600 bg-[repeating-radial-gradient(circle,#161616_0px,#161616_5px,#262626_6px,#161616_8px)] shadow-2xl"
            >
              <div className="flex h-[32%] w-[32%] items-center justify-center rounded-full bg-[#ff783e] text-zinc-950">
                <Music2 className="h-10 w-10 sm:h-16 sm:w-16" />
              </div>
            </motion.div>

            <div className="absolute left-5 top-5 rounded-xl border border-white/10 bg-black/50 p-3 backdrop-blur">
              <Headphones className="h-5 w-5 text-orange-400" />
            </div>

            <div className="absolute bottom-5 right-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/70 p-4 backdrop-blur">
              <AudioLines className="h-7 w-7 text-teal-400" />
              <div>
                <p className="text-sm font-bold">African Sound</p>
                <p className="text-xs text-zinc-400">
                  Ködörö Music
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* LES SEPT PÔLES */}
      <section
        id="poles"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16"
      >
        <p className="text-xs font-bold tracking-[0.25em] text-teal-400">
          NOTRE ÉCOSYSTÈME
        </p>

        <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
          Sept pôles.
          <span className="text-[#ff783e]"> Une ambition.</span>
        </h2>

        <p className="mt-4 max-w-2xl leading-relaxed text-zinc-400">
          De la création musicale à sa distribution, de la
          formation à la préservation culturelle : une vision
          commune pour développer l&apos;industrie musicale africaine.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POLES.map((pole) => (
            <motion.article
              key={pole.id}
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: reduceMotion ? 0 : 0.35 }}
              className="group rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 transition hover:border-orange-500/50"
            >
              <div className="flex items-center justify-between">
                <div className="rounded-2xl bg-orange-500/10 p-3 text-[#ff783e]">
                  <PoleIcon id={pole.id} className="h-7 w-7" />
                </div>

                <span className="text-3xl font-black text-zinc-700">
                  {pole.number}
                </span>
              </div>

              <p className="mt-6 text-xs font-medium text-teal-400">
                {pole.category}
              </p>

              <h3 className="mt-2 text-xl font-bold">
                {pole.name}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                {pole.description}
              </p>

              <Link
                href={pole.href}
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-orange-400 hover:underline"
              >
                Découvrir le pôle
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </motion.article>
          ))}
        </div>
      </section>

      {/* COMMUNITY HUB */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="rounded-[2rem] border border-violet-500/20 bg-gradient-to-br from-violet-950/50 to-zinc-900 p-8 sm:p-14">
          <Disc3 className="mb-6 h-10 w-10 text-violet-400" />

          <p className="text-xs font-bold uppercase tracking-widest text-violet-400">
            Music Business
          </p>

          <h2 className="mt-4 text-3xl font-black sm:text-4xl">
            La musique nous rassemble.
          </h2>

          <p className="mt-4 max-w-2xl text-zinc-400">
            Retrouvez notre espace communautaire dédié aux
            artistes, aux producteurs et aux professionnels
            de la musique.
          </p>

          <Link
            href="/business/community"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white transition hover:bg-violet-500"
          >
            Découvrir la communauté
            <ArrowRight className="h-4 w-4" />
          </Link>

          <p className="mt-4 text-xs text-zinc-400">
            Aperçu de démonstration — fonctionnalités en développement.
          </p>
        </div>
      </section>

      {/* FOOTER PUBLIC */}
      <footer className="mt-12 border-t border-zinc-800 py-12">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 md:flex-row">
          <div>
            <p className="text-xl font-black text-[#ff783e]">
              KÖDÖRÖ MUSIC
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              Nos rythmes. Nos talents. Notre avenir.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-sm text-zinc-400">
            <Link href="/streaming">Musique</Link>
            <Link href="/business">Business</Link>
            <Link href="/heritage">Patrimoine</Link>
            <Link href="/academy">Formation</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
