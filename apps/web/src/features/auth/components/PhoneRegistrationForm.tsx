"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Headphones, ShieldCheck } from "lucide-react";

import { COUNTRIES } from "../data/accountTypes";
import type { LocalPhoneRegistrationConfig } from "../data/local-phone-registration";
import {
  PhoneRegistrationApiError,
  requestPhoneOtp,
  verifyPhoneOtp,
  registerPhoneListener
} from "../services/phone-registration-api";

type Step = "phone" | "code" | "details" | "security" | "done";
type Operation = "request" | "verify" | "register";

const supportedCountries = new Set([
  "CF", "CM", "TD", "CG", "CD", "GA", "GQ", "AO", "ST", "BI",
  "RW", "CI", "SN", "BJ", "TG", "FR"
]);
const stepLabels: Record<Exclude<Step, "done">, string> = {
  phone: "Téléphone",
  code: "Vérification",
  details: "Informations",
  security: "Sécurité"
};
const fieldClass = "w-full rounded-xl border border-white/10 bg-[#151517] px-4 py-3 text-white outline-none focus:border-[#ff783e]";
const primaryClass = "flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff783e] px-4 py-4 font-bold text-black transition hover:bg-[#ff925f] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryClass = "flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-zinc-300 hover:border-[#ff783e]/50 disabled:opacity-50";

function secondsRemaining(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function messageFor(error: unknown, operation: Operation) {
  const status = error instanceof PhoneRegistrationApiError ? error.status : 0;
  if (status === 429) {
    return operation === "verify"
      ? "Trop de tentatives. Demandez un nouveau code lorsque le renvoi est disponible."
      : "Trop de demandes. Patientez avant de réessayer.";
  }
  if (status === 400) {
    return operation === "verify"
      ? "Ce code est incorrect ou expiré."
      : operation === "register"
        ? "Les informations, les consentements ou l’autorisation ne sont plus valides."
        : "Vérifiez le numéro saisi.";
  }
  if (status === 409) return "La création du compte n’a pas abouti. Vérifiez le nom d’utilisateur ou utilisez un autre numéro de test.";
  if (status === 503 || status === 0) return "Le simulateur local est indisponible. Vérifiez qu’il est lancé dans le terminal.";
  return "Une erreur est survenue. Réessayez dans quelques instants.";
}

export default function PhoneRegistrationForm({ config }: { config: LocalPhoneRegistrationConfig }) {
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState(config.testPhone);
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [codeExpiresAt, setCodeExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [locked, setLocked] = useState(false);
  const [grant, setGrant] = useState("");
  const [grantExpiresAt, setGrantExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [countryCode, setCountryCode] = useState("CF");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  const deviceId = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (step === "phone" || step === "done") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const codeRemaining = secondsRemaining(codeExpiresAt, now);
  const resendRemaining = secondsRemaining(resendAt, now);
  const grantRemaining = secondsRemaining(grantExpiresAt, now);
  const currentStep = step === "phone" ? 1 : step === "code" ? 2 : step === "details" ? 3 : 4;
  const grantExpired = (step === "details" || step === "security") && (!grant || grantRemaining === 0);

  function restart(messageText = "") {
    setStep("phone");
    setCode("");
    setChallengeId("");
    setCodeExpiresAt(0);
    setResendAt(0);
    setGrant("");
    setGrantExpiresAt(0);
    setPassword("");
    setConfirmPassword("");
    setTermsAccepted(false);
    setPrivacyAccepted(false);
    setLocked(false);
    setMessage(messageText);
  }

  async function perform(operation: Operation, action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      if (operation === "verify" && error instanceof PhoneRegistrationApiError && error.status === 429) {
        setLocked(true);
      }
      setMessage(messageFor(error, operation));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function requestCode() {
    const normalized = phone.trim();
    if (normalized !== config.testPhone) {
      setMessage("Ce simulateur accepte uniquement le numéro de test configuré.");
      return;
    }
    if (step === "code" && resendRemaining > 0) return;

    await perform("request", async () => {
      if (!deviceId.current && typeof globalThis.crypto?.randomUUID === "function") {
        deviceId.current = globalThis.crypto.randomUUID();
      }
      const result = await requestPhoneOtp(config.apiBaseUrl, normalized, deviceId.current);
      const time = Date.now();
      setNow(time);
      setPhone(normalized);
      setChallengeId(result.challengeId);
      setCode("");
      setCodeExpiresAt(time + result.expiresInSeconds * 1000);
      setResendAt(time + result.resendAfterSeconds * 1000);
      setGrant("");
      setGrantExpiresAt(0);
      setLocked(false);
      setStep("code");
    });
  }

  async function verifyCode() {
    if (!challengeId || !/^[0-9]{6}$/.test(code) || locked || codeRemaining === 0) return;
    await perform("verify", async () => {
      const result = await verifyPhoneOtp(config.apiBaseUrl, challengeId, code);
      const time = Date.now();
      setNow(time);
      setGrant(result.registrationGrant);
      setGrantExpiresAt(time + result.expiresInSeconds * 1000);
      setCode("");
      setStep("details");
    });
  }

  async function createAccount() {
    if (!grant || secondsRemaining(grantExpiresAt, Date.now()) === 0) {
      restart("Votre autorisation a expiré. Vérifiez à nouveau votre téléphone.");
      return;
    }
    if (password.length < 12 || password.length > 256) {
      setMessage("Le mot de passe doit contenir entre 12 et 256 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Les mots de passe ne correspondent pas.");
      return;
    }
    if (!termsAccepted || !privacyAccepted) {
      setMessage("Veuillez accepter séparément les deux documents de test.");
      return;
    }
    await perform("register", async () => {
      await registerPhoneListener(config.apiBaseUrl, {
        accountType: "FAN",
        registrationGrant: grant,
        username: username.trim().toLowerCase(),
        displayName: name.trim(),
        countryCode,
        password,
        termsDocumentId: config.terms.id,
        privacyDocumentId: config.privacy.id,
        acceptedTerms: true,
        acceptedPrivacy: true
      });
      setGrant("");
      setGrantExpiresAt(0);
      setPassword("");
      setConfirmPassword("");
      setCode("");
      setName("");
      setUsername("");
      setChallengeId("");
      setStep("done");
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || pending.current) return;
    if (step === "phone") { void requestCode(); return; }
    if (step === "code") { void verifyCode(); return; }
    if (step === "details") {
      if (grantExpired) {
        restart("Votre autorisation a expiré. Vérifiez à nouveau votre téléphone.");
      } else if (!name.trim() || !/^[a-z0-9_.-]{3,50}$/.test(username.trim().toLowerCase()) || !supportedCountries.has(countryCode)) {
        setMessage("Vérifiez votre nom, votre nom d’utilisateur et votre pays.");
      } else {
        setMessage("");
        setStep("security");
      }
      return;
    }
    if (step === "security") void createAccount();
  }

  if (step === "done") {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#151517] p-7 text-center">
        <CheckCircle2 size={48} className="mx-auto mb-5 text-[#ff783e]" />
        <h1 className="text-3xl font-black">Compte de test créé</h1>
        <p role="status" className="mt-4 text-sm leading-relaxed text-zinc-400">
          Votre compte auditeur a été créé dans la base locale de développement.
          La connexion et les sessions restent à activer.
        </p>
        <Link href="/" className={`${primaryClass} mt-7`}>Retour à l’accueil</Link>
        <Link href="/login" className="mt-4 inline-block text-sm text-[#ff783e]">Voir la page de connexion</Link>
      </div>
    );
  }

  const headings = {
    phone: "Votre numéro de téléphone",
    code: "Vérifier le code",
    details: "Vos informations",
    security: "Protéger votre compte"
  };

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <Headphones size={22} className="text-[#ff783e]" />
        <span className="text-sm font-semibold text-zinc-300">Inscription auditeur</span>
      </div>

      <p className="mb-4 rounded-xl border border-[#ff783e]/25 bg-[#ff783e]/10 p-3 text-xs leading-relaxed text-[#ffb18d]">
        Simulation locale uniquement. Aucun SMS réel n’est envoyé.
        Le code apparaît dans le terminal du simulateur.
      </p>

      <h1 className="text-4xl font-black tracking-tight">{headings[step]}</h1>
      <div className="mb-7 mt-6">
        <div className="mb-3 flex justify-between text-xs text-zinc-400">
          <span>Étape {currentStep} sur 4</span>
          <span>{stepLabels[step]}</span>
        </div>
        <div className="flex gap-2" aria-hidden="true">
          {[1, 2, 3, 4].map(item => (
            <div key={item} className={`h-1.5 flex-1 rounded-full ${item <= currentStep ? "bg-[#ff783e]" : "bg-zinc-800"}`} />
          ))}
        </div>
      </div>

      {grantExpired && (
        <div role="alert" className="mb-5 rounded-xl border border-[#ff783e]/30 bg-[#ff783e]/10 p-4 text-sm text-[#ffb18d]">
          L’autorisation d’inscription a expiré.
          <button type="button" disabled={busy} onClick={() => restart()} className="mt-2 block font-bold underline">
            Recommencer la vérification
          </button>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy || grantExpired} className="space-y-5">
          {step === "phone" && (
            <>
              <label className="block space-y-2">
                <span className="text-sm">Numéro de téléphone</span>
                <input type="tel" autoComplete="tel" required maxLength={16}
                  value={phone} onChange={event => { setPhone(event.target.value); setMessage(""); }}
                  className={fieldClass} />
              </label>
              <p className="text-xs leading-relaxed text-zinc-400">
                Numéro autorisé pour ce test <strong className="text-zinc-200">{config.testPhone}</strong>.
              </p>
            </>
          )}

          {step === "code" && (
            <>
              <p className="text-sm text-zinc-400">Code de vérification pour <strong className="text-white">{phone}</strong>.</p>
              <label className="block space-y-2">
                <span className="text-sm">Code OTP à six chiffres</span>
                <input required type="text" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6}
                  value={code} onChange={event => { setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6)); setMessage(""); }}
                  className={`${fieldClass} text-center font-mono text-2xl tracking-[0.4em]`} />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="text-zinc-400">{codeRemaining > 0 ? `Expire dans ${formatDuration(codeRemaining)}` : "Code expiré"}</span>
                <button type="button" disabled={busy || resendRemaining > 0} onClick={() => { void requestCode(); }}
                  className="font-semibold text-[#ff783e] disabled:text-zinc-500">
                  {resendRemaining > 0 ? `Renvoyer dans ${formatDuration(resendRemaining)}` : "Renvoyer le code"}
                </button>
              </div>
            </>
          )}

          {step === "details" && (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">
                <ShieldCheck size={17} /> Téléphone vérifié
              </div>
              <label className="block space-y-2">
                <span className="text-sm">Nom complet</span>
                <input required maxLength={120} autoComplete="name" value={name}
                  onChange={event => setName(event.target.value)} className={fieldClass} />
              </label>
              <div className="space-y-2">
                <label htmlFor="phone-username" className="text-sm">Nom d’utilisateur</label>
                <input id="phone-username" required minLength={3} maxLength={50} autoComplete="username" value={username}
                  onChange={event => setUsername(event.target.value.toLowerCase())} className={fieldClass} />
                <p className="text-xs text-zinc-500">Lettres minuscules, chiffres, points et tirets.</p>
              </div>
              <label className="block space-y-2">
                <span className="text-sm">Pays de résidence</span>
                <select required value={countryCode} onChange={event => setCountryCode(event.target.value)} className={fieldClass}>
                  {COUNTRIES.filter(([key]) => supportedCountries.has(key)).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>
            </>
          )}

          {step === "security" && (
            <>
              <p className="text-xs text-zinc-400">Autorisation restante {formatDuration(grantRemaining)}</p>
              <div className="space-y-2">
                <label htmlFor="phone-password" className="text-sm">Mot de passe</label>
                <div className="flex items-center gap-2">
                  <input id="phone-password" required minLength={12} maxLength={256} type={showPassword ? "text" : "password"}
                    value={password} autoComplete="new-password" onChange={event => setPassword(event.target.value)}
                    className={fieldClass} />
                  <button type="button" aria-label={showPassword ? "Masquer les mots de passe" : "Afficher les mots de passe"}
                    onClick={() => setShowPassword(previous => !previous)} className="p-2 text-zinc-400">
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
                <p className="text-xs text-zinc-500">Au minimum 12 caractères.</p>
              </div>
              <label className="block space-y-2">
                <span className="text-sm">Confirmer le mot de passe</span>
                <input required minLength={12} maxLength={256} type={showPassword ? "text" : "password"}
                  value={confirmPassword} autoComplete="new-password" onChange={event => setConfirmPassword(event.target.value)}
                  className={fieldClass} />
              </label>
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#151517] p-4">
                <details className="text-sm leading-relaxed text-zinc-300">
                  <summary className="cursor-pointer font-semibold text-[#ff783e]">{config.terms.title}</summary>
                  <p className="mt-2">{config.terms.content}</p>
                </details>
                <label className="flex items-start gap-3 text-sm text-zinc-300">
                  <input type="checkbox" required checked={termsAccepted} onChange={event => setTermsAccepted(event.target.checked)}
                    className="mt-1 accent-[#ff783e]" />
                  J’accepte les conditions de test.
                </label>
                <div className="border-t border-white/10 pt-3">
                  <details className="text-sm leading-relaxed text-zinc-300">
                    <summary className="cursor-pointer font-semibold text-[#ff783e]">{config.privacy.title}</summary>
                    <p className="mt-2">{config.privacy.content}</p>
                  </details>
                  <label className="mt-3 flex items-start gap-3 text-sm text-zinc-300">
                    <input type="checkbox" required checked={privacyAccepted} onChange={event => setPrivacyAccepted(event.target.checked)}
                      className="mt-1 accent-[#ff783e]" />
                    J’accepte le document de confidentialité de test.
                  </label>
                </div>
              </div>
            </>
          )}

          {message && (
            <p role="alert" className="rounded-xl border border-[#ff783e]/30 bg-[#ff783e]/10 p-4 text-sm text-[#ffb18d]">{message}</p>
          )}

          <button type="submit"
            disabled={busy || grantExpired || (step === "code" && (locked || codeRemaining === 0 || code.length !== 6))}
            className={primaryClass}>
            {busy ? "Veuillez patienter…" : step === "phone" ? "Recevoir mon code"
              : step === "code" ? "Vérifier le code" : step === "details" ? "Continuer" : "Créer mon compte de test"}
            <ArrowRight size={17} />
          </button>
        </fieldset>
        {step === "security" ? (
          <button type="button" disabled={busy} onClick={() => { setStep("details"); setMessage(""); }} className={secondaryClass}>
            <ArrowLeft size={16} /> Retour aux informations
          </button>
        ) : step === "phone" ? (
          <Link href="/register" className={secondaryClass}><ArrowLeft size={16} /> Retour aux profils</Link>
        ) : (
          <button type="button" disabled={busy} onClick={() => restart()} className={secondaryClass}>
            <ArrowLeft size={16} /> Changer de numéro
          </button>
        )}
      </form>
    </div>
  );
}
