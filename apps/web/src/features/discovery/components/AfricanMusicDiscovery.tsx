"use client";

import Link from "next/link";

import {
  AudioLines,
  ArrowUpRight,
  Globe2,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  CENTRAL_AFRICAN_COUNTRIES,
} from "@/data/africanCountries";

import {
  CountryFlag,
} from "@/components/shared/CountryFlag";

export function AfricanMusicDiscovery() {
  const reduced = useReducedMotion();

  return (
    <section className="relative isolate overflow-hidden rounded-[30px] border border-orange-400/10 bg-gradient-to-br from-orange-950/30 via-[#151517] to-[#151517] p-5 sm:p-8">

      <div
        aria-hidden="true"
        className="absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-orange-500/10 blur-[100px]"
      />

      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
          <Globe2 size={26} />
        </div>

        <span className="text-[10px] font-bold uppercase tracking-widest text-orange-400">
          Découverte musicale africaine
        </span>
      </div>

      <h2 className="mt-5 text-2xl font-black sm:text-4xl">
        Un continent.
        <span className="block text-orange-400">
          Des milliers de rythmes.
        </span>
      </h2>

      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300">
        Une vision musicale et culturelle connectant
        les talents africains et leur diaspora,
        avec une première ambition régionale
        en Afrique centrale.
      </p>

      <div className="mt-7 flex items-center gap-2 text-xs font-semibold text-zinc-300">
        <AudioLines size={17} className="text-orange-400" />

        {CENTRAL_AFRICAN_COUNTRIES.length} territoires ciblés
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">

        {CENTRAL_AFRICAN_COUNTRIES.map((country, index) => (
          <motion.article
            key={country.code}
            initial={reduced ? false : {
              opacity: 0,
              y: 10,
            }}
            whileInView={{
              opacity: 1,
              y: 0,
            }}
            viewport={{ once: true }}
            transition={{
              duration: reduced ? 0 : 0.3,
              delay: reduced ? 0 : Math.min(index * 0.035, 0.25),
            }}
            className="min-w-0 rounded-2xl border border-white/10 bg-black/20 p-4"
          >

            <CountryFlag
              code={country.code}
              className="h-10 w-14"
            />

            <h3 className="mt-4 break-words text-xs font-bold sm:text-sm">
              {country.name}
            </h3>

            <p className="mt-2 text-[11px] text-zinc-400">
              {country.available
                ? "Catalogue disponible"
                : "Catalogue en préparation"}
            </p>

          </motion.article>
        ))}

      </div>

      <p className="mt-5 text-xs leading-relaxed text-zinc-400">
        Ces territoires représentent les objectifs
        de développement régional de la plateforme.
        Leur présence ne signifie pas que des licences
        ou des catalogues nationaux sont déjà disponibles.
      </p>

      <Link
        href="/heritage"
        className="mt-6 inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-500/10 px-5 py-3 text-xs font-bold text-teal-300 hover:bg-teal-500/20"
      >
        Explorer Music Heritage
        <ArrowUpRight size={16} />
      </Link>

    </section>
  );
}
