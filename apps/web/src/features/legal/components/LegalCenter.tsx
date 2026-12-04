"use client";

import { useState } from "react";
import Link from "next/link";

import {
  Scale,
  ShieldCheck,
  FileText,
  Search,
  ArrowUpRight,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  LEGAL_DOCUMENTS,
  LEGAL_CATEGORIES,
} from "../data/legalDocuments";

export function LegalCenter() {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tout");

  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const filtered = LEGAL_DOCUMENTS.filter(document => {
    const matchesCategory =
      category === "Tout" ||
      category === document.category;

    const matchesQuery = normalize(
      `${document.title} ${document.description}`
    ).includes(normalize(query.trim()));

    return matchesCategory && matchesQuery;
  });

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-8">

      <section className="relative isolate overflow-hidden rounded-[30px] border border-orange-400/15 bg-[#171310] p-8 sm:p-12">

        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 -z-10 h-96 w-96 rounded-full bg-orange-500/15 blur-[110px]"
        />

        <motion.div
          initial={reduced ? false : {
            opacity: 0,
            y: 18,
          }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.5 }}
        >

          <Scale
            size={42}
            className="text-orange-400"
          />

          <p className="mt-6 text-xs font-bold uppercase tracking-[.25em] text-orange-400">
            CENTRE JURIDIQUE KÖDÖRÖ
          </p>

          <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-6xl">
            Votre création.
            <span className="block text-[#ff783e]">
              Vos droits.
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-zinc-300">
            Découvrez les principes juridiques,
            les licences et les conditions envisagées
            pour la valorisation des œuvres musicales.
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-500/10 px-4 py-2 text-xs text-teal-300">
            <ShieldCheck size={17} />
            Protection et transparence
          </div>

        </motion.div>

      </section>

      <aside className="rounded-xl border border-amber-400/20 bg-amber-500/5 p-4 text-sm leading-relaxed text-amber-100">
        Centre documentaire provisoire.
        Ces informations ne constituent pas encore
        les conditions contractuelles définitives
        de la plateforme.
      </aside>

      <section>

        <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#18181b] px-4 py-3">
          <Search
            size={20}
            className="text-orange-400"
          />
          <input
            type="search"
            aria-label="Rechercher un document juridique"
            placeholder="Rechercher un droit, une licence..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
          />
        </label>

        <div className="mt-5 flex flex-wrap gap-2">

          {["Tout", ...LEGAL_CATEGORIES].map(item => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                category === item
                  ? "bg-[#ff783e] text-black"
                  : "border border-white/10 bg-white/5 text-zinc-300"
              }`}
            >
              {item}
            </button>
          ))}

        </div>

        <p
          role="status"
          className="mt-6 text-xs text-zinc-400"
        >
          {filtered.length} document(s)
        </p>

        {filtered.length === 0 && (
          <div className="mt-6 rounded-xl border border-white/10 p-10 text-center text-zinc-400">
            Aucun document trouvé.
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {filtered.map((document, index) => (
            <motion.article
              key={document.slug}
              initial={reduced ? false : {
                opacity: 0,
                y: 12,
              }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: reduced ? 0 : 0.35,
                delay: reduced ? 0 : Math.min(index * 0.03, 0.3),
              }}
              className="rounded-2xl border border-white/10 bg-[#151517] p-6 transition hover:border-orange-400/30"
            >
              <FileText
                size={27}
                className="text-orange-400"
              />

              <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {document.category}
              </p>

              <h2 className="mt-2 text-lg font-bold">
                {document.title}
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                {document.description}
              </p>

              <Link
                href={`/legal/${document.slug}`}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-orange-400"
              >
                Consulter
                <ArrowUpRight size={15} />
              </Link>
            </motion.article>
          ))}

        </div>
      </section>

    </main>
  );
}
