"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { getListenerFavoriteStatus, ListenerFavoritesApiError, setListenerFavorite } from "../services/listener-favorites-api";
import { isTargetId, type FavoriteKind } from "../services/listener-favorites-contract";

type Props = { kind: FavoriteKind; targetId: string; title: string };
const button = "inline-flex items-center gap-2 rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";

function SignedInFavorite({ kind, targetId, title }: Props) {
  const [value, setValue] = useState<boolean | null>(null);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"session" | "missing" | "read" | "write" | null>(null);
  const mutation = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getListenerFavoriteStatus(kind, targetId, controller.signal).then(result => {
      if (!controller.signal.aborted) { setValue(result.isFavorite); setError(null); }
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      const status = error instanceof ListenerFavoritesApiError ? error.status : 0;
      setError(status === 401 ? "session" : status === 404 ? "missing" : "read");
    });
    return () => controller.abort();
  }, [kind, targetId, retry]);

  useEffect(() => () => mutation.current?.abort(), []);

  async function toggle() {
    if (value === null || mutation.current) return;
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    setError(null);
    try {
      const result = await setListenerFavorite(kind, targetId, !value, controller.signal);
      if (!controller.signal.aborted) setValue(result.isFavorite);
    } catch (error) {
      if (controller.signal.aborted) return;
      const status = error instanceof ListenerFavoritesApiError ? error.status : 0;
      setValue(null);
      setError(status === 401 ? "session" : status === 404 ? "missing" : "write");
    } finally {
      if (mutation.current === controller) mutation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  if (error === "missing") return null;
  if (error === "session") return <Link href="/login" className="underline">Reconnecte-toi pour gérer ce favori</Link>;
  if (error === "read" || error === "write") return <div className="space-y-1">
    <p role="alert" className="text-sm">Impossible de synchroniser ce favori.</p>
    <button type="button" className={button} onClick={() => { setError(null); setRetry(n => n + 1); }}>Réessayer</button>
  </div>;

  const label = value ? "Retirer des favoris" : "Ajouter aux favoris";
  return <button type="button" className={button} aria-label={label + " : " + title}
    aria-pressed={value ?? false} disabled={value === null || busy} onClick={() => void toggle()}>
    <Heart size={16} fill={value ? "currentColor" : "none"} aria-hidden="true" />
    {busy || value === null ? "Synchronisation…" : label}
  </button>;
}

export function ListenerFavoriteButton(props: Props) {
  const account = useListenerAccount();
  if (!isTargetId(props.targetId)) return null;
  if (account?.status === "guest") return <Link href="/login" className={button}>Se connecter pour ajouter un favori</Link>;
  if (account?.status !== "authenticated" || !account.profile?.userId) return null;
  return <SignedInFavorite key={JSON.stringify([account.profile.userId, props.kind, props.targetId])} {...props} />;
}
