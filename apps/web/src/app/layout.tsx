// apps/web/src/app/layout.tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AudioProvider } from "../context/AudioContext";
import { GlobalAudioPlayerBar } from "../components/GlobalAudioPlayerBar";
import { Navbar } from "../components/Navbar";

// 1. Importation du ToastProvider
import { ToastProvider } from "../components/social/ToastProvider"; 

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Kodoro Music - Plateforme Musicale & Artistique",
  description:
    "Découvrez et diffusez vos morceaux, gérez vos événements et profitez d'une expérience musicale immersive.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!children) return null;

  return (
    <html lang="fr" className="dark">
      <body
        className={`${inter.className} bg-zinc-950 text-zinc-100 antialiased min-h-screen flex flex-col`}
      >
        {/* 2. Ajout du ToastProvider à la racine */}
        <ToastProvider>
          <AudioProvider>
            {/* Conteneur global centré et élargi à 1400px pour la Navbar et le contenu principal */}
            <div className="w-full max-w-[1400px] mx-auto flex-1 flex flex-col px-6 sm:px-8 lg:px-10">
              <Navbar />
              <main className="flex-1 flex flex-col w-full">{children}</main>
            </div>

            {/* Barre de lecture fixe en bas */}
            <GlobalAudioPlayerBar />
          </AudioProvider>
        </ToastProvider>
      </body>
    </html>
  );
}