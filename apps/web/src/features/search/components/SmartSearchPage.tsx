"use client";

import { useMemo, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  Search,
  SearchX,
  Play,
  Pause,
  Disc3,
  ListPlus,
  Check,
  X,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import { INITIAL_TRACKS } from "@/data/catalogData";
import { EDITORIAL_COLLECTIONS } from "@/data/editorialCollections";
import { useAudio } from "@/context/AudioContext";
import type { Track } from "@/hooks/useAudioPlayer";

import {
  normalizeSearch,
  searchMusic,
  searchArtists,
  searchGenres,
} from "../services/musicSearch";

type Tab =
  | "all"
  | "tracks"
  | "artists"
  | "playlists"
  | "genres";

const tabs: { id: Tab; label: string }[] = [
  { id: "all", label: "Tout" },
  { id: "tracks", label: "Titres" },
  { id: "artists", label: "Artistes" },
  { id: "playlists", label: "Playlists" },
  { id: "genres", label: "Genres" },
];

export function SmartSearchPage({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const audio = useAudio();
  const reduced = useReducedMotion();

  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<Tab>("all");

  const tracks = useMemo(
    () => searchMusic(INITIAL_TRACKS, query),
    [query]
  );

  const artists = useMemo(
    () => searchArtists(INITIAL_TRACKS, query),
    [query]
  );

  const genres = useMemo(
    () => searchGenres(INITIAL_TRACKS, query),
    [query]
  );

  const playlists = useMemo(() => {
    const tokens = normalizeSearch(query)
      .split(" ")
      .filter(Boolean);

    return EDITORIAL_COLLECTIONS.filter(collection => {
      const text = normalizeSearch(
        `${collection.title} ${collection.genre} ${collection.description}`
      );

      return tokens.every(token => text.includes(token));
    });
  }, [query]);

  const showTracks = tab === "all" || tab === "tracks";
  const showArtists = tab === "all" || tab === "artists";
  const showGenres = tab === "all" || tab === "genres";
  const showPlaylists = tab === "all" || tab === "playlists";

  const count =
    (showTracks ? tracks.length : 0) +
    (showArtists ? artists.length : 0) +
    (showGenres ? genres.length : 0) +
    (showPlaylists ? playlists.length : 0);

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

  function playCollection(items: Track[]) {
    const first = items[0];

    if (!first) return;

    audio.replaceQueue(items);
    audio.playTrack(first);
  }

  return (
    <main className="mx-auto max-w-7xl min-w-0 space-y-9 px-4 py-8 sm:px-8">

      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-orange-400">
          RECHERCHE KÖDÖRÖ
        </p>

        <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
          Explorez votre univers musical.
        </h1>

        <p className="mt-3 text-sm text-zinc-400">
          Retrouvez les titres, artistes, genres et sélections musicales.
        </p>
      </header>

      <section className="space-y-4">

        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#18181b] px-5 py-4 focus-within:border-orange-400">

          <Search size={23} className="shrink-0 text-orange-400" />

          <input
            ref={inputRef}
            id="smart-search-input"
            type="search"
            aria-label="Recherche musicale"
            placeholder="Un titre, un artiste, un genre..."
            value={query}
            maxLength={150}
            onChange={e => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />

          {query && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="rounded-full p-2 hover:bg-white/10"
            >
              <X size={18} />
            </button>
          )}

        </div>

        <nav
          aria-label="Catégories de recherche"
          className="flex flex-wrap gap-2"
        >
          {tabs.map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-full px-5 py-2.5 text-xs font-bold transition ${
                tab === item.id
                  ? "bg-[#ff783e] text-black"
                  : "border border-white/10 bg-white/5 text-zinc-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <p role="status" className="text-xs text-zinc-400">
          {count} résultat(s) dans le catalogue de démonstration
        </p>

      </section>

      {count === 0 && (
        <section className="rounded-[28px] border border-white/10 bg-[#151517] p-10 text-center">

          <SearchX
            size={46}
            className="mx-auto text-orange-400"
          />

          <h2 className="mt-5 text-xl font-bold">
            Aucun résultat
          </h2>

          <p className="mt-3 text-sm text-zinc-400">
            Essayez un autre titre, artiste ou genre musical.
          </p>

          <button
            type="button"
            onClick={() => {
              setQuery("");
              setTab("all");
              inputRef.current?.focus();
            }}
            className="mt-6 rounded-full bg-[#ff783e] px-6 py-3 text-sm font-bold text-black"
          >
            Réinitialiser
          </button>

        </section>
      )}

      {showTracks && tracks.length > 0 && (
        <section>

          <h2 className="mb-5 text-xl font-black">
            Titres musicaux
          </h2>

          <div className="space-y-2">

            {tracks.map(({ track }, index) => {
              const queued = audio.queue.some(
                item => item.id === track.id
              );

              return (
                <motion.article
                  key={track.id}
                  initial={reduced ? false : {
                    opacity: 0,
                    y: 8,
                  }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: reduced ? 0 : 0.25,
                    delay: reduced ? 0 : Math.min(index * 0.03, 0.2),
                  }}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    playing(track)
                      ? "border-orange-400/30 bg-orange-500/5"
                      : "border-white/5 bg-[#151517]"
                  }`}
                >

                  <Image
                    src={track.coverUrl || "/default-cover.svg"}
                    alt=""
                    width={48}
                    height={48}
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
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

                    <p className="mt-1 truncate text-[11px] text-orange-300">
                      {track.genre}
                    </p>

                  </div>

                  <button
                    type="button"
                    disabled={queued}
                    aria-label={
                      queued
                        ? `${track.title} est dans la file`
                        : `Ajouter ${track.title} à la file`
                    }
                    onClick={() => audio.addToQueue(track)}
                    className="rounded-full p-2 text-zinc-400 hover:bg-white/10 disabled:text-teal-400"
                  >
                    {queued
                      ? <Check size={18} />
                      : <ListPlus size={18} />}
                  </button>

                  <button
                    type="button"
                    aria-label={`${playing(track) ? "Pause" : "Écouter"} ${track.title}`}
                    onClick={() => play(track)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-orange-500/10 text-orange-400 hover:bg-[#ff783e] hover:text-black"
                  >
                    {playing(track)
                      ? <Pause size={19} fill="currentColor" />
                      : <Play size={19} fill="currentColor" />}
                  </button>

                </motion.article>
              );
            })}

          </div>
        </section>
      )}

      {showArtists && artists.length > 0 && (
        <section>

          <h2 className="mb-5 text-xl font-black">
            Artistes
          </h2>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">

            {artists.map(artist => (
              <article
                key={artist.name}
                className="rounded-2xl border border-white/10 bg-[#151517] p-4 text-center"
              >

                <Image
                  src={artist.coverUrl || "/default-cover.svg"}
                  alt=""
                  width={100}
                  height={100}
                  className="mx-auto h-24 w-24 rounded-full object-cover"
                />

                <h3 className="mt-4 truncate text-sm font-bold">
                  {artist.name}
                </h3>

                <p className="mt-2 text-xs text-zinc-400">
                  {artist.tracks.length} titre(s)
                </p>

                <button
                  type="button"
                  onClick={() => playCollection(artist.tracks)}
                  className="mt-4 rounded-full bg-orange-500/10 px-4 py-2 text-xs font-semibold text-orange-400"
                >
                  Écouter
                </button>

              </article>
            ))}

          </div>
        </section>
      )}

      {showPlaylists && playlists.length > 0 && (
        <section>

          <h2 className="mb-5 text-xl font-black">
            Playlists éditoriales
          </h2>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">

            {playlists.map(collection => {
              const items = INITIAL_TRACKS.filter(
                track => track.genre === collection.genre
              );

              return (
                <article
                  key={collection.title}
                  style={{
                    backgroundColor: `${collection.color}12`,
                  }}
                  className="rounded-2xl border border-white/10 p-5"
                >

                  <Disc3
                    size={29}
                    style={{ color: collection.color }}
                  />

                  <h3 className="mt-5 text-lg font-bold">
                    {collection.title}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {collection.description}
                  </p>

                  <p className="mt-3 text-xs text-zinc-400">
                    {items.length} titre(s) démo
                  </p>

                  <button
                    type="button"
                    disabled={!items.length}
                    onClick={() => playCollection(items)}
                    style={{ color: collection.color }}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-xs font-bold disabled:opacity-40"
                  >
                    <Play size={14} />
                    Écouter
                  </button>

                </article>
              );
            })}

          </div>
        </section>
      )}

      {showGenres && genres.length > 0 && (
        <section>

          <h2 className="mb-5 text-xl font-black">
            Genres musicaux
          </h2>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">

            {genres.map(genre => (
              <button
                key={genre.name}
                type="button"
                onClick={() => {
                  setQuery(genre.name);
                  setTab("tracks");
                }}
                className="rounded-2xl border border-orange-400/15 bg-orange-500/5 p-5 text-left transition hover:bg-orange-500/10"
              >

                <Disc3 size={23} className="text-orange-400" />

                <span className="mt-4 block text-sm font-bold">
                  {genre.name}
                </span>

                <span className="mt-2 block text-xs text-zinc-400">
                  {genre.tracks.length} titre(s)
                </span>

              </button>
            ))}

          </div>
        </section>
      )}

      <p className="border-t border-white/10 pt-5 text-xs leading-relaxed text-zinc-400">
        Recherche textuelle locale. Les noms du catalogue sont fictifs,
        les illustrations sont indicatives et les fichiers audio de test
        ne sont pas attribués aux artistes affichés.
        Aucun service externe d&apos;intelligence artificielle
        n&apos;est actuellement connecté.
      </p>

    </main>
  );
}
