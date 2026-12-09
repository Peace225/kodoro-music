"use client";

import Link from "next/link";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  LayoutDashboard,
  ArrowUpRight,
  AudioLines,
} from "lucide-react";

const metrics = [
  { label: "Écoutes", value: "24 580" },
  { label: "Audience", value: "8 240" },
  { label: "Revenus", value: "185 000 F" },
];

const bars = [
  20, 34, 28, 45, 39, 57,
  48, 65, 58, 76, 69, 94,
];

export function StudioPreview() {
  const reduced = useReducedMotion();

  return (
    <section className="grid items-center gap-10 rounded-[32px] border border-white/5 bg-gradient-to-br from-[#171719] to-[#20150f] p-7 xl:grid-cols-2 xl:p-10">

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
          Artist Studio Pro
        </p>

        <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
          Pilotez votre carrière comme une entreprise.
        </h2>

        <p className="mt-5 text-sm leading-relaxed text-zinc-400">
          Retrouvez dans un espace unique vos publications,
          vos performances musicales, vos revenus et
          vos futures campagnes marketing.
        </p>

        <Link
          href="/dashboard"
          className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-5 py-3.5 text-sm font-bold text-black"
        >
          Explorer le prototype
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      <motion.div
        initial={reduced ? false : {
          opacity: 0,
          y: 30,
          rotateX: 8,
        }}
        whileInView={{
          opacity: 1,
          y: 0,
          rotateX: 0,
        }}
        viewport={{ once: true }}
        transition={{
          duration: reduced ? 0 : 0.8,
        }}
        className="min-w-0 rounded-3xl border border-white/10 bg-[#101012] p-4 shadow-2xl sm:p-6"
      >
        <div className="flex items-center gap-3 border-b border-white/5 pb-5">
          <LayoutDashboard className="h-6 w-6 text-orange-400" />

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">
              Artist Overview
            </p>
            <p className="text-[10px] text-zinc-500">
              Aperçu du futur tableau de bord
            </p>
          </div>

          <span className="rounded-full bg-orange-500/10 px-3 py-1 text-[10px] text-orange-300">
            Démo
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-white/5 bg-white/5 p-3"
            >
              <p className="text-[10px] text-zinc-400">
                {metric.label}
              </p>
              <p className="mt-2 text-base font-black sm:text-lg">
                {metric.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-white/5 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold">
              Croissance de l&apos;audience
            </p>
            <AudioLines className="h-5 w-5 text-teal-400" />
          </div>

          <div className="mt-6 flex h-36 items-end gap-2">

            {bars.map((height, index) => (
              <motion.div
                key={index}
                initial={reduced ? false : {
                  height: 0,
                }}
                whileInView={{
                  height: `${height}%`,
                }}
                viewport={{ once: true }}
                transition={{
                  duration: reduced ? 0 : 0.8,
                  delay: reduced ? 0 : index * 0.035,
                }}
                className="flex-1 rounded-t-md bg-gradient-to-t from-orange-700/30 to-[#ff783e]"
              />
            ))}

          </div>
        </div>

        <p className="mt-4 text-[10px] leading-relaxed text-zinc-500">
          Données fictives utilisées exclusivement
          pour illustrer le futur dashboard.
        </p>
      </motion.div>
    </section>
  );
}
