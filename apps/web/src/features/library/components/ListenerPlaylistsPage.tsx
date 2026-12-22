"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { PlaylistApiError, playlistErrorMessage, playlistRequest } from "../services/listener-playlists-api";
import type { PlaylistDetail, PlaylistRequest, PlaylistSummary } from "../services/listener-playlists-contract";

const button = "rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const input = "rounded-xl border border-current bg-transparent px-4 py-2 text-current disabled:opacity-50";

function SessionPlaylists() {
  const [name, setName] = useState("");
  const [rename, setRename] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [summary, setSummary] = useState<{ revision: number; items: PlaylistSummary[] }>();
  const [detail, setDetail] = useState<{ revision: number; playlist: PlaylistDetail }>();
  const [listError, setListError] = useState<{ revision: number; text: string }>();
  const [detailError, setDetailError] = useState<{ revision: number; selected: string; text: string }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [writeError, setWriteError] = useState("");
  const [expired, setExpired] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mutation = useRef<AbortController | null>(null);

  useEffect(() => () => mutation.current?.abort(), []);

  useEffect(() => {
    if (expired) return;
    const controller = new AbortController();
    void playlistRequest({ action: "LIST" }, controller.signal).then(({ items }) => {
      if (!controller.signal.aborted) setSummary({ revision: reload, items });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof PlaylistApiError && error.status === 401) setExpired(true);
      else setListError({ revision: reload, text: playlistErrorMessage(error) });
    });
    return () => controller.abort();
  }, [reload, expired]);

  useEffect(() => {
    if (!selected || expired) return;
    const controller = new AbortController();
    void playlistRequest({ action: "GET", playlistId: selected }, controller.signal).then(playlist => {
      if (!controller.signal.aborted) {
        setDetail({ revision: reload, playlist });
        setRename(playlist.name);
      }
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof PlaylistApiError && error.status === 401) setExpired(true);
      else setDetailError({ revision: reload, selected, text: playlistErrorMessage(error) });
    });
    return () => controller.abort();
  }, [selected, reload, expired]);

  const playlists = summary?.revision === reload ? summary.items : null;
  const listProblem = listError?.revision === reload ? listError.text : null;
  const active = detail?.revision === reload && detail.playlist.id === selected ? detail.playlist : null;
  const detailProblem = detailError?.revision === reload && detailError.selected === selected ? detailError.text : null;

  async function mutate(action: Exclude<PlaylistRequest, { action: "LIST" } | { action: "GET" }>, success: string) {
    if (mutation.current || expired) return;
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    setNotice("");
    setWriteError("");
    try {
      const result = await playlistRequest(action, controller.signal);
      if (controller.signal.aborted || !("id" in result)) return;
      if (action.action === "CREATE") { setName(""); setSelected(result.id); setConfirmDelete(false); }
      if (action.action === "DELETE") { setSelected(null); setConfirmDelete(false); }
      setNotice(success);
      setReload(n => n + 1);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error instanceof PlaylistApiError && error.status === 401) setExpired(true);
        else {
          setWriteError(playlistErrorMessage(error));
          if (action.action === "MOVE" || action.action === "REMOVE") setReload(n => n + 1);
        }
      }
    } finally {
      if (mutation.current === controller) mutation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  if (expired) return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;

  return <>
    <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      if (name.trim()) void mutate({ action: "CREATE", name }, "Playlist créée.");
    }}>
      <label className="flex flex-col gap-2">Nouvelle playlist
        <input value={name} onChange={event => setName(event.target.value)} className={input} maxLength={100} required disabled={busy} />
      </label>
      <button type="submit" className={button} disabled={!name.trim() || busy}>Créer</button>
    </form>
    {notice && <p role="status" className="mb-3">{notice}</p>}
    {writeError && <p role="alert" className="mb-3">{writeError}</p>}
    {listProblem ? <div>
      <p role="alert">{listProblem}</p>
      <button type="button" className={button} onClick={() => setReload(n => n + 1)} disabled={busy}>Réessayer</button>
    </div> : !playlists ? <p role="status">Chargement des playlists…</p> : playlists.length === 0
      ? <p>Tu n’as pas encore de playlist.</p>
      : <ul className="mb-6 flex flex-wrap gap-3">
        {playlists.map(playlist => <li key={playlist.id}>
          <button type="button" className={button} aria-pressed={selected === playlist.id} disabled={busy}
            onClick={() => {
              if (mutation.current || selected === playlist.id) return;
              setSelected(playlist.id); setConfirmDelete(false); setWriteError(""); setNotice("");
              setDetail(undefined); setDetailError(undefined);
            }}>
            {playlist.name} ({playlist.trackCount})
          </button>
        </li>)}
      </ul>}
    {selected && (detailProblem ? <div>
      <p role="alert">{detailProblem}</p>
      <button type="button" className={button} onClick={() => setReload(n => n + 1)} disabled={busy}>Recharger la playlist</button>
    </div> : !active ? <p role="status">Chargement de la playlist…</p> :
      <section aria-labelledby="playlist-heading" className="mt-5 border-t border-current pt-5">
        <h2 id="playlist-heading" className="mb-4 text-xl font-bold">{active.name}</h2>
        <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={event => {
          event.preventDefault();
          if (rename.trim() && rename.trim() !== active.name) void mutate({ action: "RENAME", playlistId: active.id, name: rename }, "Playlist renommée.");
        }}>
          <label className="flex flex-col gap-2">Nouveau nom
            <input value={rename} onChange={event => setRename(event.target.value)} className={input} maxLength={100} required disabled={busy} />
          </label>
          <button type="submit" className={button} disabled={!rename.trim() || rename.trim() === active.name || busy}>Renommer</button>
        </form>
        {active.tracks.length === 0 ? <p className="mb-4">Aucun morceau. Ouvre une fiche dans le <Link href="/catalog" className="underline">catalogue</Link> pour en ajouter.</p> :
          <ol className="mb-5 divide-y divide-current">
            {active.tracks.map((track, index) => <li key={track.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <Link href={"/catalog/recordings/" + encodeURIComponent(track.id)} className="underline">{track.title}</Link>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} disabled={busy || index === 0} aria-label={"Monter " + track.title}
                  onClick={() => void mutate({ action: "MOVE", playlistId: active.id, recordingId: track.id, position: index }, "Ordre enregistré.")}>Monter</button>
                <button type="button" className={button} disabled={busy || index + 1 === active.tracks.length} aria-label={"Descendre " + track.title}
                  onClick={() => void mutate({ action: "MOVE", playlistId: active.id, recordingId: track.id, position: index + 2 }, "Ordre enregistré.")}>Descendre</button>
                <button type="button" className={button} disabled={busy} aria-label={"Retirer " + track.title}
                  onClick={() => void mutate({ action: "REMOVE", playlistId: active.id, recordingId: track.id }, "Morceau retiré.")}>Retirer</button>
              </div>
            </li>)}
          </ol>}
        {confirmDelete ? <div role="group" aria-label="Confirmer la suppression" className="flex flex-wrap items-center gap-3">
          <span>Supprimer définitivement cette playlist ?</span>
          <button type="button" className={button} disabled={busy}
            onClick={() => void mutate({ action: "DELETE", playlistId: active.id }, "Playlist supprimée.")}>Confirmer</button>
          <button type="button" className={button} disabled={busy} onClick={() => setConfirmDelete(false)}>Annuler</button>
        </div> : <button type="button" className={button} disabled={busy} onClick={() => setConfirmDelete(true)}>Supprimer la playlist</button>}
      </section>)}
  </>;
}

export function ListenerPlaylistsPage() {
  const account = useListenerAccount();
  return <section aria-labelledby="listener-playlists-title" className="mx-auto max-w-4xl px-5 py-8">
    <h1 id="listener-playlists-title" className="mb-3 text-3xl font-bold">Mes playlists</h1>
    <p className="mb-6 opacity-80">Tes playlists sont privées et enregistrées sur ton compte.</p>
    {account?.status === "authenticated" && account.profile?.userId ? <SessionPlaylists key={account.profile.userId} />
      : account?.status === "loading" ? <p role="status">Vérification de ta session…</p>
      : account?.status === "guest" ? <Link href="/login" className="underline">Connecte-toi pour créer une playlist</Link>
      : <p>Les playlists synchronisées sont indisponibles pour le moment.</p>}
  </section>;
}
