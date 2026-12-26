"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { ArtistAccessApiError, artistAccessRequest } from "../services/artist-access-api";
import type { ArtistAccessRequest, ArtistApplication } from "../services/artist-access-contract";

const button = "rounded-full border border-current px-4 py-2 text-sm disabled:opacity-50";
const input = "rounded-xl border border-current bg-transparent px-4 py-2";
const labels = { PENDING: "En attente de vérification", REJECTED: "Demande refusée", APPROVED: "Demande approuvée" };

function ArtistAccessForm({ initialCountry }: { initialCountry: string }) {
  const [application, setApplication] = useState<ArtistApplication | null>(null);
  const [ready, setReady] = useState(false);
  const [stageName, setStageName] = useState("");
  const [countryCode, setCountryCode] = useState(initialCountry);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const active = useRef<AbortController | null>(null);

  async function update(request: ArtistAccessRequest) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      const result = await artistAccessRequest(request, controller.signal);
      if (controller.signal.aborted) return;
      setApplication(result.application);
      setReady(true);
      setConfirm(false);
      if (request.action === "SUBMIT") setNotice(result.application?.status === "PENDING" ? "Demande enregistrée." : "Statut de la demande actualisé.");
      if (request.action === "WITHDRAW") setNotice("Demande retirée.");
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ArtistAccessApiError && error.status === 401) {
        setApplication(null);
        setSessionExpired(true);
      } else if (error instanceof ArtistAccessApiError && error.status === 400) {
        setProblem("Vérifie le nom d’artiste et le code pays.");
      } else {
        setApplication(null);
        setReady(false);
        setConfirm(false);
        setProblem("Impossible de vérifier le statut de ta demande. Réessaie.");
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  useEffect(() => {
    void update({ action: "READ" });
    return () => { active.current?.abort(); active.current = null; };
  }, []);

  if (sessionExpired) return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
  if (!ready) return problem
    ? <div className="space-y-2"><p role="alert">{problem}</p><button type="button" className={button} onClick={() => void update({ action: "READ" })} disabled={busy}>Réessayer</button></div>
    : <p role="status">Vérification de ta demande…</p>;

  return <div className="space-y-4">
    {notice && <p role="status">{notice}</p>}
    {problem && <p role="alert">{problem}</p>}
    {application && <section className="space-y-2 rounded-2xl border border-current p-4" aria-labelledby="artist-request-state">
      <h2 className="font-semibold" id="artist-request-state">{labels[application.status]}</h2>
      <p>{application.stageName} ({application.countryCode})</p>
      {application.status === "PENDING" && <p>La demande ne donne pas encore accès au dépôt ni à la publication.</p>}
      {application.status === "APPROVED" && <div className="flex flex-wrap gap-3"><Link href="/dashboard" className="underline">Ouvrir mon dashboard artiste</Link><Link href="/artist-studio/workspace" className="underline">Ouvrir mes brouillons privés</Link></div>}
      {application.status !== "APPROVED" && (confirm ? <div role="group" aria-label="Confirmer le retrait" className="flex flex-wrap gap-3">
        <button type="button" className={button} disabled={busy} onClick={() => void update({ action: "WITHDRAW" })}>Confirmer le retrait</button>
        <button type="button" className={button} disabled={busy} onClick={() => setConfirm(false)}>Annuler</button>
      </div> : <button type="button" className={button} disabled={busy} onClick={() => setConfirm(true)}>Retirer la demande</button>)}
    </section>}
    {(!application || application.status === "REJECTED") && <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      void update({ action: "SUBMIT", stageName, countryCode });
    }}>
      <label className="flex flex-col gap-2">Nom d’artiste
        <input className={input} value={stageName} onChange={event => setStageName(event.target.value)} minLength={2} maxLength={120} required disabled={busy || confirm} />
      </label>
      <label className="flex flex-col gap-2">Code pays (2 lettres)
        <input className={input} value={countryCode} onChange={event => setCountryCode(event.target.value.toUpperCase())}
          pattern="[A-Za-z]{2}" placeholder="CF, CI, CM…" maxLength={2} required disabled={busy || confirm} />
      </label>
      <button type="submit" className={button} disabled={busy || confirm}>{application ? "Envoyer une nouvelle demande" : "Envoyer la demande"}</button>
    </form>}
  </div>;
}

export function ArtistAccessPage() {
  const account = useListenerAccount();
  return <main className="mx-auto max-w-2xl space-y-4 px-5 py-10">
    <Link href="/artist-studio" className="underline">Retour à Artist Studio</Link>
    <h1 className="text-3xl font-bold">Demander un accès artiste</h1>
    <p>Tu gardes ton compte auditeur. L’envoi de cette demande n’accorde aucun droit de publication.</p>
    {account?.status === "authenticated" && account.profile?.userId
      ? <ArtistAccessForm key={account.profile.userId} initialCountry={account.profile.countryCode ?? ""} />
      : account?.status === "loading" ? <p role="status">Vérification de ta session…</p>
      : account?.status === "guest" ? <Link href="/login" className="underline">Connecte-toi pour envoyer ta demande</Link>
      : <p>Les demandes d’accès sont indisponibles dans cet environnement.</p>}
  </main>;
}
