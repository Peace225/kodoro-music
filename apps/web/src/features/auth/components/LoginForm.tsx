"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  ArrowRight,
  Info
} from "lucide-react";

export default function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage(
      "La connexion sera activée après l'intégration sécurisée du serveur Auth."
    );
  }

  return (
    <div>

      <p className="mb-3 text-xs font-semibold
        tracking-[0.25em] text-[#ff783e]">
        VOTRE ESPACE MUSICAL
      </p>

      <h1 className="text-4xl font-black tracking-tight
        sm:text-5xl">
        Bon retour.
      </h1>

      <p className="mb-8 mt-3 text-zinc-400">
        Connectez-vous à votre univers KÖDÖRÖ MUSIC.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">



        <div className="space-y-2">

          <label htmlFor="email" className="text-sm">
            Adresse email
          </label>

          <div className="flex items-center gap-3
            rounded-xl border border-white/10
            bg-[#151517] px-4 focus-within:border-[#ff783e]">

            <Mail size={18} className="text-zinc-500" />

            <input id="email" name="email"
              type="email" autoComplete="email"
              maxLength={320} required
              placeholder="vous@exemple.com"
              className="min-w-0 flex-1 bg-transparent
              py-4 outline-none" />
          </div>
        </div>

        <div className="space-y-2">

          <label htmlFor="password" className="text-sm">
            Mot de passe
          </label>

          <div className="flex items-center gap-3
            rounded-xl border border-white/10
            bg-[#151517] px-4 focus-within:border-[#ff783e]">

            <LockKeyhole size={18} className="text-zinc-500" />

            <input id="password" name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required maxLength={256}
              placeholder="Votre mot de passe"
              className="min-w-0 flex-1 bg-transparent
              py-4 outline-none" />

            <button type="button"
              aria-label={showPassword
                ? "Masquer le mot de passe"
                : "Afficher le mot de passe"}
              onClick={() => setShowPassword(!showPassword)}
              className="text-zinc-400">

              {showPassword
                ? <EyeOff size={18} />
                : <Eye size={18} />}
            </button>
          </div>

          <p className="text-right text-xs text-zinc-500">
            Récupération du mot de passe prochainement disponible.
          </p>

        </div>

        <button type="submit"
          className="flex w-full items-center
          justify-center gap-3 rounded-xl
          bg-[#ff783e] py-4 font-bold text-black
          transition hover:bg-[#ff925f]">

          Se connecter <ArrowRight size={18} />
        </button>

        <div role="status"
          className="flex gap-3 rounded-xl
          border border-white/10 p-4
          text-sm text-zinc-400">

          <Info size={18} className="shrink-0" />

          {message ||
            "Interface en préparation. Aucune donnée de connexion ne sera transmise."}

        </div>
      </form>

      <div className="mt-8 border-t border-white/10 pt-8">

        <p className="mb-4 text-center text-sm text-zinc-400">
          Nouveau sur KÖDÖRÖ MUSIC ?
        </p>

        <Link href="/register"
          className="block rounded-xl
          border border-[#ff783e] py-4
          text-center font-semibold text-[#ff783e]
          hover:bg-[#ff783e]/10">

          Créer un compte
        </Link>

      </div>
    </div>
  );
}
