"use client";

import { useState } from "react";
import Link from "next/link";

import {
  ShieldCheck,
  Music2,
  Users,
  FileText,
  Wallet,
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  Download,
  Check,
  AlertCircle,
} from "lucide-react";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import {
  EMPTY_RIGHTS_DRAFT,
  RIGHTS_STEPS,
  validateRightsStep,
  validateRightsDraft,
  type RightsDraft,
} from "../data/rightsDraft";

const icons = [
  Music2,
  Users,
  FileText,
  Wallet,
  ClipboardCheck,
];

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#101012] px-4 py-3 text-sm text-white outline-none focus:border-orange-400";

const contributors = [
  ["author", "Auteur / parolier"],
  ["composer", "Compositeur"],
  ["performer", "Artiste-interprète"],
  ["producer", "Producteur"],
  ["masterOwner", "Titulaire du master"],
  ["label", "Label (facultatif)"],
  ["isrc", "ISRC (facultatif)"],
] as const;

export function RightsStudio() {
  const reduced = useReducedMotion();

  const [draft, setDraft] = useState<RightsDraft>({
    ...EMPTY_RIGHTS_DRAFT,
  });

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [exported, setExported] = useState(false);

  function update<K extends keyof RightsDraft>(
    key: K,
    value: RightsDraft[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [key]: value,
      ...(key === "declaration"
        ? {}
        : { declaration: false }),
    }));

    setErrors([]);
    setExported(false);
  }

  function next() {
    const issues = validateRightsStep(draft, step);

    setErrors(issues);

    if (!issues.length) {
      setStep(value => Math.min(4, value + 1));
    }
  }

  function exportDraft() {
    const issues = validateRightsDraft(draft);
    setErrors(issues);

    if (issues.length) return;

    const payload = {
      schemaVersion: 1,
      status: "DRAFT_UNVERIFIED",
      exportedAt: new Date().toISOString(),
      publicationAuthorized: false,
      data: draft,
    };

    const blob = new Blob(
      [JSON.stringify(payload, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "kodoro-rights-draft.json";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );

    setExported(true);
  }

  function field(
    key: keyof RightsDraft,
    label: string,
    value: string,
    onChange: (value: string) => void,
    type = "text"
  ) {
    return (
      <label
        key={key}
        className="block text-sm font-medium text-zinc-300"
      >
        {label}

        <input
          type={type}
          value={value}
          onChange={event =>
            onChange(event.target.value)
          }
          className={inputClass}
        />
      </label>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8">

      <Link
        href="/artist-studio"
        className="inline-flex items-center gap-2 text-sm text-orange-400"
      >
        <ArrowLeft size={17} />
        Retour à Artist Studio
      </Link>

      <header className="relative isolate overflow-hidden rounded-[28px] border border-orange-400/15 bg-[#19130f] p-7 sm:p-10">

        <div
          aria-hidden="true"
          className="absolute -right-16 -top-20 -z-10 h-72 w-72 rounded-full bg-orange-500/20 blur-[100px]"
        />

        <ShieldCheck
          size={38}
          className="text-orange-400"
        />

        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-orange-400">
          KÖDÖRÖ — Gestion des droits
        </p>

        <h1 className="mt-4 text-3xl font-black sm:text-5xl">
          Protégez votre création.
        </h1>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300">
          Préparez les informations nécessaires à
          la gestion des droits et à la future
          commercialisation de votre œuvre musicale.
        </p>

      </header>

      <aside className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-500/5 p-4 text-sm text-amber-100">
        <AlertCircle size={20} className="shrink-0" />

        <p>
          Assistant de préparation documentaire.
          Aucun dossier n&apos;est transmis ni vérifié
          par la plateforme. L&apos;export ne constitue
          ni une licence ni une autorisation de publication.
        </p>
      </aside>

      <nav
        aria-label="Étapes du dossier musical"
        className="grid grid-cols-5 gap-2"
      >
        {RIGHTS_STEPS.map((label, index) => {
          const Icon = icons[index] ?? FileText;

          return (
            <button
              key={label}
              type="button"
              disabled={index > step}
              aria-current={
                index === step ? "step" : undefined
              }
              onClick={() => {
                setStep(index);
                setErrors([]);
              }}
              className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center ${
                index === step
                  ? "border-orange-400/40 bg-orange-500/10 text-orange-400"
                  : "border-white/10 bg-[#151517] text-zinc-400"
              } disabled:opacity-50`}
            >
              {index < step
                ? <Check size={22} />
                : <Icon size={22} />}

              <span className="text-[10px] sm:text-xs">
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          animate={{
            width: `${((step + 1) / 5) * 100}%`,
          }}
          transition={{ duration: reduced ? 0 : 0.3 }}
          className="h-full rounded-full bg-[#ff783e]"
        />
      </div>

      <section className="rounded-[28px] border border-white/10 bg-[#151517] p-6 sm:p-8">

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={
              reduced ? false : { opacity: 0, y: 10 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
          >

            <h2 className="mb-7 text-2xl font-black">
              {RIGHTS_STEPS[step]}
            </h2>

            {step === 0 && (
              <div className="grid gap-5 sm:grid-cols-2">
                {field(
                  "title",
                  "Titre de l’œuvre",
                  draft.title,
                  value => update("title", value)
                )}

                {field(
                  "genre",
                  "Genre musical",
                  draft.genre,
                  value => update("genre", value)
                )}

                {field(
                  "language",
                  "Langue ou instrumental",
                  draft.language,
                  value => update("language", value)
                )}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-5 sm:grid-cols-2">
                {contributors.map(([key, label]) =>
                  field(
                    key,
                    label,
                    draft[key],
                    value => update(key, value)
                  )
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">

                <label className="block text-sm text-zinc-300">
                  Base des droits déclarés

                  <select
                    value={draft.rightsBasis}
                    onChange={e =>
                      update("rightsBasis", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">
                      Sélectionner
                    </option>

                    <option value="holder">
                      Titulaire des droits concernés
                    </option>

                    <option value="licence">
                      Licence d’exploitation
                    </option>

                    <option value="mandate">
                      Mandat ou représentation
                    </option>

                    <option value="multiple">
                      Plusieurs autorisations
                    </option>
                  </select>
                </label>

                {field(
                  "territories",
                  "Territoires concernés",
                  draft.territories,
                  value => update("territories", value)
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  {field(
                    "licenceStart",
                    "Début de la période",
                    draft.licenceStart,
                    value => update("licenceStart", value),
                    "date"
                  )}

                  {field(
                    "licenceEnd",
                    "Fin de la période (si déterminée)",
                    draft.licenceEnd,
                    value => update("licenceEnd", value),
                    "date"
                  )}
                </div>

                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.containsSamples}
                    onChange={e =>
                      update("containsSamples", e.target.checked)
                    }
                    className="accent-orange-400"
                  />
                  Contient des samples ou des éléments tiers
                </label>

                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.containsAI}
                    onChange={e =>
                      update("containsAI", e.target.checked)
                    }
                    className="accent-orange-400"
                  />
                  Contient des éléments générés par IA
                </label>

                <Link
                  href="/legal/licences"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex text-sm text-orange-400"
                >
                  Comprendre les licences musicales
                </Link>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">

                {([
                  ["streaming", "Streaming musical"],
                  ["sale", "Vente numérique"],
                  ["download", "Téléchargement autorisé"],
                ] as const).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101012] p-4 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={draft[key]}
                      onChange={e =>
                        update(key, e.target.checked)
                      }
                      className="accent-orange-400"
                    />
                    {label}
                  </label>
                ))}

                {draft.sale && (
                  <div className="grid gap-5 sm:grid-cols-2">

                    <label className="block text-sm">
                      Prix envisagé

                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={draft.price || ""}
                        onChange={e =>
                          update(
                            "price",
                            Number(e.target.value)
                          )
                        }
                        className={inputClass}
                      />
                    </label>

                    <label className="block text-sm">
                      Devise

                      <select
                        value={draft.currency}
                        onChange={e =>
                          update(
                            "currency",
                            e.target.value === "XOF"
                              ? "XOF"
                              : "XAF"
                          )
                        }
                        className={inputClass}
                      >
                        <option value="XAF">
                          XAF — Afrique centrale
                        </option>
                        <option value="XOF">
                          XOF — Afrique de l’Ouest
                        </option>
                      </select>
                    </label>

                  </div>
                )}

                <p className="text-xs leading-relaxed text-zinc-400">
                  Aucun paiement ne sera déclenché.
                  Les conditions financières et les
                  répartitions restent à contractualiser.
                </p>

                <Link
                  href="/legal/commercialisation"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-orange-400"
                >
                  Politique de commercialisation
                </Link>

              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">

                <dl className="grid gap-4 sm:grid-cols-2">
                  {[
                    ["Œuvre", draft.title],
                    ["Genre", draft.genre],
                    ["Langue", draft.language],
                    ["Auteur", draft.author],
                    ["Compositeur", draft.composer],
                    ["Interprète", draft.performer],
                    ["Producteur", draft.producer],
                    ["Titulaire du master", draft.masterOwner],
                    ["Territoires", draft.territories],
                    ["Streaming", draft.streaming ? "Oui" : "Non"],
                    ["Téléchargement", draft.download ? "Oui" : "Non"],
                    ["Samples", draft.containsSamples ? "Oui" : "Non"],
                    ["Contenus IA", draft.containsAI ? "Oui" : "Non"],
                    [
                      "Vente",
                      draft.sale
                        ? `${draft.price} ${draft.currency}`
                        : "Non prévue",
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-white/10 bg-[#101012] p-4"
                    >
                      <dt className="text-xs text-zinc-400">
                        {label}
                      </dt>

                      <dd className="mt-2 break-words text-sm font-bold">
                        {value || "Non renseigné"}
                      </dd>
                    </div>
                  ))}
                </dl>

                <label className="flex items-start gap-3 rounded-xl border border-orange-400/20 bg-orange-500/5 p-5 text-sm leading-relaxed">

                  <input
                    type="checkbox"
                    checked={draft.declaration}
                    onChange={e =>
                      update("declaration", e.target.checked)
                    }
                    className="mt-1 accent-orange-400"
                  />

                  Je confirme avoir préparé ces informations
                  pour un futur examen des droits et des
                  autorisations. Je comprends que cette
                  déclaration ne remplace pas les justificatifs
                  nécessaires.

                </label>

                <p className="text-xs text-zinc-400">
                  Le dossier sera exporté sur votre appareil.
                  Il pourra contenir des informations
                  personnelles et professionnelles.
                </p>

              </div>
            )}

          </motion.div>
        </AnimatePresence>

        {errors.length > 0 && (
          <ul
            role="alert"
            className="mt-6 space-y-2 rounded-xl border border-rose-400/20 bg-rose-500/5 p-4 text-sm text-rose-300"
          >
            {errors.map(error => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}

        {exported && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-teal-400/20 bg-teal-500/5 p-4 text-sm text-teal-300"
          >
            Export du brouillon demandé.
            Ce dossier reste non vérifié et non publié.
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">

          <button
            type="button"
            disabled={step === 0}
            onClick={() => {
              setStep(value => Math.max(0, value - 1));
              setErrors([]);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-5 py-3 text-sm disabled:opacity-30"
          >
            <ArrowLeft size={17} />
            Précédent
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={next}
              className="inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-6 py-3 text-sm font-bold text-black"
            >
              Continuer
              <ArrowRight size={17} />
            </button>
          ) : (
            <button
              type="button"
              onClick={exportDraft}
              className="inline-flex items-center gap-2 rounded-full bg-[#ff783e] px-6 py-3 text-sm font-bold text-black"
            >
              <Download size={17} />
              Exporter le brouillon
            </button>
          )}

        </div>

      </section>

    </main>
  );
}
