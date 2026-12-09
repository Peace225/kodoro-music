import type { Metadata } from "next";
import { LegalCenter } from "@/features/legal/components/LegalCenter";

export const metadata: Metadata = {
  title: "Centre juridique | Ködörö Music",
  description:
    "Droits d’auteur, droits voisins, licences et commercialisation musicale.",
};

export default function Page() {
  return <LegalCenter />;
}
