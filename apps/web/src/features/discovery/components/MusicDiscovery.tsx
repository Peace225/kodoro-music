"use client";

import Image from "next/image";
import Link from "next/link";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  Play,
  Pause,
  ArrowUpRight,
  Headphones,
  Disc3,
  Sparkles,
} from "lucide-react";

import { INITIAL_TRACKS } from "@/data/catalogData";
import { MusicCharts } from "./MusicCharts";
import { AfricanMusicDiscovery } from "./AfricanMusicDiscovery";

import { EDITORIAL_COLLECTIONS as collections } from "@/data/editorialCollections";
import { useAudio } from "@/context/AudioContext";
import type { Track } from "@/hooks/useAudioPlayer";

const accents = [
  "#ff783e",
  "#a78bfa",
  "#16c9b5",
  "#f5b85c",
  "#38bdf8",
  "#fb7185",
];

const artists = Array.from(
  new Map(
    INITIAL_TRACKS.map(track => [track.artist, track])
  ).values()
);

export function MusicDiscovery() {
  const audio = useAudio();
  const reduced = useReducedMotion();

  function play(track: Track) {
    if (audio.currentTrack?.id === track.id) {
      audio.togglePlay();
    } else {
      audio.playTrack(track);
    }
  }

  function playing(track: Track) {
    return (
      audio.currentTrack?.id === track.id &&
      audio.isPlaying
    );
  }

  return (
    <div className="min-w-0 space-y-10">

      {/* ARTISTES POPULAIRES */}

      <section>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.25em] text-orange-400">
              Sélection artistique
            </p>

            <h2 className="mt-2 text-2xl font-black">
              Artistes à découvrir
            </h2>
          </div>

          <Link
            href="/catalog"
            className="flex items-center gap-1 text-xs text-orange-400"
          >
            Tout voir <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="flex snap-x gap-5 overflow-x-auto pb-4">

          {artists.map((artist, index) => (
            <motion.article
              key={artist.artist}
              initial={
                reduced ? false : { opacity: 0, y: 15 }
              }
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: reduced ? 0 : 0.4,
                delay: reduced ? 0 : index * 0.05,
              }}
              className="group w-[135px] shrink-0 snap-start text-center"
            >
              <Link href={`/catalog/${artist.id}`}>
                <motion.div
                  whileHover={
                    reduced ? undefined : {
                      scale: 1.05,
                      rotate: 2,
                    }
                  }
                  className="relative mx-auto aspect-square w-28 rounded-full border-2 p-1.5"
                  style={{
                    borderColor:
                      accents[index % accents.length] ??
                      "#ff783e",
                  }}
                >
                  <div className="relative h-full w-full overflow-hidden rounded-full">
                    <Image
                      src={artist.coverUrl || "/default-cover.svg"}
                      alt={`Illustration de ${artist.artist}`}
                      fill
                      sizes="112px"
                      className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-110"
                    />
                  </div>
                </motion.div>

                <h3 className="mt-3 truncate text-sm font-bold">
                  {artist.artist}
                </h3>

                <p className="mt-1 truncate text-[11px] text-zinc-500">
                  {artist.genre || "Musique"}
                </p>
              </Link>

              <button
                type="button"
                onClick={() => play(artist)}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-2 text-xs text-orange-400 hover:bg-white/10"
              >
                {playing(artist)
                  ? <Pause size={13} />
                  : <Headphones size={13} />}
                {playing(artist) ? "Pause" : "Écouter"}
              </button>
            </motion.article>
          ))}
        </div>
      </section>

      {/* KODORO CHARTS */}

      <MusicCharts tracks={INITIAL_TRACKS} />

      {/* PLAYLISTS EDITORIALES */}

      <section>
        <div className="mb-5">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.25em] text-teal-400">
            <Sparkles size={14} />
            AMBIANCES MUSICALES
          </p>

          <h2 className="mt-2 text-2xl font-black">
            Playlists et ambiances
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">

          {collections.map((collection, index) => {
            const track = INITIAL_TRACKS.find(
              item => item.genre === collection.genre
            );

            return (
              <motion.article
                key={collection.title}
                initial={
                  reduced ? false : { opacity: 0, y: 20 }
                }
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: reduced ? 0 : 0.45,
                  delay: reduced ? 0 : index * 0.05,
                }}
                whileHover={
                  reduced ? undefined : { y: -4 }
                }
                className="group relative isolate min-h-44 overflow-hidden rounded-2xl border border-white/10 p-4"
                style={{
                  backgroundColor: `${collection.color}19`,
                }}
              >
                {track?.coverUrl && (
                  <div className="absolute -bottom-8 -right-5 -z-10 h-32 w-32 rotate-12 overflow-hidden rounded-2xl opacity-50 transition-transform duration-700 motion-safe:group-hover:rotate-0">
                    <Image
                      src={track.coverUrl}
                      alt=""
                      fill
                      sizes="128px"
                      className="object-cover"
                    />
                  </div>
                )}

                <Disc3
                  size={24}
                  style={{ color: collection.color }}
                />

                <h3 className="mt-5 text-lg font-black">
                  {collection.title}
                </h3>

                <p className="mt-2 max-w-40 text-xs text-zinc-400">
                  {collection.description}
                </p>

                <button
                  type="button"
                  disabled={!track}
                  onClick={() => {
                    if (track) play(track);
                  }}
                  aria-label={`Écouter ${collection.title}`}
                  className="mt-4 flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold text-black disabled:opacity-40"
                  style={{
                    backgroundColor: collection.color,
                  }}
                >
                  {track && playing(track)
                    ? <Pause size={14} />
                    : <Play size={14} />}
                  {track && playing(track)
                    ? "Pause"
                    : "Écouter la sélection"}
                </button>
              </motion.article>
            );
          })}
        </div>

        <p className="mt-3 text-[11px] text-zinc-500">
          Sélections éditoriales provisoires.
          Les playlists complètes seront disponibles
          après intégration du catalogue réel.
        </p>
      </section>

      {/* DECOUVERTE MUSICALE AFRICAINE */}

      <AfricanMusicDiscovery />

    </div>
  );
}
