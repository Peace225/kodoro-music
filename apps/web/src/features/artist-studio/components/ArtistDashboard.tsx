"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, AudioLines, CircleCheck, Disc3, Headphones, LayoutDashboard, LockKeyhole, Megaphone, RefreshCw, ShieldCheck, Smartphone, UserRound, Wallet } from "lucide-react";
import { useListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { artistAccessRequest, ArtistAccessApiError } from "../services/artist-access-api";
import { artistWorkspace, ArtistAccountApiError } from "../services/artist-account-api";
import { artistRevenue, RevenueError } from "../services/artist-revenue-api";
import type { ArtistApplication } from "../services/artist-access-contract";
import type { Workspace } from "../services/artist-account-contract";
import type { RevenueSnapshot } from "../services/artist-revenue-contract";
import styles from "./ArtistDashboard.module.css";

const studio = "/artist-studio/workspace";
const access = "/artist-studio/access";
const kinds = { SINGLE: "Single", EP: "EP", ALBUM: "Album" };
const money = (value: string) => BigInt(value).toLocaleString("fr-FR") + " FCFA XAF";
type State =
  | { kind: "loading" }
  | { kind: "application"; application: ArtistApplication | null }
  | { kind: "error"; code: number }
  | { kind: "ready"; workspace: Workspace; revenue: RevenueSnapshot | null };

const modules = [
  { href: studio, icon: AudioLines, title: "Brouillons et dépôt audio", detail: "Déposer, remplacer et analyser tes pistes privées." },
  { href: studio + "/account", icon: Disc3, title: "Profil et projets de sortie", detail: "Préparer un single, EP ou album et organiser les pistes." },
  { href: studio + "/revenues", icon: Wallet, title: "Relevé des revenus", detail: "Consulter les écritures confirmées et leur répartition." },
  { href: studio + "/music-pay", icon: Wallet, title: "Music Pay · simulation", detail: "Suivre les achats simulés et calculer un retrait sans débit." },
  { href: studio + "/mobile-money", icon: Smartphone, title: "Mobile Money", detail: "Préparer le compte de versement. Retraits désactivés." },
];

function AccessCard({ title, detail, href, action }: { title: string; detail: string; href: string; action: string }) {
  return <section className={styles.gate}>
    <LockKeyhole size={32} aria-hidden="true" />
    <h2>{title}</h2><p>{detail}</p>
    <Link className={styles.primary} href={href}>{action}<ArrowRight size={17} aria-hidden="true" /></Link>
  </section>;
}

function DashboardContent() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      setState({ kind: "loading" });
      try {
        const { application } = await artistAccessRequest({ action: "READ" }, signal);
        if (signal.aborted) return;
        if (application?.status !== "APPROVED") {
          setState({ kind: "application", application }); return;
        }
        const workspace = await artistWorkspace({ action: "READ" }, signal);
        if (signal.aborted) return;
        // Both endpoints use the session. Reject inconsistent responses rather than mixing identities.
        if (workspace.countryCode !== application.countryCode || workspace.stageName !== application.stageName) {
          setState({ kind: "error", code: 502 }); return;
        }
        let revenue: RevenueSnapshot | null = null;
        try { revenue = await artistRevenue(null, signal); }
        catch (error) {
          if (error instanceof RevenueError && [401, 403].includes(error.status)) throw error;
          // Financial data is optional; never substitute zero for an unavailable balance.
        }
        if (!signal.aborted) setState({ kind: "ready", workspace, revenue });
      } catch (error) {
        if (signal.aborted) return;
        const code = error instanceof ArtistAccessApiError || error instanceof ArtistAccountApiError || error instanceof RevenueError ? error.status : 503;
        setState({ kind: "error", code });
      }
    }
    void load();
    return () => controller.abort();
  }, [version]);
  function reload() { setState({ kind: "loading" }); setVersion(v => v + 1); }

  if (state.kind === "loading") return <p className={styles.gate} role="status">Vérification de ton espace artiste…</p>;
  if (state.kind === "application") {
    const status = state.application?.status;
    return <AccessCard
      title={status === "PENDING" ? "Demande en cours de vérification" : status === "REJECTED" ? "Demande artiste refusée" : "Deviens artiste sur KÖDÖRÖ"}
      detail={status === "PENDING" ? "Le staff doit approuver ton accès avant que le studio privé soit disponible." :
        status === "REJECTED" ? "Consulte ta demande et les possibilités de nouvelle soumission." : "Ton compte auditeur est actif. Envoie une demande d’accès artiste pour ouvrir ton studio."}
      href={access} action={status ? "Suivre ma demande" : "Demander un accès artiste"}/>;
  }
  if (state.kind === "error") {
    if (state.code === 401) return <AccessCard title="Session expirée" detail="Reconnecte-toi pour consulter tes données privées." href="/login" action="Se reconnecter"/>;
    if (state.code === 403) return <AccessCard title="Accès artiste non autorisé" detail="Ton accès doit être approuvé par l’administration." href={access} action="Vérifier mon accès"/>;
    return <section className={styles.gate}><p role="alert">Impossible de vérifier le dashboard artiste. Aucune donnée privée affichée.</p><button className={styles.secondary} onClick={reload}>Réessayer</button></section>;
  }

  const { workspace, revenue } = state;
  const metrics = [
    { icon: AudioLines, label: "Brouillons privés", value: String(workspace.drafts.length), detail: "Pistes dans ton studio" },
    { icon: Disc3, label: "Projets de sortie", value: String(workspace.releases.length), detail: "Ni mis en vente ni publiés automatiquement" },
    { icon: Wallet, label: "Ventes réglées", value: revenue ? money(revenue.available) : "Indisponible", detail: "Relevé XAF, avant tout versement" },
    { icon: Headphones, label: "Écoutes et audience", value: "Non disponible", detail: "Statistiques non encore intégrées" },
  ];
  return <div className={styles.layout}>
    <nav className={styles.navigation} aria-label="Navigation artiste">
      <span className={styles.navTitle}>ARTIST STUDIO</span>
      <a href="#artist-overview" aria-current="page"><LayoutDashboard size={18}/>Vue d’ensemble</a>
      {modules.map(({ href, icon: Icon, title }) => <Link key={href} href={href}><Icon size={18} aria-hidden="true"/>{title}</Link>)}
      <a href="#artist-releases"><ShieldCheck size={18}/>Droits, prix et promotion</a>
      <Link href="/artist-studio"><ArrowUpRight size={18}/>Retour à Artist Studio</Link>
    </nav>
    <div className={styles.content} id="artist-overview">
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <span className={styles.badge}><CircleCheck size={16} aria-hidden="true"/> Accès artiste approuvé</span>
          <h2>{workspace.stageName}</h2>
          <p>Pays : {workspace.countryCode} · Studio privé</p>
          {workspace.biography && <p className={styles.bio}>{workspace.biography}</p>}
          <div className={styles.actions}><Link href={studio} className={styles.primary}>Ajouter une piste <ArrowRight size={16}/></Link><button onClick={reload} className={styles.secondary}><RefreshCw size={16}/>Actualiser</button></div>
        </div>
        <div className={styles.avatar} aria-hidden="true"><UserRound size={42}/></div>
      </section>
      <section className={styles.metrics} aria-label="Indicateurs artiste">
        {metrics.map(({ icon: Icon, label, value, detail }) => <article key={label} className={styles.card}>
          <Icon size={22} aria-hidden="true"/><span>{label}</span><strong>{value}</strong><small>{detail}</small>
        </article>)}
      </section>
      <section id="artist-releases" className={styles.panel}>
        <header><div><h2>Mes projets de sortie</h2><p>Gestion privée des droits, du prix et de la promotion.</p></div><Link href={studio + "/account"} className={styles.secondary}>Gérer les projets <ArrowUpRight size={16}/></Link></header>
        {workspace.releases.length === 0 ? <div className={styles.empty}>Aucun projet enregistré. <Link href={studio + "/account"}>Créer ma première sortie</Link></div> :
        <ul className={styles.list}>{workspace.releases.map(release => <li key={release.id}>
          <div className={styles.releaseInfo}><Disc3 size={22} aria-hidden="true"/><div><h3>{release.title}</h3><p>{kinds[release.kind]} · {release.trackIds.length} piste(s) liée(s)</p></div></div>
          <div className={styles.rowActions}><Link href={studio + "/reviews/" + encodeURIComponent(release.id)}><ShieldCheck size={16}/>Droits et revue</Link><Link href={studio + "/commerce/" + encodeURIComponent(release.id)}><Wallet size={16}/>Prix</Link><Link href={studio + "/promotion/" + encodeURIComponent(release.id)}><Megaphone size={16}/>Promotion</Link></div>
        </li>)}</ul>}
      </section>
      <section className={styles.panel}>
        <header><div><h2>Mes pistes privées</h2><p>Dépôt privé et contrôles audio.</p></div><Link href={studio} className={styles.secondary}>Gérer les brouillons <ArrowUpRight size={16}/></Link></header>
        {workspace.drafts.length === 0 ? <div className={styles.empty}>Aucun brouillon enregistré.</div> :
        <ul className={styles.list}>{workspace.drafts.map(draft => <li key={draft.id}><div className={styles.releaseInfo}><AudioLines size={22}/><h3>{draft.title}</h3></div><Link className={styles.secondary} href={studio + "/audio/" + encodeURIComponent(draft.id)}>Dépôt et analyse <ArrowRight size={16}/></Link></li>)}</ul>}
      </section>
      <section className={styles.panel} aria-label="Relevé financier">
        <header><div><h2>Monétisation</h2><p>Relevé XAF uniquement. Aucun solde retirable ni versement activé.</p></div><Link className={styles.secondary} href={studio + "/revenues"}>Voir le relevé <ArrowUpRight size={16}/></Link></header>
        {revenue ? <div className={styles.finance}><div><span>En attente de règlement</span><strong>{money(revenue.pending)}</strong></div><div><span>Ventes réglées</span><strong>{money(revenue.available)}</strong></div><div><span>Annulations / remboursements</span><strong>{money(revenue.reversed)}</strong></div><div><span>Seuil de versement</span><strong>{money(String(revenue.threshold))}</strong><small>{revenue.thresholdReached ? "Seuil atteint" : "Seuil non atteint"} · Versements désactivés</small></div></div> : <p role="status">Relevé financier indisponible. Aucun montant estimé.</p>}
      </section>
      <section className={styles.tools} aria-label="Outils artiste">{modules.map(({ href, icon: Icon, title, detail }) => <Link className={styles.tool} key={href} href={href}><Icon size={24}/><div><h3>{title}</h3><p>{detail}</p></div><ArrowUpRight size={18}/></Link>)}</section>
      <p className={styles.note}>Environnement de test local. La validation des droits, la publication et les opérations financières restent soumises aux autorisations existantes.</p>
    </div>
  </div>;
}

export function ArtistDashboard() {
  const account = useListenerAccount();
  return <main className={styles.root}>
    <header className={styles.heading}><div><p>KÖDÖRÖ MUSIC · ESPACE PROFESSIONNEL</p><h1>Dashboard artiste</h1><span>Gère ta carrière, tes créations et tes projets depuis un espace sécurisé.</span></div><Link className={styles.secondary} href="/">Retour à l’accueil <ArrowUpRight size={16}/></Link></header>
    {account?.status === "authenticated" && account.profile?.userId ? <DashboardContent key={account.profile.userId}/> :
      account?.status === "loading" ? <p role="status" className={styles.gate}>Vérification de ta session…</p> :
      account?.status === "guest" ? <AccessCard title="Connecte-toi à ton espace artiste" detail="Tes données et tes projets restent privés." href="/login" action="Se connecter"/> :
      <p role="alert" className={styles.gate}>L’espace artiste est indisponible dans cet environnement.</p>}
  </main>;
}
