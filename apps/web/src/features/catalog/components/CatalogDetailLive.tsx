"use client";

import {PublicExcerptButton} from "./PublicExcerptButton";
import {ArtistPublishedTracks} from "./ArtistPublishedTracks";
import {LocalTestPurchaseButton} from "./LocalTestPurchaseButton";
import { useEffect, useState } from "react";

import Link from "next/link";
import { ListenerFavoriteButton } from "@/features/library/components/ListenerFavoriteButton";
import { AddToListenerPlaylist } from "@/features/library/components/AddToListenerPlaylist";

import {
  ArrowLeft,
  ArrowUpRight,
  Disc3,
  UserRound,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  catalogApi,
  CatalogApiError,
} from "../services/catalog-api";

import type {
  CatalogArtistDetail,
  CatalogReleaseDetail,
  CatalogRecordingDetail,
  CatalogArtistCredit,
} from "../services/catalog-contract";

type Kind = "release" | "artist" | "recording";

type Detail =
  | {
      kind: "release";
      data: CatalogReleaseDetail;
    }
  | {
      kind: "artist";
      data: CatalogArtistDetail;
    }
  | {
      kind: "recording";
      data: CatalogRecordingDetail;
    };

type State =
  | {
      key: string;
      status: "success";
      detail: Detail;
    }
  | {
      key: string;
      status: "error";
      message: string;
      missing: boolean;
    };

const typeLabels = {
  SINGLE: "Single",
  EP: "EP",
  ALBUM: "Album",
};

function durationText(seconds: number | null) {
  if (seconds === null) {
    return "Durée non renseignée";
  }

  return `${Math.floor(seconds / 60)}:${String(
    seconds % 60
  ).padStart(2, "0")}`;
}

async function loadDetail(
  kind: Kind,
  identifier: string,
  page: number,
  signal: AbortSignal
): Promise<Detail> {
  const pagination = {
    page,
    limit: 20,
  };

  switch (kind) {
    case "release":
      return {
        kind,
        data: await catalogApi.release(
          identifier,
          pagination,
          signal
        ),
      };

    case "artist":
      return {
        kind,
        data: await catalogApi.artist(
          identifier,
          pagination,
          signal
        ),
      };

    case "recording":
      return {
        kind,
        data: await catalogApi.recording(
          identifier,
          pagination,
          signal
        ),
      };
  }
}

