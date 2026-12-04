"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  Play,
  Pause,
  ListPlus,
  Share2,
  ShieldCheck,
  ArrowLeft,
  Check,
} from "lucide-react";

import { useAudio } from "@/context/AudioContext";
import type { Track } from "@/hooks/useAudioPlayer";

import {
  formatTrackDuration,
} from "@/features/discovery/services/chartService";

interface TrackDetailProps {
  track: Track;
  related: Track[];
}

export function TrackDetail({
  track,
  related,
}: TrackDetailProps) {
  const audio = useAudio();
  const [message, setMessage] = useState("");

  const selected =
    audio.currentTrack?.id === track.id;

  const playing =
    selected && audio.isPlaying;

  const queued = audio.queue.some(
    item => item.id === track.id
  );

  const duration = selected
    ? audio.duration || track.duration
    : track.duration;

  async function share() {
    setMessage("");

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: track.title,
          text: `${track.title} — ${track.artist}`,
          url: window.location.href,
        });

        setMessage("Partage terminé.");
        return;
      }

      await navigator.clipboard.writeText(
        window.location.href
      );

      setMessage("Lien copié.");

    } catch (error) {
      if (
        error instanceof DOMException &&
        error.name === "AbortError"
      ) return;

      setMessage(
        "Partage indisponible. Copiez le lien depuis votre navigateur."
      );
    }
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl space-y-8 px-4 py-6 sm:px-6">

      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 text-sm text-zinc-300 hover:text-orange-400"
      >
        <ArrowLeft size={17} />
        Retour au catalogue
      </Link>

      <section className="grid min-w-0 grid-cols-1 gap-6 rounded-3xl border border-white/10 bg-zinc-900 p-5 md:grid-cols-[220px_minmax(0,1fr)] md:p-8">

        <Image
          src={track.coverUrl || "/default-cover.svg"}
          alt=""
          width={400}
          height={400}
          priority
          className="mx-auto aspect-square w-full max-w-[280px] rounded-2xl object-cover"
        />

        <div className="min-w-0 self-center">

          <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
            {track.genre || "Musique"}
          </p>

          <h1 className="mt-3 break-words text-3xl font-black sm:text-5xl">
            {track.title}
          </h1>

          <Link
            href={`/search?q=${encodeURIComponent(track.artist)}`}
            className="mt-3 inline-block text-lg text-zinc-300 hover:text-orange-400"
          >
            {track.artist}
          </Link>

          <p className="mt-4 text-xs leading-relaxed text-zinc-400">
            Métadonnées de démonstration.
            Le fichier audio associé sert à tester le lecteur.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">

            <button
              type="button"
              onClick={() => {
                if (selected) audio.togglePlay();
                else audio.playTrack(track);
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#ff783e] px-5 py-3 text-sm font-bold text-black"
            >
              {playing
                ? <Pause size={18} />
                : <Play size={18} />}

              {playing ? "Pause" : "Écouter"}
            </button>

            <button
              type="button"
              disabled={queued}
              onClick={() => audio.addToQueue(track)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 px-4 py-3 text-xs font-bold disabled:opacity-50"
            >
              {queued
                ? <Check size={16} />
                : <ListPlus size={16} />}

              {queued
                ? "Dans la file"
                : "Ajouter à la file"}
            </button>

            <button
              type="button"
              onClick={share}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 px-4 py-3 text-xs font-bold"
            >
              <Share2 size={16} />
              Partager
            </button>

          </div>

          <p
            role="status"
            className="mt-3 text-xs text-zinc-300"
          >
            {message}
          </p>

        </div>

      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-900 p-5">

        <h2 className="text-xl font-black">
          Informations musicales
        </h2>

        <dl className="mt-5 space-y-4 text-sm">

          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Durée</dt>
            <dd>{formatTrackDuration(duration)}</dd>
          </div>

          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Statistiques</dt>
            <dd>Non disponibles</dd>
          </div>

          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Droits musicaux</dt>
            <dd>Non vérifiés</dd>
          </div>

        </dl>

        <Link
          href="/legal/licences"
          className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-orange-400"
        >
          <ShieldCheck size={18} />
          Comprendre les droits et licences
        </Link>

        <p className="mt-4 text-xs text-zinc-400">
          Les achats et téléchargements ne sont pas disponibles
          dans cette démonstration.
        </p>

        <Link
          href="/catalog"
          className="mt-3 inline-block text-xs font-semibold text-orange-400"
        >
          Gérer mes favoris dans le catalogue
        </Link>

      </section>

      <section className="space-y-4">

        <h2 className="text-xl font-black">
          Autres découvertes musicales
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

          {related.map(item => (
            <Link
              key={item.id}
              href={`/catalog/${encodeURIComponent(item.id)}`}
              className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-zinc-900 p-3 hover:border-orange-400/40"
            >

              <Image
                src={item.coverUrl || "/default-cover.svg"}
                alt=""
                width={48}
                height={48}
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
              />

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">
                  {item.title}
                </p>

                <p className="mt-1 truncate text-xs text-zinc-400">
                  {item.artist}
                </p>
              </div>

            </Link>
          ))}

        </div>

      </section>

    </main>
  );
}
