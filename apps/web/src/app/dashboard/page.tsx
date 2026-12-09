import Link from "next/link";

import {
  Headphones,
  Wallet,
  Users,
  Sparkles,
  ShieldCheck,
  Music2,
  GraduationCap,
  ArrowUpRight,
  Info,
  PlusCircle,
  UserRound,
} from "lucide-react";

const metrics = [
  {
    label: "Écoutes totales",
    icon: Headphones,
    status: "Statistiques non disponibles",
  },
  {
    label: "Revenus musicaux",
    icon: Wallet,
    status: "Transactions non disponibles",
  },
  {
    label: "Audience",
    icon: Users,
    status: "Données non disponibles",
  },
  {
    label: "Ködörö Intelligence",
    icon: Sparkles,
    status: "En préparation",
  },
];

const services = [
  {
    title: "Droits et licences",
    description: "Préparez les informations relatives à vos œuvres.",
    href: "/artist-studio/rights",
    icon: ShieldCheck,
  },
  {
    title: "Catalogue musical",
    description: "Explorez le catalogue de démonstration.",
    href: "/catalog",
    icon: Music2,
  },
  {
    title: "Music Pay",
    description: "Découvrez les futurs services de monétisation.",
    href: "/pay",
    icon: Wallet,
  },
  {
    title: "Music Academy",
    description: "Découvrez les ressources de formation.",
    href: "/academy",
    icon: GraduationCap,
  },
];

export default function ArtistDashboardPage() {
  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl space-y-8 px-3 py-8 sm:px-6">

      <header className="flex flex-wrap items-center justify-between gap-5">

        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
            Ködörö Artist Studio
          </p>

          <h1 className="mt-3 text-3xl font-black sm:text-4xl">
            Espace artiste
          </h1>

          <p className="mt-3 text-sm text-zinc-400">
            Préparez votre carrière musicale.
          </p>
        </div>

        <Link
          href="/register?role=artist"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-bold"
        >
          <UserRound size={18} />
          Inscription artiste
        </Link>

      </header>

      <aside className="flex items-start gap-3 rounded-2xl border border-orange-400/20 bg-orange-500/5 p-4">

        <Info
          size={20}
          className="shrink-0 text-orange-400"
        />

        <div>
          <h2 className="text-sm font-bold text-orange-300">
            Espace de démonstration
          </h2>

          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            Aucun compte artiste authentifié.
            Les statistiques, publications et transactions
            seront disponibles après connexion aux services
            de production.
          </p>
        </div>

      </aside>

      <section
        aria-label="Indicateurs artistiques"
        className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4"
      >

        {metrics.map(({ label, icon: Icon, status }) => (
          <article
            key={label}
            className="min-w-0 rounded-2xl border border-white/10 bg-zinc-900 p-4 sm:p-5"
          >

            <Icon
              size={23}
              className="text-orange-400"
            />

            <h2 className="mt-4 text-sm text-zinc-300">
              {label}
            </h2>

            <p className="mt-3 text-3xl font-black">
              —
            </p>

            <p className="mt-2 text-xs text-zinc-400">
              {status}
            </p>

          </article>
        ))}

      </section>

      <section className="space-y-4">

        <h2 className="text-xl font-black">
          Vos publications
        </h2>

        <div className="rounded-2xl border border-dashed border-white/15 bg-zinc-900/50 p-6 text-center sm:p-10">

          <Music2
            size={36}
            className="mx-auto text-orange-400"
          />

          <h3 className="mt-4 font-bold">
            Aucune publication associée
          </h3>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-400">
            Vous pouvez préparer un brouillon de déclaration
            de droits. La publication effective nécessitera
            un compte authentifié et une validation des droits.
          </p>

          <Link
            href="/artist-studio/rights"
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#ff783e] px-5 py-3 text-sm font-bold text-black"
          >
            <PlusCircle size={18} />
            Préparer une publication
          </Link>

        </div>

      </section>

      <section className="space-y-4">

        <h2 className="text-xl font-black">
          Gestion de votre carrière
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

          {services.map(({ title, description, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex min-w-0 items-start gap-4 rounded-2xl border border-white/10 bg-zinc-900 p-5 transition hover:border-orange-400/40"
            >

              <Icon
                size={24}
                className="shrink-0 text-orange-400"
              />

              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{title}</h3>

                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  {description}
                </p>
              </div>

              <ArrowUpRight
                size={16}
                className="shrink-0 text-orange-400"
              />

            </Link>
          ))}

        </div>

      </section>

    </main>
  );
}
