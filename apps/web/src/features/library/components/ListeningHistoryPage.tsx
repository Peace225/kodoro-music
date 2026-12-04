"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  History,
  Play,
  Pause,
  Trash2,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";

import { useAudio } from "@/context/AudioContext";
import { usePrivacyPreferences } from "@/features/privacy/hooks/usePrivacyPreferences";
import {
  openPrivacyPreferences,
  PRIVACY_EVENT,
} from "@/features/privacy/services/privacyStorage";


import {
  getListeningHistory,
  clearListeningHistory,
  HISTORY_EVENT,
  type ListeningEntry,
} from "../services/listeningHistory";

export function ListeningHistoryPage() {
  const audio = useAudio();

  const {
    ready: privacyReady,
    historyAllowed,
  } = usePrivacyPreferences();


  const [entries, setEntries] =
    useState<ListeningEntry[]>([]);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function refresh() {
      setEntries(getListeningHistory());
      setReady(true);
    }

    refresh();

    window.addEventListener(HISTORY_EVENT, refresh);
    window.addEventListener(PRIVACY_EVENT, refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener(HISTORY_EVENT, refresh);
      window.removeEventListener(PRIVACY_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  function clearHistory() {
    if (!window.confirm(
      "Effacer votre historique d'écoute ?"
    )) return;

    if (clearListeningHistory()) {
      setEntries([]);
      setError("");
    } else {
      setError("Impossible d'effacer l'historique.");
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">

      <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
        Ma bibliothèque
      </p>

      <h1 className="mt-3 text-3xl font-black sm:text-4xl">
        Écoutés récemment
      </h1>

      <p className="mt-3 text-sm text-zinc-400">
        Retrouvez les morceaux qui vous ont accompagné.
      </p>

      {privacyReady && !historyAllowed && (
        <aside className="mt-6 rounded-xl border border-orange-400/20 bg-orange-500/5 p-5">
          <h2 className="font-bold">
            Historique désactivé
          </h2>

          <p className="mt-3 text-sm text-zinc-300">
            Autorisez la conservation locale de votre
            historique pour retrouver vos prochaines écoutes.
          </p>

          <button
            type="button"
            onClick={openPrivacyPreferences}
            className="mt-4 rounded-xl bg-[#ff783e] px-4 py-3 text-xs font-bold text-black"
          >
            Gérer mes préférences
          </button>
        </aside>
      )}

      {!ready || !privacyReady ? (
        <p role="status" className="mt-8 text-zinc-400">
          Chargement de votre historique...
        </p>
      ) : !historyAllowed ? null : entries.length === 0 ? (

        <section className="mt-8 rounded-[28px] border border-white/10 bg-[#151517] px-6 py-20 text-center">

          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-orange-500/10 text-orange-400">
            <History size={36} />
          </div>

          <h2 className="mt-6 text-2xl font-bold">
            Votre histoire musicale commence ici.
          </h2>

          <p className="mt-3 text-sm text-zinc-400">
            Les morceaux écoutés apparaîtront dans cet espace.
          </p>

          <Link
            href="/catalog"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-6 py-3 text-sm font-bold text-black"
          >
            Découvrir la musique
            <ArrowUpRight size={16} />
          </Link>

        </section>

      ) : (

        <section className="mt-8">

          <div className="mb-5 flex items-center justify-between gap-3">

            <h2 className="text-lg font-bold">
              {entries.length} morceau(x)
            </h2>

            <button
              type="button"
              onClick={clearHistory}
              className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:text-rose-300"
            >
              <Trash2 size={15} />
              Effacer
            </button>

          </div>

          {error && (
            <p role="alert" className="mb-4 text-sm text-rose-300">
              {error}
            </p>
          )}

          <div className="space-y-2">

            {entries.map(({ track, playedAt }) => {
              const playing =
                audio.currentTrack?.id === track.id &&
                audio.isPlaying;

              return (
                <article
                  key={track.id}
                  className="flex items-center gap-3 rounded-xl border border-white/5 bg-[#151517] p-3 transition hover:bg-[#202024]"
                >

                  <Image
                    src={track.coverUrl || "/default-cover.svg"}
                    alt=""
                    width={52}
                    height={52}
                    className="h-13 w-13 shrink-0 rounded-lg object-cover"
                  />

                  <div className="min-w-0 flex-1">

                    <Link
                      href={`/catalog/${track.id}`}
                      className="block truncate text-sm font-bold hover:text-orange-400"
                    >
                      {track.title}
                    </Link>

                    <p className="mt-1 truncate text-xs text-zinc-400">
                      {track.artist}
                    </p>

                    <p className="mt-1 text-[11px] text-zinc-400">
                      {new Date(playedAt).toLocaleString("fr-FR")}
                    </p>

                  </div>

                  <button
                    type="button"
                    aria-label={
                      playing
                        ? `Pause ${track.title}`
                        : `Lire ${track.title}`
                    }
                    onClick={() => {
                      if (audio.currentTrack?.id === track.id) {
                        audio.togglePlay();
                      } else {
                        audio.playTrack(track);
                      }
                    }}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-500/10 text-orange-400 hover:bg-[#ff783e] hover:text-black"
                  >
                    {playing
                      ? <Pause size={18} fill="currentColor" />
                      : <Play size={18} fill="currentColor" />}
                  </button>

                </article>
              );
            })}

          </div>

        </section>

      )}

      <div className="mt-8 flex items-start gap-3 rounded-xl border border-teal-400/10 bg-teal-500/5 p-4">
        <ShieldCheck
          size={20}
          className="shrink-0 text-teal-400"
        />

        <p className="text-xs leading-relaxed text-zinc-300">
          Votre historique est conservé uniquement sur cet
          appareil. Vous pouvez le supprimer à tout moment.
          La synchronisation avec un compte sera disponible
          après intégration de l&apos;authentification.
        </p>
      </div>

    </main>
  );
}
