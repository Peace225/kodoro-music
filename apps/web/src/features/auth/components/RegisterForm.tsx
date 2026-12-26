"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import {
  Headphones,
  MicVocal,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff
} from "lucide-react";

import {
  ACCOUNT_TYPES,
  PROFESSIONS,
  ORGANIZATION_TYPES,
  COUNTRIES,
  type AccountType
} from "../data/accountTypes";

const icons = {
  FAN: Headphones,
  ARTIST: MicVocal,
  PROFESSIONAL: BriefcaseBusiness,
  ORGANIZATION: Building2
};

const fieldClass =
  "w-full rounded-xl border border-white/10 " +
  "bg-[#151517] px-4 py-3 text-white " +
  "outline-none focus:border-[#ff783e]";

export default function RegisterForm({
  initialType = "FAN",
  phoneRegistrationEnabled = false
}: {
  initialType?: AccountType;
  phoneRegistrationEnabled?: boolean;
}) {
  const [step, setStep] = useState(1);

  const [accountType, setAccountType] =
    useState<AccountType>(initialType);

  const offerPhoneRegistration =
    phoneRegistrationEnabled && step === 1 && accountType === "FAN";

  const [details, setDetails] = useState({
    name: "",
    username: "",
    email: "",
    country: "CF",
    otherCountry: "",
    stageName: "",
    professionalName: "",
    profession: "",
    organizationName: "",
    organizationType: ""
  });

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState("");

  function update(
    field: keyof typeof details,
    value: string
  ) {
    setDetails(previous => ({
      ...previous,
      [field]: value
    }));

    setMessage("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (offerPhoneRegistration) return;

    if (step < 3) {
      setStep(previous => previous + 1);
      return;
    }

    if (password.length < 12) {
      setMessage(
        "Le mot de passe doit contenir au moins 12 caractères."
      );
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Les mots de passe ne correspondent pas.");
      return;
    }

    if (!accepted) {
      setMessage("Veuillez accepter les conditions générales.");
      return;
    }

    setPassword("");
    setConfirmPassword("");

    setMessage(
      "Le formulaire est prêt. La création réelle du compte sera activée avec le serveur Auth."
    );
  }

  return (
    <div>

      <p className="mb-3 text-xs font-semibold
        tracking-[0.25em] text-[#ff783e]">
        REJOIGNEZ KÖDÖRÖ MUSIC
      </p>

      <h1 className="text-4xl font-black tracking-tight">
        Créer un compte
      </h1>

      <p className="mt-3 text-sm text-zinc-400">
        Rejoignez l&apos;écosystème musical africain.
      </p>

      <div className="mb-8 mt-7">

        <div className="mb-3 flex justify-between text-xs
          text-zinc-400">

          <span>Étape {step} sur 3</span>

          <span>
            {["Type de compte", "Informations", "Sécurité"][step - 1]}
          </span>
        </div>

        <div className="flex gap-2">
          {[1, 2, 3].map(item => (
            <div key={item}
              className={`h-1.5 flex-1 rounded-full ${
                item <= step
                  ? "bg-[#ff783e]"
                  : "bg-zinc-800"
              }`} />
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">

        {step === 1 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {ACCOUNT_TYPES.map(type => {
              const Icon = icons[type.id];

              const selected = accountType === type.id;

              return (
                <button key={type.id} type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setAccountType(type.id);
                    setMessage("");
                  }}
                  className={`rounded-2xl border p-5
                    text-left transition ${
                    selected
                      ? "border-[#ff783e] bg-[#ff783e]/10"
                      : "border-white/10 bg-[#151517]"
                  }`}>

                  <div className="mb-5 flex
                    items-center justify-between">

                    <Icon size={27} className="text-[#ff783e]" />

                    {selected && (
                      <CheckCircle2
                        size={20}
                        className="text-[#ff783e]"
                      />
                    )}
                  </div>

                  <p className="font-bold">{type.title}</p>

                  <p className="mt-2 text-xs
                    leading-relaxed text-zinc-400">

                    {type.description}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">

            <label className="block space-y-2">
              <span className="text-sm">Nom complet</span>

              <input required maxLength={120}
                autoComplete="name"
                value={details.name}
                onChange={e => update("name", e.target.value)}
                className={fieldClass} />
            </label>

            <label className="block space-y-2">
              <span className="text-sm">Nom d&apos;utilisateur</span>

              <input required minLength={3} maxLength={50}
                autoComplete="username"
                pattern="[a-z0-9_.\\-]{3,50}"
                value={details.username}
                onChange={e => update(
                  "username",
                  e.target.value.toLowerCase()
                )}
                className={fieldClass} />

              <span className="text-xs text-zinc-500">
                Lettres minuscules, chiffres, points et tirets.
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm">Adresse email</span>

              <input required type="email" maxLength={320}
                autoComplete="email"
                value={details.email}
                onChange={e => update("email", e.target.value)}
                className={fieldClass} />
            </label>

            <label className="block space-y-2">
              <span className="text-sm">Pays de résidence</span>

              <select required value={details.country}
                onChange={e => update("country", e.target.value)}
                className={fieldClass}>

                {COUNTRIES.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}

                <option value="OTHER">Autre pays</option>
              </select>
            </label>

            {details.country === "OTHER" && (
              <label className="block space-y-2">
                <span className="text-sm">Précisez votre pays</span>

                <input required maxLength={100}
                  value={details.otherCountry}
                  onChange={e => update(
                    "otherCountry", e.target.value
                  )}
                  className={fieldClass} />
              </label>
            )}

            {accountType === "ARTIST" && (
              <label className="block space-y-2">

                <span className="text-sm">Nom de scène</span>

                <input required maxLength={160}
                  value={details.stageName}
                  onChange={e => update(
                    "stageName", e.target.value
                  )}
                  className={fieldClass} />
              </label>
            )}

            {accountType === "PROFESSIONAL" && (
              <>

                <label className="block space-y-2">
                  <span className="text-sm">Nom professionnel</span>

                  <input required maxLength={160}
                    value={details.professionalName}
                    onChange={e => update(
                      "professionalName", e.target.value
                    )}
                    className={fieldClass} />
                </label>

                <label className="block space-y-2">
                  <span className="text-sm">Votre profession</span>

                  <select required value={details.profession}
                    onChange={e => update(
                      "profession", e.target.value
                    )}
                    className={fieldClass}>

                    <option value="">Choisir votre métier</option>

                    {PROFESSIONS.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {accountType === "ORGANIZATION" && (
              <>

                <label className="block space-y-2">
                  <span className="text-sm">
                    Nom légal de l&apos;organisation
                  </span>

                  <input required maxLength={250}
                    value={details.organizationName}
                    onChange={e => update(
                      "organizationName", e.target.value
                    )}
                    className={fieldClass} />
                </label>

                <label className="block space-y-2">
                  <span className="text-sm">
                    Type d&apos;organisation
                  </span>

                  <select required value={details.organizationType}
                    onChange={e => update(
                      "organizationType", e.target.value
                    )}
                    className={fieldClass}>

                    <option value="">Choisir une catégorie</option>

                    {ORGANIZATION_TYPES.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">

            <label className="block space-y-2">
              <span className="text-sm">Mot de passe</span>

              <div className="flex items-center gap-2">

                <input required minLength={12} maxLength={256}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className={fieldClass} />

                <button type="button"
                  aria-label={showPassword
                    ? "Masquer les mots de passe"
                    : "Afficher les mots de passe"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-2 text-zinc-400">

                  {showPassword
                    ? <EyeOff size={20} />
                    : <Eye size={20} />}
                </button>
              </div>

              <span className="text-xs text-zinc-500">
                Au minimum 12 caractères.
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm">Confirmer le mot de passe</span>

              <input required minLength={12} maxLength={256}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className={fieldClass} />
            </label>

            <div className="flex items-start gap-3">

              <input id="terms" type="checkbox"
                required checked={accepted}
                onChange={e => setAccepted(e.target.checked)}
                className="mt-1 accent-[#ff783e]" />

              <div className="text-sm leading-relaxed text-zinc-400">

                <label htmlFor="terms">
                  J&apos;accepte les conditions générales.
                </label>

                <div>
                  <Link href="/legal/cgu"
                    className="text-[#ff783e]">
                    Conditions générales
                  </Link>

                  {" · "}

                  <Link href="/legal/confidentialite"
                    className="text-[#ff783e]">
                    Politique de confidentialité
                  </Link>
                </div>

              </div>
            </div>
          </div>
        )}

        {message && (
          <p role="status"
            className="rounded-xl border border-[#ff783e]/30
            bg-[#ff783e]/10 p-4 text-sm text-[#ff9b70]">

            {message}
          </p>
        )}

        <div className="flex gap-3">

          {step > 1 && (
            <button type="button"
              onClick={() => {
                setStep(previous => previous - 1);
                setMessage("");
              }}
              className="flex items-center gap-2 rounded-xl
              border border-white/10 px-4 py-4">

              <ArrowLeft size={17} /> Retour
            </button>
          )}

          {offerPhoneRegistration ? (
            <Link href="/register/phone"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl
                bg-[#ff783e] py-4 font-bold text-black hover:bg-[#ff925f]">
              Continuer avec mon téléphone
              <ArrowRight size={17} />
            </Link>
          ) : (
            <button type="submit"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl
                bg-[#ff783e] py-4 font-bold text-black hover:bg-[#ff925f]">
              {step === 3 ? "Créer mon compte" : "Continuer"}
              <ArrowRight size={17} />
            </button>
          )}
        </div>

        {phoneRegistrationEnabled && accountType === "ORGANIZATION" && <p className="rounded-xl border border-current p-3 text-sm">Authentifie-toi et déclare ta structure depuis <Link href="/business/organization" className="underline">l’espace organisation</Link>. Une demande devra être approuvée.</p>}
        {phoneRegistrationEnabled && accountType === "PROFESSIONAL" && <p className="rounded-xl border border-current p-3 text-sm">Pour créer un compte professionnel, authentifie-toi puis soumets ta demande dans <Link href="/business/professional" className="underline">Music Business</Link>.</p>}
        {offerPhoneRegistration ? (
          <div className="space-y-2 text-xs leading-relaxed text-zinc-400">
            <p>Inscription auditeur disponible avec le simulateur SMS local.</p>
            <button type="button" onClick={() => { setStep(2); setMessage(""); }}
              className="font-semibold text-[#ff783e] hover:underline">
              Utiliser le formulaire email (en préparation)
            </button>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-zinc-500">
            Interface de préparation : aucun compte réel
            ne sera créé et aucune donnée ne sera transmise.
          </p>
        )}
      </form>

      <p className="mt-8 text-center text-sm text-zinc-400">

        Vous avez déjà un compte ?{" "}

        <Link href="/login"
          className="font-semibold text-[#ff783e]">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
