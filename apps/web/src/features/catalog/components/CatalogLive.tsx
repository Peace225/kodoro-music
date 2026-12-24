"use client";

import Link from "next/link";
import {CatalogMarketFilter} from "./CatalogMarketFilter";
import {marketLabel,type MarketFilter} from "../data/catalog-market";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  Disc3,
  Search,
  X,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  UserRound,
  RefreshCw,
} from "lucide-react";

import {
  catalogApi,
  CatalogApiError,
} from "../services/catalog-api";

import type {
  CatalogReleaseType,
  CatalogRelease,
  CatalogArtist,
  CatalogResponse,
} from "../services/catalog-contract";

type Tab = "all" | CatalogReleaseType | "artists";

type Listing =
  | {
      kind: "releases";
      page: CatalogResponse<"releases">;
    }
  | {
      kind: "artists";
      page: CatalogResponse<"artists">;
    };

type LoadState<T> =
  | {
      key: string;
      status: "success";
      data: T;
    }
  | {
      key: string;
      status: "error";
      message: string;
    };

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "all", label: "Tout le catalogue" },
  { id: "SINGLE", label: "Singles" },
  { id: "EP", label: "EP" },
  { id: "ALBUM", label: "Albums" },
  { id: "artists", label: "Artistes" },
];

const releaseLabels: Record<CatalogReleaseType, string> = {
  SINGLE: "Single",
  EP: "EP",
  ALBUM: "Album",
};

function errorMessage(error: unknown) {
  return error instanceof CatalogApiError
    ? error.message
    : "Catalogue musical temporairement indisponible.";
}

async function loadListing(
  tab: Tab,
  query: string,
  genre: string,
  country: MarketFilter,
  page: number,
  signal: AbortSignal
): Promise<Listing> {
  const filters = {
    page,
    limit: 20,
    ...(query ? { q: query } : {}),
    ...(country?{country}:{}),
  };

  if (tab === "artists") {
    const result = await catalogApi.artists(filters, signal);

    return {
      kind: "artists",
      page: result,
    };
  }

  const releaseFilters = {
    ...filters,
    ...(genre ? { genre } : {}),
  };

  const result =
    tab === "SINGLE"
      ? await catalogApi.singles(releaseFilters, signal)
      : tab === "EP"
      ? await catalogApi.eps(releaseFilters, signal)
      : tab === "ALBUM"
      ? await catalogApi.albums(releaseFilters, signal)
      : await catalogApi.releases(releaseFilters, signal);

  return {
    kind: "releases",
    page: result,
  };
}

