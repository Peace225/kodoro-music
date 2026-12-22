"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { listListenerFavorites, ListenerFavoritesApiError, setListenerFavorite } from "../services/listener-favorites-api";
import type { FavoriteKind, FavoritePage } from "../services/listener-favorites-contract";

const PAGE_SIZE = 20;
const MAX_PAGE = 1000;
const releaseType = { SINGLE: "Single", EP: "EP", ALBUM: "Album" } as const;
const button = "rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";

function errorText(error: unknown) {
  return error instanceof ListenerFavoritesApiError && error.status === 401
    ? "Ta session a expiré. Reconnecte-toi pour accéder à tes favoris."
    : "Impossible de synchroniser les favoris. Réessaie.";
}

function FavoritesList() {
  const [kind, setKind] = useState<FavoriteKind>("RECORDING");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ kind: FavoriteKind; page: number; revision: number; value: FavoritePage } | null>(null);
  const [problem, setProblem] = useState<{ kind: FavoriteKind; page: number; revision: number; text: string } | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const mutation = useRef<AbortController | null>(null);

  useEffect(() => () => mutation.current?.abort(), []);

  useEffect(() => {
    const controller = new AbortController();
    void listListenerFavorites(kind, page, PAGE_SIZE, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      if (page > 1 && value.items.length === 0) {
        setPage(page - 1);
        return;
      }
      setResult({ kind, page, revision, value });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setProblem({ kind, page, revision, text: errorText(error) });
    });
    return () => controller.abort();
  }, [kind, page, revision]);

  const sameRequest = (entry: { kind: FavoriteKind; page: number; revision: number } | null) =>
    entry?.kind === kind && entry.page === page && entry.revision === revision;
  const data = result && sameRequest(result) ? result.value : null;
  const loadError = problem && sameRequest(problem) ? problem.text : null;

  function select(next: FavoriteKind) {
    if (next === kind || mutation.current) return;
    setKind(next);
    setPage(1);
    setRevision(n => n + 1);
    setNotice("");
  }

  function move(next: number) {
    if (mutation.current || next < 1 || next > MAX_PAGE) return;
    setPage(next);
    setRevision(n => n + 1);
    setNotice("");
  }

  async function remove(id: string, title: string) {
    if (mutation.current) return;
    const controller = new AbortController();
    mutation.current = controller;
    setPendingId(id);
    setNotice("");
    try {
      await setListenerFavorite(kind, id, false, controller.signal);
      if (controller.signal.aborted) return;
      setNotice(title + " retiré des favoris.");
      setRevision(n => n + 1);
    } catch (error) {
      if (!controller.signal.aborted) setNotice(error instanceof ListenerFavoritesApiError && error.status === 404
        ? "Ce contenu n’est plus disponible."
        : errorText(error));
      if (!controller.signal.aborted && error instanceof ListenerFavoritesApiError) {
        if (error.status === 404) setRevision(n => n + 1);
        if (error.status === 401) {
          setNotice("");
          setProblem({ kind, page, revision, text: errorText(error) });
        }
      }
    } finally {
      if (mutation.current === controller) mutation.current = null;
      if (!controller.signal.aborted) setPendingId(null);
    }
  }

  return <>
    <div role="group" aria-label="Type de favoris" className="mb-6 flex flex-wrap gap-3">
      {(["RECORDING", "RELEASE"] as const).map(value =>
        <button key={value} type="button" className={button} aria-pressed={kind === value}
          disabled={pendingId !== null} onClick={() => select(value)}>
          {value === "RECORDING" ? "Morceaux" : "Sorties"}
        </button>)}
    </div>
    <p role="status" className="text-sm">{notice}</p>
    {loadError ? <div className="space-y-3">
      <p role="alert">{loadError}</p>
      <button type="button" className={button} onClick={() => setRevision(n => n + 1)}>Réessayer</button>
    </div> : !data ? <p role="status">Chargement des favoris…</p> : data.items.length === 0 ?
      <div className="space-y-3">
        <p>{kind === "RECORDING" ? "Tu n’as pas encore de morceau favori." : "Tu n’as pas encore de sortie favorite."}</p>
        <Link href="/catalog" className="underline">Explorer le catalogue</Link>
      </div> : <>
        <ul className="divide-y divide-current">
          {data.items.map(item => {
            const href = "slug" in item
              ? "/catalog/releases/" + encodeURIComponent(item.slug)
              : "/catalog/recordings/" + encodeURIComponent(item.id);
            const detail = "slug" in item ? releaseType[item.type] : item.genreName ?? "Morceau";
            return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0">
                <Link href={href} className="break-words font-semibold hover:underline">{item.title}</Link>
                <p className="text-sm opacity-75">{detail}</p>
              </div>
              <button type="button" className={button} aria-label={"Retirer " + item.title + " des favoris"}
                disabled={pendingId !== null} onClick={() => void remove(item.id, item.title)}>
                {pendingId === item.id ? "Retrait…" : "Retirer"}
              </button>
            </li>;
          })}
        </ul>
        {(page > 1 || (data.hasMore && page < MAX_PAGE)) &&
          <nav aria-label="Pages de favoris" className="mt-4 flex items-center gap-3">
            <button type="button" className={button} disabled={page === 1 || pendingId !== null} onClick={() => move(page - 1)}>Précédente</button>
            <span>Page {page}</span>
            <button type="button" className={button} disabled={!data.hasMore || page === MAX_PAGE || pendingId !== null} onClick={() => move(page + 1)}>Suivante</button>
          </nav>}
      </>}
  </>;
}

export function ListenerFavoritesPage() {
  const account = useListenerAccount();
  return <section aria-labelledby="listener-favorites-title" className="mx-auto max-w-4xl px-5 py-8">
    <h1 id="listener-favorites-title" className="mb-3 text-3xl font-bold">Mes favoris</h1>
    <p className="mb-6 opacity-80">Retrouve les morceaux et les sorties enregistrés sur ton compte.</p>
    {account?.status === "authenticated" && account.profile?.userId
      ? <FavoritesList key={account.profile.userId} />
      : account?.status === "loading" ? <p role="status">Vérification de ta session…</p>
      : account?.status === "guest" ? <Link href="/login" className="underline">Connecte-toi pour retrouver tes favoris</Link>
      : <div className="space-y-3">
          <p>Les favoris synchronisés sont indisponibles pour le moment.</p>
          {account?.status === "unavailable" &&
            <button type="button" className={button} onClick={() => void account.refresh()}>Réessayer</button>}
        </div>}
  </section>;
}
