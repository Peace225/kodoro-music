"use client";

import Image from "next/image";
import Link from "next/link";

import {
  Heart,
  Play,
  Pause,
  Trash2,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";

import { INITIAL_TRACKS } from "@/data/catalogData";
import { useAudio } from "@/context/AudioContext";
import { useFavorites } from "../hooks/useFavorites";

export function FavoritesPage() {
  const audio = useAudio();

  const {
    favorites,
    ready,
    storageError,
    toggleFavorite,
    removeAllFavorites,
  } = useFavorites();

  const tracks = INITIAL_TRACKS.filter(
    track => favorites.includes(track.id)
  );

  function clearAll() {
    if (
      window.confirm(
        "Supprimer tous vos favoris locaux ?"
      )
    ) {
      removeAllFavorites();
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">

      <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
        Ma bibliothèque
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black sm:text-4xl">
            Mes favoris
          </h1>

          <p className="mt-3 text-sm text-zinc-400">
            Retrouvez les morceaux que vous aimez.
          </p>
        </div>

        {ready && tracks.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs text-zinc-300 hover:text-rose-400"
          >
            <Trash2 size={16} />
            Tout supprimer
          </button>
        )}
      </div>

      {storageError && (
        <aside
          role="alert"
          className="mt-6 rounded-xl border border-amber-400/20 bg-amber-500/5 p-4 text-sm text-amber-300"
        >
          Impossible de lire ou modifier les favoris.
          Vérifiez les paramètres de votre navigateur.

          <button
            type="button"
            onClick={clearAll}
            className="mt-3 block underline"
          >
            Réinitialiser les favoris locaux
          </button>
        </aside>
      )}

      {!ready ? (
        <p role="status" className="mt-8 text-zinc-400">
          Chargement des favoris...
        </p>
      ) : tracks.length === 0 ? (
        <section className="mt-8 rounded-[28px] border border-white/10 bg-[#151517] px-6 py-16 text-center">

          <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-orange-500/10 text-orange-400">
            <Heart size={42} />
          </div>

          <h2 className="mt-6 text-2xl font-black">
            Votre collection commence ici.
          </h2>

          <p className="mt-3 text-sm text-zinc-400">
            Ajoutez vos morceaux préférés depuis le catalogue.
          </p>

          <Link
            href="/catalog"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-6 py-3 text-sm font-bold text-black"
          >
            Découvrir la musique
            <ArrowUpRight size={17} />
          </Link>

        </section>
      ) : (
        <section className="mt-8 space-y-3">

          <p
            aria-live="polite"
            className="mb-4 text-sm text-zinc-400"
          >
            {tracks.length} morceau(x)
          </p>

          {tracks.map(track => {
            const playing =
              audio.currentTrack?.id === track.id &&
              audio.isPlaying;

            return (
              <article
                key={track.id}
                className="flex items-center gap-3 rounded-2xl border border-white/5 bg-[#151517] p-3 hover:bg-[#202024]"
              >
                <Image
                  src={track.coverUrl || "/default-cover.svg"}
                  alt=""
                  width={60}
                  height={60}
                  className="h-15 w-15 shrink-0 rounded-xl object-cover"
                />

                <div className="min-w-0 flex-1">

                  <Link
                    href={`/catalog/${encodeURIComponent(track.id)}`}
                    className="block truncate text-sm font-bold hover:text-orange-400"
                  >
                    {track.title}
                  </Link>

                  <p className="mt-1 truncate text-xs text-zinc-400">
                    {track.artist}
                  </p>

                  <p className="mt-1 truncate text-xs text-orange-300">
                    {track.genre}
                  </p>

                </div>

                <button
                  type="button"
                  aria-label={`${playing ? "Pause" : "Écouter"} ${track.title}`}
                  onClick={() => {
                    if (audio.currentTrack?.id === track.id) {
                      audio.togglePlay();
                    } else {
                      audio.playTrack(track);
                    }
                  }}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ff783e] text-black"
                >
                  {playing
                    ? <Pause size={19} fill="currentColor" />
                    : <Play size={19} fill="currentColor" />}
                </button>

                <button
                  type="button"
                  aria-label={`Retirer des favoris ${track.title}`}
                  onClick={() => toggleFavorite(track.id)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-orange-400 hover:bg-white/10"
                >
                  <Heart size={19} fill="currentColor" />
                </button>

              </article>
            );
          })}

        </section>
      )}

      <aside className="mt-8 flex items-start gap-3 rounded-xl border border-teal-400/10 bg-teal-500/5 p-4">

        <ShieldCheck
          size={21}
          className="shrink-0 text-teal-400"
        />

        <div className="text-xs leading-relaxed text-zinc-300">
          Vos favoris sont conservés uniquement dans ce
          navigateur, indépendamment de votre historique
          musical. Aucun compte ni transfert vers un serveur
          ne sont nécessaires.

          <Link
            href="/legal/confidentialite"
            className="mt-2 block text-orange-300 hover:underline"
          >
            Politique de confidentialité
          </Link>
        </div>

      </aside>

      <section className="mt-6 rounded-2xl border border-white/10 p-5">
        <h2 className="font-bold">
          Votre musique sur tous vos appareils
        </h2>

        <p className="mt-2 text-xs text-zinc-400">
          La synchronisation avec un compte personnel sera
          disponible après intégration de notre service
          d&apos;authentification.
        </p>
      </section>

    </main>
  );
}
