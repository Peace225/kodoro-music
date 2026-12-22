"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { accountHistory, HistoryApiError } from "../services/listener-history-api";
import type { HistorySnapshot } from "../services/listener-history-contract";

const control = "rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";

function HistoryControls() {
  const [view, setView] = useState<HistorySnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<"CLEAR" | "DISABLE" | null>(null);
  const active = useRef<AbortController | null>(null);

  async function fetchHistory(request: Parameters<typeof accountHistory>[0], success = "") {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      const result = await accountHistory(request, controller.signal);
      if (!controller.signal.aborted) {
        setView(result);
        setConfirm(null);
        setNotice(success);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setView(null);
      setConfirm(null);
      if (error instanceof HistoryApiError && error.status === 401) setExpired(true);
      else setProblem("Impossible de vérifier l’historique de ton compte. Réessaie.");
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  useEffect(() => {
    void fetchHistory({ action: "READ" });
    return () => { active.current?.abort(); active.current = null; };
  }, []);

  if (expired) return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
  if (problem) return <div className="space-y-3"><p role="alert">{problem}</p>
    <button type="button" className={control} disabled={busy} onClick={() => void fetchHistory({ action: "READ" })}>Réessayer</button>
  </div>;
  if (!view) return <p role="status">Chargement de ton historique…</p>;

  return <div className="space-y-4">
    {notice && <p role="status">{notice}</p>}
    <div className="space-y-2">
      <p><strong>Enregistrement : {view.enabled ? "activé" : "désactivé"}</strong></p>
      <p className="text-sm opacity-80">L’historique est privé, limité à 50 morceaux et synchronisé sur ton compte. Les écoutes de démonstration ne sont pas importées.</p>
      {view.enabled
        ? <button type="button" className={control} disabled={busy || confirm !== null} onClick={() => setConfirm("DISABLE")}>Désactiver l’historique</button>
        : <button type="button" className={control} disabled={busy}
            onClick={() => void fetchHistory({ action: "PREFERENCE", enabled: true }, "Historique activé.")}>Activer l’historique</button>}
    </div>

    {view.enabled && (view.items.length === 0 ? <p>Aucune écoute enregistrée sur le compte.</p> :
      <>
        <ul className="divide-y divide-current">
          {view.items.map(entry => <li className="flex flex-wrap items-center justify-between gap-2 py-3" key={entry.id}>
            <Link className="underline" href={"/catalog/recordings/" + encodeURIComponent(entry.id)}>{entry.title}</Link>
            <time className="text-sm opacity-75" dateTime={entry.playedAt}>
              {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.playedAt))}
            </time>
          </li>)}
        </ul>
        <button type="button" className={control} disabled={busy || confirm !== null} onClick={() => setConfirm("CLEAR")}>Effacer l’historique</button>
      </>)}

    {confirm && <div role="group" aria-label="Confirmation de l’historique" className="flex flex-wrap items-center gap-3">
      <span>{confirm === "DISABLE" ? "Désactiver l’enregistrement et effacer les écoutes enregistrées ?" : "Effacer les écoutes enregistrées ? L’enregistrement restera activé."}</span>
      <button type="button" className={control} disabled={busy} onClick={() => {
        if (confirm === "CLEAR") void fetchHistory({ action: "CLEAR" }, "Historique effacé.");
        else void fetchHistory({ action: "PREFERENCE", enabled: false }, "Historique désactivé et effacé.");
      }}>Confirmer</button>
      <button type="button" className={control} disabled={busy} onClick={() => setConfirm(null)}>Annuler</button>
    </div>}
  </div>;
}

export function ListenerAccountHistoryPage() {
  const account = useListenerAccount();
  return <section aria-labelledby="account-history-title" className="mx-auto max-w-4xl px-5 py-8">
    <h1 id="account-history-title" className="mb-4 text-3xl font-bold">Historique d’écoute</h1>
    {account?.status === "authenticated" && account.profile?.userId ? <HistoryControls key={account.profile.userId} />
      : account?.status === "loading" ? <p role="status">Vérification de ta session…</p>
      : account?.status === "guest" ? <Link href="/login" className="underline">Connecte-toi pour gérer ton historique</Link>
      : <p>L’historique synchronisé est indisponible pour le moment.</p>}
  </section>;
}
