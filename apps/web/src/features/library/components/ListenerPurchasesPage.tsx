"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {loadPurchases,PurchasesError} from "../services/listener-purchases-api";
import type {Purchase} from "../services/listener-purchases-contract";

import {PurchasedAudioPlayer} from "./PurchasedAudioPlayer";

const formatDate = new Intl.DateTimeFormat("fr-CF", {
  day:"numeric",month:"long",year:"numeric",timeZone:"Africa/Bangui",
});
const labels = {SINGLE:"Single",EP:"EP",ALBUM:"Album"} as const;

function PrivatePurchases() {
  const [items,setItems] = useState<Purchase[]>([]);
  const [next,setNext] = useState<string|null>(null);
  const [busy,setBusy] = useState(true);
  const [problem,setProblem] = useState<number|null>(null);
  const active = useRef<AbortController|null>(null);
  async function fetchPage(before: string|null) {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setProblem(null);
    try {
      const page = await loadPurchases(before,request.signal);
      if (!request.signal.aborted) {
        setItems(previous => before === null ? page.items :
          previous.concat(page.items.filter(row => !previous.some(old => old.id === row.id))));
        setNext(page.nextCursor);
      }
    } catch (error) {
      if (!request.signal.aborted) {
        const status = error instanceof PurchasesError ? error.status : 503;
        setProblem(status);
        if ([401,403,404].includes(status)) {
          setItems([]);
          setNext(null);
        }
      }
    } finally {
      if (active.current === request) active.current = null;
      if (!request.signal.aborted) setBusy(false);
    }
  }
  useEffect(() => {
    void fetchPage(null);
    return () => { active.current?.abort(); active.current=null; };
  },[]);
  if (problem === 401) return <Link href="/login" className="underline">Session expirée. Reconnecte-toi.</Link>;
  if (problem === 403 || problem === 404) return <p>Mes achats est indisponible dans cet environnement.</p>;
  return <>
    {busy && <p role="status">Chargement de tes achats…</p>}
    {problem !== null && <div className="space-y-2">
      <p role="alert">Impossible de charger tes achats.</p>
      <button type="button" onClick={() => void fetchPage(problem === 400 ? null : next)} className="underline">
        Réessayer
      </button>
    </div>}
    {!busy && problem === null && items.length === 0 &&
      <p className="rounded-xl border border-white/10 p-5">Tu n’as encore aucun achat. Tes sorties apparaîtront ici une fois le paiement confirmé.</p>}
    {items.length > 0 && <ul aria-label="Sorties achetées" className="grid gap-3 sm:grid-cols-2">
      {items.map(row => <li key={row.id} className="min-w-0 rounded-xl border border-white/10 p-4">
        <h2 className="break-words text-lg font-semibold">{row.title}</h2>
        <p className="text-sm opacity-80">{labels[row.releaseType]} · <time dateTime={row.acquiredAt}>{formatDate.format(new Date(row.acquiredAt))}</time></p>
        {row.simulation&&<p className="mt-2 text-sm text-orange-300">Achat simulé · {row.simulatedAmount?.toLocaleString("fr-CF")} FCFA · débit réel 0 FCFA</p>}
        {row.simulation?<PurchasedAudioPlayer purchaseId={row.id}/>:<p className="mt-2 text-sm">Lecture pas encore activée</p>}
      </li>)}
    </ul>}
    {next && problem === null && <button type="button" disabled={busy} onClick={() => void fetchPage(next)}
      className="rounded-full border border-current px-4 py-2 disabled:opacity-50">Afficher la suite</button>}
  </>;
}

export function ListenerPurchasesPage() {
  const account = useListenerAccount();
  return <main className="mx-auto max-w-4xl space-y-5 px-5 py-10">
    <Link href="/library" className="underline">Ma bibliothèque</Link>
    <h1 className="text-3xl font-bold">Mes achats</h1>
    <p>Les achats sont liés à ton compte, pour une écoute personnelle dans KÖDÖRÖ MUSIC. Aucun bouton de téléchargement ou de partage n’est proposé.</p>
    <p className="text-sm opacity-80">Les achats de test ne débitent aucun montant. Le lecteur privé est réservé aux achats simulés du catalogue local.</p>
    {account?.status==="authenticated" && account.profile?.userId ? <PrivatePurchases key={account.profile.userId}/> :
      account?.status==="loading" ? <p role="status">Vérification de la session…</p> :
      account?.status==="guest" ? <Link href="/login" className="underline">Connecte-toi pour voir tes achats</Link> :
      <p>Mes achats est indisponible dans cet environnement.</p>}
  </main>;
}
