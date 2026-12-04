import Link from "next/link";

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-lg rounded-3xl border border-zinc-800 bg-zinc-900 p-10 text-center">
        <p className="font-bold tracking-widest text-orange-400">
          KÖDÖRÖ MUSIC
        </p>
        <h1 className="mt-6 text-3xl font-black">
          Rejoindre Ködörö Music
        </h1>
        <p className="mt-5 leading-relaxed text-zinc-400">
          Auditeurs, artistes, producteurs, professionnels, formateurs et organisateurs : les inscriptions seront ouvertes après l&apos;intégration des comptes.
        </p>
        <Link href="/" className="mt-8 inline-block rounded-xl bg-[#ff783e] px-6 py-3 font-bold text-black">
          Retour à l&apos;accueil
        </Link>
      </div>
    </main>
  );
}
