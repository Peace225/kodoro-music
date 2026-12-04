import RightsLink from "next/link";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ArtistHero } from "./ArtistHero";
import { ArtistServices } from "./ArtistServices";
import { StudioPreview } from "./StudioPreview";
import { ArtistJourney } from "./ArtistJourney";

export function ArtistStudioPage() {
  return (
    <main className="mx-auto w-full max-w-[1500px] space-y-14 px-4 py-6 sm:px-6 lg:space-y-20">

      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 transition hover:text-orange-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à Ködörö Music
      </Link>

      <ArtistHero />

      <ArtistServices />

      <StudioPreview />

      <ArtistJourney />

      <footer className="border-t border-white/5 py-6 text-xs text-zinc-500">
        KÖDÖRÖ ARTIST STUDIO — Create. Connect. Grow.
      </footer>


      <section className="rounded-[28px] border border-orange-400/15 bg-[#19130f] p-7 sm:p-10">

        <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
          GESTION DES DROITS KÖDÖRÖ
        </p>

        <h2 className="mt-4 text-3xl font-black">
          Votre musique. Vos droits.
        </h2>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300">
          Préparez vos dossiers de droits d&apos;auteur,
          de droits voisins, de licences et de
          commercialisation musicale.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <RightsLink
            href="/artist-studio/rights"
            className="rounded-full bg-[#ff783e] px-6 py-3 text-sm font-bold text-black"
          >
            Préparer mon dossier musical
          </RightsLink>

          <RightsLink
            href="/legal"
            className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold"
          >
            Consulter le centre juridique
          </RightsLink>
        </div>

      </section>

    </main>
  );
}
