// apps/web/src/app/layout.tsx
import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { Inter } from "next/font/google";
import "./globals.css";
import {ThemeBootstrap} from "@/components/theme/ThemeBootstrap";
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
    <html lang="fr" className="dark" data-kodoro-theme="dark" suppressHydrationWarning>
      <body
        className={`${inter.className} bg-zinc-950 text-zinc-100 antialiased min-h-screen flex flex-col`}
      >
        <ThemeBootstrap />
        <ApplicationExperience listenerEnabled={getLocalPhoneRegistrationConfig() !== null}>
          {children}
        </ApplicationExperience>
      </body>
    </html>
  );
}