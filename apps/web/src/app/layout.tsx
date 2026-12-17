import { PrivacyConsent } from "@/features/privacy/components/PrivacyConsent";
// apps/web/src/app/layout.tsx
import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { Inter } from "next/font/google";
import "./globals.css";
import { AudioProvider } from "../context/AudioContext";
import { GlobalAudioPlayerBar } from "../components/GlobalAudioPlayerBar";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { ListenerAccountProvider } from "@/features/auth/components/ListenerAccountProvider";
import { getLocalPhoneRegistrationConfig } from "@/features/auth/data/local-phone-registration";

// 1. Importation du ToastProvider
import { ToastProvider } from "../components/social/ToastProvider"; 

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${BRAND.displayName} — ${BRAND.slogan}`,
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
            <ListenerAccountProvider enabled={getLocalPhoneRegistrationConfig() !== null}>
              <PlatformShell>{children}</PlatformShell>
            </ListenerAccountProvider>

            {/* Barre de lecture fixe en bas */}
            <GlobalAudioPlayerBar />
            <PrivacyConsent />
          </AudioProvider>
        </ToastProvider>
      </body>
    </html>
  );
}