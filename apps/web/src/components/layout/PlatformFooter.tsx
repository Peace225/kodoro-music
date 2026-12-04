"use client";

import Link from "next/link";
import { openPrivacyPreferences } from "@/features/privacy/services/privacyStorage";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  Music2,
  ArrowUpRight,
  ArrowUp,
  Globe2,
  Smartphone,
  Play,
  Apple,
  Headphones,
} from "lucide-react";

import { POLES } from "@/features/poles";
import {
  LEGAL_DOCUMENTS,
  LEGAL_CATEGORIES,
} from "@/features/legal/data/legalDocuments";


const columns = [
  {
    title: "Explorer",
    links: [
      { label: "Accueil", href: "/" },
      { label: "Catalogue musical", href: "/catalog" },
      { label: "Découvertes musicales", href: "/streaming" },
      { label: "Patrimoine musical", href: "/heritage" },
    ],
  },
  {
    title: "Notre écosystème",
    links: POLES.map(pole => ({
      label: pole.name,
      href: pole.href,
    })),
  },
  {
    title: "Professionnels",
    links: [
      { label: "Artist Studio", href: "/artist-studio" },
      { label: "Communauté musicale", href: "/business/community" },
      { label: "Music Business", href: "/business" },
      { label: "Music Pay", href: "/pay" },
      { label: "Music Academy", href: "/academy" },
      { label: "Booking artistique", href: "/live" },
    ],
  },
  {
    title: "Votre compte",
    links: [
      { label: "Connexion", href: "/login" },
      { label: "Inscription", href: "/register" },
      { label: "Devenir artiste", href: "/register?role=artist" },
    ],
  },
];


