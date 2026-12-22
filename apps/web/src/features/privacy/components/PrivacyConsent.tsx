"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ShieldCheck,
  Settings2,
  LockKeyhole,
  History,
  ChartNoAxesCombined,
  Megaphone,
  X,
} from "lucide-react";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import {
  createPreferences,
} from "../data/privacyPreferences";

import {
  savePrivacyPreferences,
  PRIVACY_OPEN_EVENT,
} from "../services/privacyStorage";

import {
  usePrivacyPreferences,
} from "../hooks/usePrivacyPreferences";

import {
  clearListeningHistory,
} from "@/features/library/services/listeningHistory";

export function PrivacyConsent() {
  const reduced = useReducedMotion();

  const {
    ready,
    preferences,
  } = usePrivacyPreferences();

  const [opened, setOpened] = useState(false);
  const [custom, setCustom] = useState(false);
  const [history, setHistory] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function open() {
      setOpened(true);
      setCustom(true);
      setHistory(preferences?.history === true);
      setError("");
    }

    window.addEventListener(
      PRIVACY_OPEN_EVENT,
      open
    );

    return () => {
      window.removeEventListener(
        PRIVACY_OPEN_EVENT,
        open
      );
    };
  }, [preferences]);

  useEffect(() => {
    if (!ready || preferences?.history === true) return;

    if (!clearListeningHistory()) {
      setError(
        "Impossible de supprimer les anciennes données locales. L'accès à l'historique reste désactivé."
      );
      setOpened(true);
    }
  }, [ready, preferences]);

  const visible =
    ready && (opened || !preferences);

  function save(allowHistory: boolean) {
    setError("");

    const success = savePrivacyPreferences(
      createPreferences(allowHistory)
    );

    const cleared = allowHistory
      ? true
      : clearListeningHistory();

    if (!success) {
      setOpened(true);

      setError(
        allowHistory
          ? "Impossible d'enregistrer votre choix. Vérifiez les paramètres du navigateur."
          : cleared
            ? "Historique bloqué dans cet onglet. Impossible de conserver votre refus durablement. Réessayez ou effacez les données du site."
            : "Historique bloqué dans cet onglet, mais le navigateur empêche l'enregistrement du refus et la suppression des données."
      );

      return;
    }

    if (!cleared) {
      setOpened(true);

      setError(
        "Historique désactivé, mais les anciennes données ne peuvent pas être supprimées. Effacez-les depuis les paramètres du navigateur."
      );

      return;
    }

    setOpened(false);
    setCustom(false);
  }

  const buttonClass =
    "rounded-xl border border-white/15 px-4 py-3 text-xs font-bold text-zinc-100 transition hover:bg-white/10";

  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          aria-label="Préférences de confidentialité"
          initial={reduced ? false : {
            opacity: 0,
            y: -15,
          }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{
            duration: reduced ? 0 : 0.3,
          }}
          className="fixed right-3 top-3 z-[80] max-h-[calc(100dvh-24px)] w-[calc(100%_-_24px)] max-w-lg overflow-y-auto rounded-[24px] border border-white/15 bg-[#171719] p-5 shadow-2xl sm:p-7"
        >

          <div className="flex items-start gap-3">

            <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
              <ShieldCheck size={26} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-400">
                KÖDÖRÖ MUSIC
              </p>

              <h2 className="mt-2 text-xl font-black">
                Votre confidentialité
              </h2>
            </div>

            {preferences && (
              <button
                type="button"
                aria-label="Fermer les préférences"
                onClick={() => {
                  setOpened(false);
                  setCustom(false);
                }}
                className="rounded-full p-2 text-zinc-400 hover:bg-white/10"
              >
                <X size={19} />
              </button>
            )}

          </div>

          <p className="mt-5 text-sm leading-relaxed text-zinc-300">
            Choisissez si vous souhaitez conserver
            votre historique de démonstration sur cet appareil.
            Vous pourrez modifier votre choix à tout
            moment depuis le pied de page.
          </p>

          {custom && (
            <div className="mt-6 space-y-3">

              <div className="rounded-xl border border-white/10 bg-[#101012] p-4">
                <div className="flex items-center gap-3">
                  <LockKeyhole
                    size={19}
                    className="text-teal-400"
                  />

                  <span className="flex-1 text-sm font-bold">
                    Fonctionnement essentiel
                  </span>

                  <span className="text-[10px] text-teal-300">
                    Toujours actif
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                  Mémorisation des préférences et
                  fonctionnement des services demandés.
                </p>
              </div>

              <label className="block rounded-xl border border-white/10 bg-[#101012] p-4">

                <div className="flex items-center gap-3">

                  <History
                    size={19}
                    className="text-orange-400"
                  />

                  <span className="flex-1 text-sm font-bold">
                    Historique de démonstration (local)
                  </span>

                  <input
                    type="checkbox"
                    checked={history}
                    onChange={e =>
                      setHistory(e.target.checked)
                    }
                    className="h-4 w-4 accent-orange-400"
                  />

                </div>

                <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                  Conserver les cinquante derniers
                  titres distincts écoutés.
                </p>

              </label>

              {[
                {
                  title: "Mesure d’audience",
                  Icon: ChartNoAxesCombined,
                },
                {
                  title: "Personnalisation publicitaire",
                  Icon: Megaphone,
                },
              ].map(({ title, Icon }) => (
                <div
                  key={title}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101012] p-4"
                >
                  <Icon
                    size={19}
                    className="text-zinc-400"
                  />

                  <span className="flex-1 text-xs font-semibold">
                    {title}
                  </span>

                  <span className="text-[10px] text-zinc-400">
                    Non activée
                  </span>
                </div>
              ))}

            </div>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 text-xs text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">

            <button
              type="button"
              onClick={() => save(false)}
              className={buttonClass}
            >
              Tout refuser
            </button>

            <button
              type="button"
              onClick={() => save(true)}
              className={buttonClass}
            >
              Tout accepter
            </button>

          </div>

          {custom ? (
            <button
              type="button"
              onClick={() => save(history)}
              className="mt-3 w-full rounded-xl bg-[#ff783e] px-4 py-3 text-sm font-bold text-black"
            >
              Enregistrer mes choix
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCustom(true)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-orange-400 hover:bg-white/5"
            >
              <Settings2 size={16} />
              Personnaliser
            </button>
          )}

          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-[11px] text-zinc-400">

            <Link
              href="/legal/confidentialite"
              className="hover:text-orange-400"
            >
              Politique de confidentialité
            </Link>

            <Link
              href="/legal/cookies"
              className="hover:text-orange-400"
            >
              Politique des cookies
            </Link>

          </div>

        </motion.section>
      )}
    </AnimatePresence>
  );
}
