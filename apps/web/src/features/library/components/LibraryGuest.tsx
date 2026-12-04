"use client";

import Link from "next/link";

import {
  Heart,
  Library,
  ListMusic,
  History,
  ArrowUpRight,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

const sections = {
  library: {
    title: "Ma bibliothèque",
    description:
      "Connectez-vous pour retrouver votre univers musical.",
    icon: Library,
  },
  favorites: {
    title: "Mes favoris",
    description:
      "Connectez-vous pour retrouver vos morceaux préférés.",
    icon: Heart,
  },
  playlists: {
    title: "Mes playlists",
    description:
      "Connectez-vous pour créer et retrouver vos playlists.",
    icon: ListMusic,
  },
  history: {
    title: "Écoutés récemment",
    description:
      "Connectez-vous pour retrouver votre historique d'écoute.",
    icon: History,
  },
};

export function LibraryGuest({
  section,
}: {
  section: keyof typeof sections;
}) {
  const reduced = useReducedMotion();
  const data = sections[section];
  const Icon = data.icon;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">

      <h1 className="text-3xl font-black">
        {data.title}
      </h1>

      <motion.section
        initial={reduced ? false : {
          opacity: 0,
          y: 20,
        }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduced ? 0 : 0.5,
        }}
        className="relative isolate mt-8 overflow-hidden rounded-[32px] border border-white/10 bg-[#151517] px-6 py-20 text-center"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(255,120,62,0.12),transparent_65%)]"
        />

        <motion.div
          whileHover={
            reduced ? undefined : {
              scale: 1.08,
              rotate: -5,
            }
          }
          className="mx-auto grid h-24 w-24 place-items-center rounded-full border border-orange-400/20 bg-orange-500/10 text-[#ff783e]"
        >
          <Icon size={42} />
        </motion.div>

        <h2 className="mt-7 text-2xl font-black">
          Votre musique vous attend.
        </h2>

        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-zinc-300">
          {data.description}
        </p>

        <Link
          href="/login"
          className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-7 py-3 text-sm font-bold text-black"
        >
          Connexion
          <ArrowUpRight size={17} />
        </Link>

        <p className="mt-5 text-sm text-zinc-400">
          Pas encore de compte ?{" "}
          <Link
            href="/register"
            className="font-semibold text-orange-300 hover:underline"
          >
            Inscription
          </Link>
        </p>

        <p className="mt-6 text-xs text-zinc-400">
          Les comptes et la synchronisation sont en développement.
        </p>

      </motion.section>

    </main>
  );
}