function ReleaseCard({
  release,
  list,
}: {
  release: CatalogRelease;
  list: boolean;
}) {
  return (
    <article
      className={`group min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#161619] p-3 transition-colors hover:border-orange-400/40 ${
        list ? "flex items-center gap-4" : ""
      }`}
    >
      <div
        className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-[#43251a] via-[#26212a] to-[#151518] ${
          list ? "h-20 w-20" : "aspect-square"
        }`}
      >
        <Disc3
          aria-hidden="true"
          size={list ? 30 : 64}
          className="text-orange-300/70 transition-transform motion-safe:group-hover:rotate-12"
        />
      </div>

      <div className={`min-w-0 flex-1 ${list ? "" : "pt-4"}`}>
        <span className="text-xs font-semibold text-orange-300">
          {releaseLabels[release.type]}
        </span>

        <h3 className="mt-1 font-bold">
          <Link href={`/catalog/releases/${release.slug}`} className="hover:text-orange-400">{release.title}</Link>
        </h3>

        <p className="mt-2 text-xs text-zinc-400">
          {release.track_count} piste(s)
        </p>

        {release.release_date && (
          <p className="mt-1 text-xs text-zinc-400">
            Sortie : {release.release_date}
          </p>
        )}
      </div>
    </article>
  );
}

function ArtistCard({
  artist,
  list,
}: {
  artist: CatalogArtist;
  list: boolean;
}) {
  return (
    <article
      className={`min-w-0 rounded-2xl border border-white/10 bg-[#161619] p-3 transition-colors hover:border-orange-400/40 ${
        list ? "flex items-center gap-4" : ""
      }`}
    >
      <div className={`grid shrink-0 place-items-center rounded-xl bg-[#252128] ${
        list ? "h-20 w-20" : "aspect-square"
      }`}>
        <UserRound
          aria-hidden="true"
          size={list ? 30 : 56}
          className="text-orange-300/70"
        />
      </div>

      <div className={`min-w-0 flex-1 ${list ? "" : "pt-4"}`}>
        <h3 className="font-bold">
          <Link href={`/catalog/artists/${artist.slug}`} className="hover:text-orange-400">{artist.stage_name}</Link>
        </h3>

        {artist.country_code && (
          <p className="mt-1 text-xs text-zinc-400">
            {marketLabel(artist.country_code)}
          </p>
        )}

        {artist.biography && (
          <p className="mt-2 line-clamp-2 text-sm text-zinc-400">
            {artist.biography}
          </p>
        )}
      </div>
    </article>
  );
}

export function CatalogLive() {
  const [tab, setTab] = useState<Tab>("all");

  const [view, setView] = useState<"grid" | "list">("grid");

  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [searchError, setSearchError] = useState("");

  const [genre, setGenre] = useState("");
  const [country,setCountry]=useState<MarketFilter>("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);

  const [genrePage, setGenrePage] = useState(1);
  const [genreRetry, setGenreRetry] = useState(0);

  const [listing, setListing] =
    useState<LoadState<Listing> | null>(null);

  const [genres, setGenres] =
    useState<LoadState<CatalogResponse<"genres">> | null>(null);

  const listingKey = JSON.stringify([
    tab, query, genre, country, page, retry,
  ]);

  const genreKey = JSON.stringify([
    genrePage, genreRetry,
  ]);

  useEffect(() => {
    const controller = new AbortController();

    void loadListing(
      tab,
      query,
      genre,
      country,
      page,
      controller.signal
    ).then((data) => {
      if (!controller.signal.aborted) {
        setListing({
          key: listingKey,
          status: "success",
          data,
        });
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setListing({
          key: listingKey,
          status: "error",
          message: errorMessage(error),
        });
      }
    });

    return () => controller.abort();
  }, [tab, query, genre, country, page, retry, listingKey]);

  useEffect(() => {
    const controller = new AbortController();

    void catalogApi.genres(
      { page: genrePage, limit: 12 },
      controller.signal
    ).then((data) => {
      if (!controller.signal.aborted) {
        setGenres({
          key: genreKey,
          status: "success",
          data,
        });
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setGenres({
          key: genreKey,
          status: "error",
          message: errorMessage(error),
        });
      }
    });

    return () => controller.abort();
  }, [genrePage, genreRetry, genreKey]);

  const current =
    listing?.key === listingKey ? listing : null;

  const currentGenres =
    genres?.key === genreKey ? genres : null;

  const result =
    current?.status === "success"
      ? current.data
      : null;

  const resultPage = result?.page;

  function selectTab(next: Tab) {
    setTab(next);
    setPage(1);

    if (next === "artists") {
      setGenre("");
    }
  }

  function selectGenre(next: string) {
    setGenre(next);
    setPage(1);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();

    const value = input.trim();

    if (value.length === 1) {
      setSearchError(
        "Saisissez au moins deux caractères."
      );
      return;
    }

    setSearchError("");
    setQuery(value);
    setPage(1);
  }

  function clearSearch() {
    setInput("");
    setQuery("");
    setSearchError("");
    setPage(1);
  }

  function resetFilters() {
    clearSearch();
    setGenre("");
    setTab("all");
    setCountry("");
  }

  return (
    <main className="mx-auto max-w-[1500px] min-w-0 space-y-8 px-4 py-5 sm:px-6">

      <section className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#362017] via-[#201b20] to-[#111113] p-6 sm:p-12">

        <Disc3
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 top-1/2 -z-10 h-64 w-64 -translate-y-1/2 text-orange-500/10 sm:h-96 sm:w-96"
        />

        <h1 className="max-w-2xl text-3xl font-black tracking-tight sm:text-5xl">
          Votre univers musical.
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
          Découvrez les singles, EP, albums et artistes
          disponibles dans le catalogue KÖDÖRÖ MUSIC.
        </p>
      </section>

      <CatalogMarketFilter value={country} onChange={next=>{setCountry(next);setPage(1);}}/>
      <section className="space-y-4" id="search">
        <form
          onSubmit={submitSearch}
          className="space-y-3"
        >
          <label
            htmlFor="catalog-live-search"
            className="block text-sm font-bold"
          >
            Rechercher dans le catalogue
          </label>

          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#18181b] px-4 py-3 focus-within:border-orange-400">

            <Search
              size={20}
              className="shrink-0 text-zinc-400"
              aria-hidden="true"
            />

            <input
              id="catalog-live-search"
              value={input}
              maxLength={100}
              onChange={(event) => {
                setInput(event.target.value);
                setSearchError("");
              }}
              placeholder={
                tab === "artists"
                  ? "Nom d'artiste"
                  : "Titre d'une publication"
              }
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />

            {input && (
              <button
                type="button"
                aria-label="Effacer la recherche"
                onClick={clearSearch}
              >
                <X size={18} />
              </button>
            )}

            <button
              type="submit"
              className="rounded-full bg-orange-500 px-4 py-2 text-sm font-bold text-black"
            >
              Rechercher
            </button>
          </div>

          {searchError && (
            <p role="alert" className="text-sm text-orange-300">
              {searchError}
            </p>
          )}
        </form>

        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => selectTab(item.id)}
              aria-pressed={tab === item.id}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                tab === item.id
                  ? "bg-orange-500 text-black"
                  : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {tab !== "artists" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black">
              Explorer les genres
            </h2>

            {genre && (
              <button
                onClick={() => selectGenre("")}
                className="text-sm text-orange-400"
              >
                Tous les genres
              </button>
            )}
          </div>

          {!currentGenres && (
            <p role="status" className="text-sm text-zinc-400">
              Chargement des genres…
            </p>
          )}

          {currentGenres?.status === "error" && (
            <div className="rounded-xl border border-white/10 p-4">
              <p className="text-sm text-zinc-400">
                Genres temporairement indisponibles.
              </p>

              <button
                onClick={() => setGenreRetry((n) => n + 1)}
                className="mt-2 text-sm text-orange-400"
              >
                Réessayer les genres
              </button>
            </div>
          )}

          {currentGenres?.status === "success" && (
            <>
              {currentGenres.data.items.length === 0 ? (
                <p className="text-sm text-zinc-400">
                  Aucun genre disponible.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                  {currentGenres.data.items.map((item) => (
                    <button
                      key={item.id}
                      aria-pressed={genre === item.slug}
                      onClick={() => selectGenre(
                        genre === item.slug ? "" : item.slug
                      )}
                      className={`min-h-24 rounded-xl border bg-gradient-to-br from-[#39251e] to-[#18181b] p-4 text-left font-bold transition-colors ${
                        genre === item.slug
                          ? "border-orange-400 text-orange-300"
                          : "border-white/10 hover:border-orange-400"
                      }`}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              )}

              {(genrePage > 1 ||
                currentGenres.data.pagination.hasMore) && (
                <div className="flex items-center gap-3">
                  <button
                    disabled={genrePage === 1}
                    onClick={() => setGenrePage((n) => n - 1)}
                    className="text-sm text-orange-400 disabled:opacity-30"
                  >
                    Genres précédents
                  </button>

                  <button
                    disabled={
                      !currentGenres.data.pagination.hasMore ||
                      genrePage >= 1000
                    }
                    onClick={() => setGenrePage((n) => n + 1)}
                    className="text-sm text-orange-400 disabled:opacity-30"
                  >
                    Plus de genres
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <section
        aria-busy={!current}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">
              {tabs.find((item) => item.id === tab)?.label}
            </h2>

            {resultPage && (
              <p
                aria-live="polite"
                className="text-xs text-zinc-400"
              >
                {resultPage.items.length} résultat(s)
                sur cette page
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setView("grid")}
              aria-label="Vue grille"
              aria-pressed={view === "grid"}
              className={`rounded-lg p-2 ${
                view === "grid"
                  ? "bg-orange-500 text-black"
                  : "bg-white/5"
              }`}
            >
              <LayoutGrid size={18} />
            </button>

            <button
              onClick={() => setView("list")}
              aria-label="Vue liste"
              aria-pressed={view === "list"}
              className={`rounded-lg p-2 ${
                view === "list"
                  ? "bg-orange-500 text-black"
                  : "bg-white/5"
              }`}
            >
              <List size={18} />
            </button>
          </div>
        </div>

        {!current && (
          <div
            role="status"
            className="rounded-2xl border border-white/10 p-8 text-center"
          >
            <RefreshCw
              aria-hidden="true"
              className="mx-auto mb-3 text-orange-400 motion-safe:animate-spin"
            />

            Chargement du catalogue…
          </div>
        )}

        {current?.status === "error" && (
          <div
            role="alert"
            className="rounded-2xl border border-white/10 bg-[#18181b] p-8 text-center"
          >
            <p>{current.message}</p>

            <button
              onClick={() => setRetry((n) => n + 1)}
              className="mt-4 rounded-full bg-orange-500 px-5 py-2 text-sm font-bold text-black"
            >
              Réessayer
            </button>
          </div>
        )}

        {resultPage?.items.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#161619] p-10 text-center">

            <Disc3
              aria-hidden="true"
              className="mx-auto mb-4 text-orange-400"
              size={42}
            />

            <p className="font-bold">
              {query || genre
                ? "Aucun résultat pour ces filtres."
                : tab === "artists"
                ? "Aucun artiste disponible pour le moment."
                : "Aucune publication disponible pour le moment."}
            </p>

            {(query || genre) && (
              <button
                onClick={resetFilters}
                className="mt-4 text-sm text-orange-400"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        )}

        {result && result.page.items.length > 0 && (
          <div className={
            view === "grid"
              ? "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
              : "space-y-3"
          }>
            {result.kind === "releases"
              ? result.page.items.map((release) => (
                  <ReleaseCard
                    key={release.id}
                    release={release}
                    list={view === "list"}
                  />
                ))
              : result.page.items.map((artist) => (
                  <ArtistCard
                    key={artist.id}
                    artist={artist}
                    list={view === "list"}
                  />
                ))}
          </div>
        )}

        {resultPage && (
          <nav
            aria-label="Pagination du catalogue"
            className="flex items-center justify-center gap-4"
          >
            <button
              aria-label="Page précédente"
              disabled={page <= 1}
              onClick={() => setPage((n) => n - 1)}
              className="rounded-xl border border-white/10 p-2 disabled:opacity-30"
            >
              <ChevronLeft size={20} />
            </button>

            <span className="text-sm text-zinc-400">
              Page {page}
            </span>

            <button
              aria-label="Page suivante"
              disabled={
                !resultPage.pagination.hasMore ||
                page >= 1000
              }
              onClick={() => setPage((n) => n + 1)}
              className="rounded-xl border border-white/10 p-2 disabled:opacity-30"
            >
              <ChevronRight size={20} />
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
