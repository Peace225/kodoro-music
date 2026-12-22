// apps/web/src/app/layout.tsx
import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { Inter } from "next/font/google";
import "./globals.css";
import { ApplicationExperience } from "@/components/layout/ApplicationExperience";
import { getLocalPhoneRegistrationConfig } from "@/features/auth/data/local-phone-registration";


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
        <ApplicationExperience listenerEnabled={getLocalPhoneRegistrationConfig() !== null}>
          {children}
        </ApplicationExperience>
      </body>
    </html>
  );
}