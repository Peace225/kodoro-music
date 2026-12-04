"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { INITIAL_TRACKS } from "@/data/catalogData";
import { StreamingHero } from "./StreamingHero";
import { FeaturedTracksGrid } from "./FeaturedTracksGrid";
import { StreamingExperience } from "./StreamingExperience";

export function StreamingPage() {
  const [genre, setGenre] = useState("Tous");

  const tracks = useMemo(() => {
    if (genre === "Tous") return INITIAL_TRACKS;
    return INITIAL_TRACKS.filter((track) => track.genre === genre);
  }, [genre]);

  return (
    <main className="mx-auto w-full max-w-[1550px] space-y-10 px-4 py-6 sm:px-6 lg:space-y-12">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 transition hover:text-orange-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à Ködörö Music
      </Link>

      <StreamingHero />

      <FeaturedTracksGrid tracks={tracks} />

      <StreamingExperience
        tracks={tracks}
        selectedGenre={genre}
        onSelectGenre={setGenre}
      />

      <footer className="border-t border-white/5 py-6 text-xs text-zinc-500">
        KÖDÖRÖ MUSIC STREAMING — Une expérience d’écoute premium.
      </footer>
    </main>
  );
}