function Credits({
  artists,
}: {
  artists: CatalogArtistCredit[];
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-black">
        Crédits artistes
      </h2>

      {artists.length === 0 ? (
        <p className="text-sm text-zinc-400">
          Aucun crédit disponible sur cette page.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {artists.map((artist) => (
            <Link
              key={`${artist.artist_id}-${artist.role}`}
              href={`/catalog/artists/${artist.slug}`}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#161619] p-4 hover:border-orange-400/50"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-500/10">
                <UserRound
                  aria-hidden="true"
                  className="text-orange-400"
                  size={20}
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {artist.stage_name}
                </p>

                <p className="text-xs text-zinc-400">
                  {artist.role}
                </p>
              </div>

              <ArrowUpRight
                aria-hidden="true"
                size={16}
              />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function ReleaseContent({
  data,
}: {
  data: CatalogReleaseDetail;
}) {
  const { release, tracks, artists } = data;

  return (
    <>
      <header className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-[#39251e] to-[#161619] p-6 sm:flex-row sm:items-center sm:p-10">

        <div className="grid aspect-square w-full max-w-52 shrink-0 place-items-center rounded-2xl bg-black/20">
          <Disc3
            aria-hidden="true"
            size={90}
            className="text-orange-300/70"
          />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-bold text-orange-400">
            {typeLabels[release.type]}
          </p>

          <h1 className="mt-2 break-words text-3xl font-black sm:text-5xl">
            {release.title}
          </h1>

          <div className="mt-3">
            <ListenerFavoriteButton kind="RELEASE" targetId={release.id} title={release.title} />
            <LocalTestPurchaseButton releaseId={release.id} releaseSlug={release.slug} title={release.title}/>

          </div>

          <p className="mt-4 text-sm text-zinc-300">
            {release.track_count} piste(s)
          </p>

          {release.release_date && (
            <p className="mt-1 text-sm text-zinc-400">
              Sortie : {release.release_date}
            </p>
          )}

          {release.description && (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
              {release.description}
            </p>
          )}
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-black">
          Liste des pistes
        </h2>

        {tracks.items.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Aucune piste disponible sur cette page.
          </p>
        ) : (
          <ol className="space-y-2">
            {tracks.items.map((track) => (
              <li
                key={`${track.disc_number}-${track.track_number}`}
                className="rounded-xl border border-white/10 bg-[#161619]"
              >
                <Link
                  href={`/catalog/recordings/${track.recording_id}`}
                  className="flex items-center gap-4 p-4 hover:text-orange-300"
                >
                  <span className="w-10 shrink-0 text-sm text-zinc-400">
                    {track.disc_number}.{track.track_number}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      {track.title}
                    </p>

                    {track.genre_name && (
                      <p className="mt-1 text-xs text-zinc-400">
                        {track.genre_name}
                      </p>
                    )}
                  </div>

                  <span className="text-xs text-zinc-400">
                    {durationText(track.duration_seconds)}
                  </span>

                  <ArrowUpRight
                    aria-hidden="true"
                    size={16}
                  />
                </Link>
                <div className="px-4 pb-4"><PublicExcerptButton key={track.recording_id} recordingId={track.recording_id}/></div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Credits artists={artists.items} />
    </>
  );
}

function ArtistContent({
  data,
}: {
  data: CatalogArtistDetail;
}) {
  const { artist, releases } = data;

  return (
    <>
      <header className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-[#39251e] to-[#161619] p-6 sm:flex-row sm:items-center sm:p-10">

        <div className="grid aspect-square w-full max-w-48 shrink-0 place-items-center rounded-full bg-black/20">
          <UserRound
            aria-hidden="true"
            className="text-orange-300/70"
            size={80}
          />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-bold text-orange-400">
            Artiste
          </p>

          <h1 className="mt-2 break-words text-3xl font-black sm:text-5xl">
            {artist.stage_name}
          </h1>

          {artist.country_code && (
            <p className="mt-3 text-sm text-zinc-400">
              {artist.country_code}
            </p>
          )}

          {artist.biography && (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
              {artist.biography}
            </p>
          )}
        </div>
      </header>

      <ArtistPublishedTracks key={artist.id+":"+releases.pagination.page} artistId={artist.id} artistSlug={artist.slug} releases={releases.items}/>

      <section aria-label="Discographie" className="space-y-4">
        <h2 className="text-xl font-black">
          Discographie
        </h2>

        {releases.items.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Aucune publication disponible sur cette page.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {releases.items.map((release) => (
              <Link
                key={release.id}
                href={`/catalog/releases/${release.slug}`}
                className="rounded-2xl border border-white/10 bg-[#161619] p-3 hover:border-orange-400/50"
              >
                <div className="grid aspect-square place-items-center rounded-xl bg-gradient-to-br from-[#43251a] to-[#151518]">
                  <Disc3
                    aria-hidden="true"
                    className="text-orange-300/70"
                    size={52}
                  />
                </div>

                <p className="mt-3 text-xs text-orange-300">
                  {typeLabels[release.type]}
                </p>

                <h3 className="mt-1 font-bold">
                  {release.title}
                </h3>

                <p className="mt-1 text-xs text-zinc-400">
                  {release.track_count} piste(s)
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function RecordingContent({
  data,
}: {
  data: CatalogRecordingDetail;
}) {
  const { recording, artists } = data;

  return (
    <>
      <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#39251e] to-[#161619] p-6 sm:p-10">

        <Disc3
          aria-hidden="true"
          className="mb-5 text-orange-400"
          size={48}
        />

        <p className="text-sm font-bold text-orange-400">
          Enregistrement musical
        </p>

        <h1 className="mt-2 break-words text-3xl font-black sm:text-5xl">
          {recording.title}
        </h1>

        <div className="mt-3">
          <ListenerFavoriteButton kind="RECORDING" targetId={recording.id} title={recording.title} />
          <div className="mt-2"><AddToListenerPlaylist recordingId={recording.id} /></div>
          <PublicExcerptButton key={recording.id} recordingId={recording.id}/>
        </div>

        <dl className="mt-6 space-y-3 text-sm">
          <div>
            <dt className="text-zinc-400">Durée</dt>
            <dd>{durationText(recording.duration_seconds)}</dd>
          </div>

          {recording.genre_name && (
            <div>
              <dt className="text-zinc-400">Genre</dt>
              <dd>{recording.genre_name}</dd>
            </div>
          )}
        </dl>
      </header>

      <Credits artists={artists.items} />
    </>
  );
}

export function CatalogDetailLive({
  kind,
  identifier,
}: {
  kind: Kind;
  identifier: string;
}) {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<State | null>(null);

  const key = JSON.stringify([
    kind,
    identifier,
    page,
    retry,
  ]);

  useEffect(() => {
    const controller = new AbortController();

    void loadDetail(
      kind,
      identifier,
      page,
      controller.signal
    ).then((detail) => {
      if (!controller.signal.aborted) {
        setState({
          key,
          status: "success",
          detail,
        });
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setState({
          key,
          status: "error",
          message: error instanceof CatalogApiError
            ? error.message
            : "Fiche musicale temporairement indisponible.",
          missing:
            error instanceof CatalogApiError &&
            error.status === 404,
        });
      }
    });

    return () => controller.abort();
  }, [kind, identifier, page, retry, key]);

  const current = state?.key === key ? state : null;

  const detail =
    current?.status === "success"
      ? current.detail
      : null;

  const hasMore = detail
    ? detail.kind === "release"
      ? detail.data.tracks.pagination.hasMore ||
        detail.data.artists.pagination.hasMore
      : detail.kind === "artist"
      ? detail.data.releases.pagination.hasMore
      : detail.data.artists.pagination.hasMore
    : false;

  return (
    <main className="mx-auto max-w-[1200px] space-y-8 px-4 py-6 sm:px-6">

      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 text-sm text-orange-400"
      >
        <ArrowLeft size={18} />
        Retour au catalogue
      </Link>

      {!current && (
        <div
          role="status"
          className="rounded-2xl border border-white/10 p-10 text-center"
        >
          <RefreshCw
            aria-hidden="true"
            className="mx-auto mb-4 text-orange-400 motion-safe:animate-spin"
          />

          Chargement de la fiche musicale…
        </div>
      )}

      {current?.status === "error" && (
        <section
          role="alert"
          className="rounded-2xl border border-white/10 bg-[#161619] p-10 text-center"
        >
          <Disc3
            aria-hidden="true"
            className="mx-auto mb-4 text-orange-400"
            size={40}
          />

          <h1 className="text-xl font-bold">
            {current.missing
              ? "Contenu musical introuvable"
              : "Fiche indisponible"}
          </h1>

          <p className="mt-3 text-sm text-zinc-400">
            {current.message}
          </p>

          {!current.missing && (
            <button
              onClick={() => setRetry((n) => n + 1)}
              className="mt-5 rounded-full bg-orange-500 px-5 py-2 text-sm font-bold text-black"
            >
              Réessayer
            </button>
          )}
        </section>
      )}

      {detail?.kind === "release" && (
        <ReleaseContent data={detail.data} />
      )}

      {detail?.kind === "artist" && (
        <ArtistContent data={detail.data} />
      )}

      {detail?.kind === "recording" && (
        <RecordingContent data={detail.data} />
      )}

      {detail && (page > 1 || hasMore) && (
        <nav
          aria-label="Pagination de la fiche"
          className="flex items-center justify-center gap-4"
        >
          <button
            disabled={page <= 1}
            aria-label="Page précédente"
            onClick={() => setPage((n) => n - 1)}
            className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
          >
            <ChevronLeft size={20} />
          </button>

          <span className="text-sm text-zinc-400">
            Page {page}
          </span>

          <button
            disabled={!hasMore || page >= 1000}
            aria-label="Page suivante"
            onClick={() => setPage((n) => n + 1)}
            className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
          >
            <ChevronRight size={20} />
          </button>
        </nav>
      )}
    </main>
  );
}
