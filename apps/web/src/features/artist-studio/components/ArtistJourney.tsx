"use client";

import Link from "next/link";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  UserRoundPlus,
  Disc3,
  Megaphone,
  Wallet,
  Globe2,
  ArrowUpRight,
} from "lucide-react";

const steps = [
  {
    title: "Rejoignez le mouvement",
    text: "Créez votre identité artistique.",
    icon: UserRoundPlus,
  },
  {
    title: "Publiez vos créations",
    text: "Construisez votre catalogue musical.",
    icon: Disc3,
  },
  {
    title: "Développez votre audience",
    text: "Préparez votre stratégie marketing.",
    icon: Megaphone,
  },
  {
    title: "Valorisez votre talent",
    text: "Suivez vos revenus musicaux.",
    icon: Wallet,
  },
  {
    title: "Élargissez vos horizons",
    text: "Collaborez et développez votre carrière.",
    icon: Globe2,
  },
];

export function ArtistJourney() {
  const reduced = useReducedMotion();

  return (
    <section className="space-y-10">
      <div className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-teal-400">
          Artist Journey
        </p>

        <h2 className="mt-4 text-3xl font-black sm:text-4xl">
          De la création au succès.
        </h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">

        {steps.map(({ title, text, icon: Icon }, index) => (
          <motion.article
            key={title}
            initial={reduced ? false : {
              opacity: 0,
              y: 20,
            }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{
              duration: reduced ? 0 : 0.5,
              delay: reduced ? 0 : index * 0.1,
            }}
            className="relative rounded-2xl border border-white/5 bg-[#171719] p-5"
          >
            <span className="absolute right-4 top-4 text-2xl font-black text-white/10">
              {String(index + 1).padStart(2, "0")}
            </span>

            <Icon className="h-8 w-8 text-[#ff783e]" />

            <h3 className="mt-6 text-sm font-bold">
              {title}
            </h3>

            <p className="mt-3 text-xs leading-relaxed text-zinc-400">
              {text}
            </p>
          </motion.article>
        ))}

      </div>

      <div className="relative isolate overflow-hidden rounded-[32px] border border-orange-400/15 bg-[#1d130e] px-6 py-16 text-center">

        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(255,120,62,0.18),transparent_65%)]" />

        <p className="text-xs font-bold uppercase tracking-widest text-orange-300">
          The Future of African Music
        </p>

        <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-black tracking-tight sm:text-5xl">
          Le prochain chapitre de votre carrière
          commence ici.
        </h2>

        <p className="mx-auto mt-5 max-w-lg text-sm text-zinc-400">
          Rejoignez la vision Ködörö Music :
          une industrie musicale africaine plus connectée,
          plus accessible et plus professionnelle.
        </p>

        <Link
          href="/register?role=artist"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-6 py-4 text-sm font-bold text-black"
        >
          Découvrir le parcours artiste
          <ArrowUpRight className="h-5 w-5" />
        </Link>
      </div>
    </section>
  );
}