export function PlatformFooter() {
  const reduced = useReducedMotion();

  return (
    <footer className="relative isolate min-w-0 overflow-hidden border-t border-white/10 bg-[#101012]">

      {/* BRAND IDENTITY */}

      <section className="px-6 py-12 sm:px-10 xl:px-16">

        <motion.div
          initial={
            reduced ? false : { opacity: 0, y: 15 }
          }
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-lg"
        >

          <Link
            href="/"
            className="inline-flex items-center gap-3"
          >
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-[#ff783e] text-black">
              <Music2 size={27} />
            </div>

            <div>
              <p className="text-xl font-black tracking-tight">
                KÖDÖRÖ
              </p>

              <p className="text-[10px] font-bold tracking-[.45em] text-orange-400">
                MUSIC
              </p>
            </div>
          </Link>

          <p className="mt-5 text-sm font-bold text-white">
            Nos rythmes. Nos talents. Notre avenir.
          </p>

          <p className="mt-3 text-xs leading-relaxed text-zinc-400">
            Un écosystème numérique dédié à la
            création, à la diffusion et à la
            valorisation de la musique africaine.
          </p>

        </motion.div>

        {/* NAVIGATION COLUMNS */}

        <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">

          {columns.map((column, index) => (
            <motion.nav
              key={column.title}
              aria-label={column.title}
              initial={
                reduced ? false : {
                  opacity: 0,
                  y: 15,
                }
              }
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: reduced ? 0 : 0.45,
                delay: reduced ? 0 : index * 0.08,
              }}
            >

              <h3 className="mb-5 text-sm font-bold text-white">
                {column.title}
              </h3>

              <div className="space-y-3">

                {column.links.map(link => (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="group flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-orange-400"
                  >
                    <span className="transition-transform motion-safe:group-hover:translate-x-1">
                      {link.label}
                    </span>

                    <ArrowUpRight
                      size={12}
                      className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                    />
                  </Link>
                ))}

              </div>

            </motion.nav>
          ))}

        </div>

      </section>


      {/* DROITS ET INFORMATIONS JURIDIQUES */}

      <section className="border-t border-white/10 px-6 py-10 sm:px-10 xl:px-16">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

          <div>
            <h2 className="text-lg font-black">
              Droits, licences et informations légales
            </h2>
            <p className="mt-2 text-xs text-zinc-400">
              Protection des œuvres et transparence commerciale.
            </p>
          </div>

          <Link
            href="/legal"
            className="inline-flex items-center gap-2 text-sm font-bold text-orange-400"
          >
            Centre juridique
            <ArrowUpRight size={16} />
          </Link>

        </div>

        <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">

          {LEGAL_CATEGORIES.map(category => (
            <nav
              key={category}
              aria-label={category}
            >
              <h3 className="mb-4 text-sm font-bold">
                {category}
              </h3>

              <ul className="space-y-3">
                {LEGAL_DOCUMENTS.filter(
                  item => item.category === category
                ).map(item => (
                  <li key={item.slug}>
                    <Link
                      href={`/legal/${item.slug}`}
                      className="text-xs text-zinc-400 transition hover:text-orange-400"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

        </div>

        <p className="mt-8 text-xs text-zinc-400">
          Documents informatifs provisoires.
          Conditions définitives en préparation.
        </p>

        <div className="mt-8">

          <h3 className="text-sm font-bold">
            Suivez-nous
          </h3>

          <div className="mt-4 flex flex-wrap gap-3">
            {[
              "Facebook",
              "Instagram",
              "YouTube",
              "TikTok",
              "WhatsApp",
            ].map(network => (
              <span
                key={network}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400"
              >
                {network}
              </span>
            ))}
          </div>

          <p className="mt-3 text-xs text-zinc-400">
            Comptes officiels prochainement disponibles.
          </p>

        </div>

      </section>

      {/* MOBILE APPLICATION */}

      <section className="border-t border-white/5 px-6 py-8 sm:px-10 xl:px-16">

        <div className="flex flex-wrap items-center justify-between gap-5">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
              <Smartphone size={24} />
            </div>

            <div>
              <h3 className="text-sm font-bold">
                Ködörö Music sur mobile
              </h3>

              <p className="mt-1 text-xs text-zinc-500">
                Applications iOS et Android prévues.
              </p>
            </div>

          </div>

          <div className="flex flex-wrap gap-2">

            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3">
              <Play size={23} />

              <div>
                <p className="text-[9px] text-zinc-500">
                  Prochainement
                </p>
                <p className="text-sm font-bold">
                  Google Play
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3">
              <Apple size={25} />

              <div>
                <p className="text-[9px] text-zinc-500">
                  Prochainement
                </p>
                <p className="text-sm font-bold">
                  App Store
                </p>
              </div>
            </div>

          </div>

        </div>

      </section>


      <section className="border-t border-white/5 px-6 py-5 sm:px-10 xl:px-16">

        <button
          type="button"
          onClick={openPrivacyPreferences}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-orange-400 hover:bg-white/10"
        >
          Préférences de confidentialité
        </button>

      </section>

      {/* LEGAL INFORMATION */}

      <section className="border-t border-white/5 px-6 py-6 sm:px-10 xl:px-16">

        <div className="flex items-start gap-3">
          <Headphones
            size={17}
            className="mt-0.5 shrink-0 text-orange-400"
          />

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Ködörö Music est actuellement en développement.
            Le catalogue contient des contenus de démonstration.
            Les conditions d&apos;utilisation, la politique de
            confidentialité et les informations légales seront
            publiées avant le lancement officiel.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">

          <p className="text-[11px] text-zinc-500">
            © {new Date().getFullYear()} KÖDÖRÖ MUSIC.
            Tous droits réservés.
          </p>

          <div className="flex items-center gap-4">

            <span className="flex items-center gap-2 text-xs text-zinc-400">
              <Globe2 size={15} className="text-orange-400" />
              Français · Afrique
            </span>

            <motion.button
              type="button"
              aria-label="Retour en haut de page"
              title="Retour en haut de page"
              onClick={() => window.scrollTo({
                top: 0,
                behavior: reduced ? "auto" : "smooth",
              })}
              whileHover={
                reduced ? undefined : { y: -3 }
              }
              whileTap={
                reduced ? undefined : { scale: 0.9 }
              }
              className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 text-orange-400 hover:bg-orange-500/10"
            >
              <ArrowUp size={18} />
            </motion.button>

          </div>

        </div>

      </section>

    </footer>
  );
}
