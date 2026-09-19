import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full border-t border-zinc-800/80 bg-zinc-950 py-8 px-6 text-zinc-500 text-sm">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <p>&copy; {new Date().getFullYear()} Kodoro Music. Tous droits réservés.</p>
        <div className="flex items-center gap-6">
          <Link href="/privacy" className="hover:text-zinc-300 transition">Politique de confidentialité</Link>
          <Link href="/terms" className="hover:text-zinc-300 transition">Conditions d&apos;utilisation</Link>
          <Link href="/contact" className="hover:text-zinc-300 transition">Support & Contact</Link>
        </div>
      </div>
    </footer>
  );
}