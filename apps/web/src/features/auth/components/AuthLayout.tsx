import Link from "next/link";
import {ThemeToggle} from "@/components/theme/ThemeToggle";
import {
  AudioLines,
  ArrowLeft,
  Globe2,
  ShieldCheck
} from "lucide-react";
import type { ReactNode } from "react";

export default function AuthLayout({
  children, compact = false
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <main className="min-h-screen bg-[#09090b] text-white">

      <header className="flex items-center justify-between
        border-b border-white/10 px-6 py-5 lg:px-12">

        <Link href="/" className="flex items-center gap-3">
          <AudioLines className="h-8 w-8 text-[#ff783e]" />

          <span className="text-xl font-black tracking-tight">
            KÖDÖRÖ <span className="text-[#ff783e]">MUSIC</span>
          </span>
        </Link>

        <div className="flex items-center gap-3">
        <ThemeToggle/>
        <Link href="/"
          className="flex items-center gap-2 text-sm
          text-zinc-400 hover:text-white">

          <ArrowLeft size={16} />
          <span className="hidden sm:inline">Retour à l&apos;accueil</span>
        </Link>
        </div>
      </header>

      <div className={compact ? "mx-auto w-full max-w-3xl" : "mx-auto grid max-w-[1600px] lg:min-h-[85vh] lg:grid-cols-2"}>

        {!compact && <section className="relative hidden overflow-hidden
          border-r border-white/10 lg:flex lg:flex-col
          lg:justify-center lg:p-16">

          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,#ff783e25,transparent_65%)]" />

          <div className="relative z-10">

            <div className="mb-12 flex h-36 w-36
              items-center justify-center rounded-[40px]
              border border-[#ff783e]/30 bg-[#ff783e]/10">

              <AudioLines
                className="h-20 w-20 text-[#ff783e]"
              />
            </div>

            <p className="mb-5 text-xs font-semibold
              tracking-[0.3em] text-[#ff783e]">
              THE AFRICAN MUSIC ECOSYSTEM
            </p>

            <h1 className="text-6xl font-black
              leading-[1.1] xl:text-7xl">

              Nos rythmes.
              <br />
              Nos talents.
              <br />
              <span className="text-[#ff783e]">
                Notre avenir.
              </span>
            </h1>

            <p className="mt-8 max-w-lg text-lg
              leading-relaxed text-zinc-400">

              Découvrez un écosystème conçu pour
              les auditeurs, les artistes et les
              professionnels de la musique africaine.
            </p>

            <div className="mt-12 flex flex-wrap gap-3">

              {["Streaming", "Artist Studio",
                "Music Business", "Music Pay",
                "Academy", "Live", "Heritage"].map(
                item => (
                  <span key={item}
                    className="rounded-full border
                    border-white/10 px-4 py-2
                    text-xs text-zinc-400">
                    {item}
                  </span>
                )
              )}

            </div>

            <div className="mt-16 flex items-center
              gap-3 text-sm text-zinc-500">

              <Globe2 size={18} />
              Une ambition africaine et internationale.
            </div>
          </div>
        </section>}

        <section className="flex items-center
          justify-center px-5 py-12 lg:px-16">

          <div className={compact ? "w-full max-w-2xl" : "w-full max-w-xl"}>
            {children}

            <div className="mt-8 flex items-center
              justify-center gap-2 text-xs text-zinc-500">

              <ShieldCheck size={15} />
              Vos données personnelles doivent rester protégées.
            </div>
          </div>
        </section>
      </div>

      <footer className="flex flex-wrap justify-center
        gap-5 border-t border-white/10 px-6 py-6
        text-xs text-zinc-500">

        <Link href="/legal/cgu">Conditions générales</Link>
        <Link href="/legal/confidentialite">Confidentialité</Link>
        <Link href="/legal/aide">Assistance</Link>
        <span>KÖDÖRÖ MUSIC</span>

      </footer>
    </main>
  );
}
