import type { Metadata } from "next";
import { RightsStudio } from "@/features/rights/components/RightsStudio";

export const metadata: Metadata = {
  title: "Gestion des droits | Ködörö Music",
  description:
    "Préparation des dossiers de droits et de commercialisation musicale.",
};

export default function Page() {
  return <RightsStudio />;
}
