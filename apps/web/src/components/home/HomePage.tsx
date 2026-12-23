"use client";

import Link from "next/link";
import {motion,useReducedMotion} from "framer-motion";
import {ArrowUpRight,Mic2,Landmark} from "lucide-react";
import {POLES} from "@/features/poles";
import {PoleIcon} from "@/components/shared/PoleIcon";
import {LiveHomeDiscovery} from "./LiveHomeDiscovery";

export function HomePage() {
  const reduceMotion = useReducedMotion();
  return (
    <main className="min-w-0 space-y-8 px-4 py-5 sm:px-6 pb-8">
      <LiveHomeDiscovery />

      <section aria-label="Nos cultures, nos métiers" className="grid gap-3 sm:grid-cols-2">
        <Link href="/heritage" className="group rounded-2xl border border-[#64917b]/30 bg-gradient-to-br from-[#293c30] to-[#171d1a] p-5">
          <Landmark size={23} className="text-[#bbd7a9]"/>
          <h2 className="mt-3 text-lg font-black">Nos racines, notre patrimoine</h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">Découvrir, préserver et transmettre les cultures musicales de nos territoires.</p>
          <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#bbd7a9]">Music Heritage <ArrowUpRight size={15}/></span>
        </Link>
        <Link href="/artist-studio" className="group rounded-2xl border border-orange-400/20 bg-gradient-to-br from-[#57301f] to-[#251d18] p-5">
          <Mic2 size={23} className="text-orange-300"/>
          <h2 className="mt-3 text-lg font-black">Vivre de sa passion</h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">Un studio et un écosystème pour créer, publier et développer les métiers de la musique.</p>
          <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-orange-300">Artist Studio <ArrowUpRight size={15}/></span>
        </Link>
      </section>

      {/* SEPT POLES */}

      <section className="border-t border-white/5 pt-8">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-400">
          Notre écosystème
        </p>

        <h2 className="mt-2 text-2xl font-black tracking-tight">
          Sept pôles. Une ambition.
        </h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {POLES.map((pole, index) => (
            <motion.div
              key={pole.id}
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, y: 15 }
              }
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: reduceMotion ? 0 : 0.35,
                delay: reduceMotion
                  ? 0
                  : index % 2 * 0.07,
              }}
            >
              <Link
                href={pole.href}
                className="group flex h-full items-start gap-4 rounded-2xl border border-white/5 bg-[#151517] p-5 transition hover:border-orange-500/30 hover:bg-[#202023]"
              >
                <div className="shrink-0 rounded-xl bg-orange-500/10 p-3 text-orange-400">
                  <PoleIcon
                    id={pole.id}
                    className="h-5 w-5"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">
                    {pole.name}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {pole.description}
                  </p>
                </div>

                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-orange-400" />
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ESPACE PROFESSIONNEL */}

      <section className="relative overflow-hidden rounded-2xl border border-violet-500/15 bg-gradient-to-r from-violet-950/50 to-zinc-900 p-7">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-400">
          Music Business
        </p>

        <h2 className="mt-3 text-2xl font-bold">
          Connectez vos talents.
        </h2>

        <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-400">
          Découvrez un espace de collaboration dédié
          aux professionnels de la musique.
        </p>

        <Link
          href="/business/community"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-3 text-sm font-bold text-white"
        >
          Community Hub
          <ArrowUpRight className="h-4 w-4" />
        </Link>

        <p className="mt-3 text-xs text-zinc-500">
          Aperçu de démonstration
        </p>
      </section>


    </main>
  );
}
