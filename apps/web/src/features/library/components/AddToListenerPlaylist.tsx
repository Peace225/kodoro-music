"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { PlaylistApiError, playlistErrorMessage, playlistRequest } from "../services/listener-playlists-api";
import { isPlaylistUuid, type PlaylistSummary } from "../services/listener-playlists-contract";

const button = "rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";

function PlaylistPicker({ recordingId }: { recordingId: string }) {
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [items, setItems] = useState<PlaylistSummary[] | null>(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [expired, setExpired] = useState(false);
  const mutation = useRef<AbortController | null>(null);

  useEffect(() => () => mutation.current?.abort(), []);
  useEffect(() => {
    if (!open || expired) return;
    const controller = new AbortController();
    void playlistRequest({ action: "LIST" }, controller.signal).then(result => {
      if (!controller.signal.aborted) setItems(result.items);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof PlaylistApiError && error.status === 401) setExpired(true);
      else setProblem(playlistErrorMessage(error));
    });
    return () => controller.abort();
  }, [open, revision, expired]);

  async function add() {
    if (!selected || !items?.some(option => option.id === selected) || mutation.current) return;
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    setMessage("");
    setProblem("");
    try {
      await playlistRequest({ action: "ADD", playlistId: selected, recordingId }, controller.signal);
      if (!controller.signal.aborted) {
        setMessage("Morceau enregistré dans la playlist.");
        setOpen(false);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error instanceof PlaylistApiError && error.status === 401) setExpired(true);
        else setProblem(playlistErrorMessage(error));
      }
    } finally {
      if (mutation.current === controller) mutation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  if (expired) return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;

  return <div className="space-y-2">
    <button type="button" aria-expanded={open} className={button} disabled={busy} onClick={() => {
      if (!open) { setSelected(""); setItems(null); setProblem(""); setMessage(""); }
      setOpen(value => !value);
    }}>{open ? "Fermer le choix de playlist" : "Ajouter à une playlist"}</button>
    {message && <p role="status">{message}</p>}
    {open && <>
      {problem && <p role="alert">{problem}</p>}
      {!items ? (problem
        ? <button type="button" className={button} onClick={() => { setProblem(""); setRevision(n => n + 1); }}>Réessayer</button>
        : <p role="status">Chargement des playlists…</p>)
        : items.length === 0 ? <Link className="block underline" href="/library/playlists">Créer ma première playlist</Link>
        : <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); void add(); }}>
          <label className="flex flex-col gap-1">Choisir une playlist
            <select value={selected} onChange={event => setSelected(event.target.value)}
              className="rounded-xl border border-current bg-[#222] px-3 py-2 text-white" disabled={busy} required>
              <option value="">Choisir…</option>
              {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <button type="submit" className={button} disabled={!selected || busy}>{busy ? "Ajout…" : "Ajouter"}</button>
        </form>}
    </>}
  </div>;
}

export function AddToListenerPlaylist({ recordingId }: { recordingId: string }) {
  const account = useListenerAccount();
  if (!isPlaylistUuid(recordingId) || account?.status !== "authenticated" || !account.profile?.userId) return null;
  return <PlaylistPicker key={JSON.stringify([account.profile.userId, recordingId])} recordingId={recordingId} />;
}
