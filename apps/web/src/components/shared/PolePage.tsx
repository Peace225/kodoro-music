import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Pole } from "@/features/poles";
import { PoleIcon } from "./PoleIcon";

export function PolePage({ pole }: { pole: Pole }) {
  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-16 pb-32">

      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-orange-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à l&apos;écosystème
      </Link>

      <section className="mt-8 rounded-[2rem] border border-zinc-800 bg-gradient-to-br from-zinc-900 to-[#20150f] p-8 sm:p-14">
        <PoleIcon
          id={pole.id}
          className="mb-8 h-14 w-14 text-[#ff783e]"
        />

        <p className="text-xs font-semibold uppercase tracking-widest text-teal-400">
          Pôle {pole.number} — {pole.category}
        </p>

        <h1 className="mt-5 text-4xl font-black sm:text-6xl">
          Ködörö
          <span className="text-[#ff783e]"> {pole.name}</span>
        </h1>

        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
          {pole.description}
        </p>

        {pole.id === "streaming" && (
          <Link
            href="/catalog"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#ff783e] px-6 py-3 font-bold text-zinc-950"
          >
            Explorer le catalogue de démonstration
            <ArrowRight className="h-5 w-5" />
          </Link>
        )}

        {pole.id === "artist-studio" && (
          <Link
            href="/dashboard"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#ff783e] px-6 py-3 font-bold text-zinc-950"
          >
            Voir le prototype Artist Studio
            <ArrowRight className="h-5 w-5" />
          </Link>
        )}

        {pole.id === "business" && (
          <Link
            href="/business/community"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 font-bold text-white"
          >
            Accéder au Community Hub
            <ArrowRight className="h-5 w-5" />
          </Link>
        )}
      </section>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">
          Fonctionnalités prévues
        </h2>

        <span className="rounded-full border border-orange-400/20 bg-orange-400/10 px-4 py-2 text-xs text-orange-300">
          En développement
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {pole.features.map((feature) => (
          <article
            key={feature}
            className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"
          >
            <h3 className="font-semibold">{feature}</h3>
            <p className="mt-2 text-sm text-zinc-400">
              Fonctionnalité inscrite dans la feuille de route.
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
