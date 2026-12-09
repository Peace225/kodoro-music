import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ArrowLeft,
  Scale,
  FileText,
} from "lucide-react";

import {
  LEGAL_DOCUMENTS,
  getLegalDocument,
} from "@/features/legal/data/legalDocuments";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return LEGAL_DOCUMENTS.map(document => ({
    slug: document.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const document = getLegalDocument(slug);

  if (!document) return {};

  return {
    title: `${document.title} | Ködörö Music`,
    description: document.description,
  };
}

export default async function Page({
  params,
}: PageProps) {
  const { slug } = await params;
  const document = getLegalDocument(slug);

  if (!document) notFound();

  const related = LEGAL_DOCUMENTS.filter(
    item =>
      item.category === document.category &&
      item.slug !== document.slug
  ).slice(0, 4);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">

      <Link
        href="/legal"
        className="inline-flex items-center gap-2 text-sm text-orange-400"
      >
        <ArrowLeft size={17} />
        Centre juridique
      </Link>

      <header className="mt-7 rounded-[28px] border border-white/10 bg-[#151517] p-7 sm:p-10">

        <Scale
          size={34}
          className="text-orange-400"
        />

        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-orange-400">
          {document.category}
        </p>

        <h1 className="mt-3 text-3xl font-black sm:text-5xl">
          {document.title}
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          {document.description}
        </p>

        <p className="mt-5 text-xs text-amber-300">
          Version informative provisoire · Non contractuelle
        </p>

      </header>

      <nav
        aria-label="Sommaire du document"
        className="mt-6 rounded-xl border border-white/10 bg-[#151517] p-5"
      >
        <h2 className="font-bold">Sommaire</h2>

        <ol className="mt-4 space-y-3">
          {document.sections.map((section, index) => (
            <li key={section.title}>
              <a
                href={`#section-${index + 1}`}
                className="text-sm text-zinc-300 hover:text-orange-400"
              >
                {index + 1}. {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <article className="mt-6 space-y-8 rounded-[28px] border border-white/10 bg-[#151517] p-6 sm:p-10">

        {document.sections.map((section, index) => (
          <section
            key={section.title}
            id={`section-${index + 1}`}
            className="scroll-mt-28"
          >
            <h2 className="text-xl font-bold">
              <span className="mr-3 text-orange-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              {section.title}
            </h2>

            <p className="mt-4 text-sm leading-8 text-zinc-300">
              {section.content}
            </p>
          </section>
        ))}

      </article>

      <section className="mt-8 rounded-xl border border-white/10 p-6">

        <h2 className="font-bold">
          Ressources institutionnelles
        </h2>

        <div className="mt-4 space-y-3 text-sm">

          <a
            href="https://www.wipo.int/en/web/music/"
            target="_blank"
            rel="noopener noreferrer"
            className="block text-orange-400 hover:underline"
          >
            OMPI — Musique et propriété intellectuelle
          </a>

          <a
            href="https://oapi.int/cadre-juridique/accord-de-bangui/"
            target="_blank"
            rel="noopener noreferrer"
            className="block text-orange-400 hover:underline"
          >
            OAPI — Accord de Bangui
          </a>

        </div>

      </section>

      {related.length > 0 && (
        <section className="mt-10">

          <h2 className="text-xl font-bold">
            Documents associés
          </h2>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">

            {related.map(item => (
              <Link
                key={item.slug}
                href={`/legal/${item.slug}`}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#151517] p-4 text-sm hover:border-orange-400/30"
              >
                <FileText
                  size={19}
                  className="shrink-0 text-orange-400"
                />
                {item.title}
              </Link>
            ))}

          </div>
        </section>
      )}

    </main>
  );
}
