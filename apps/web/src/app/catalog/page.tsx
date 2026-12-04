import type { Metadata } from "next";
import { CatalogPremium } from "@/features/catalog/components/CatalogPremium";
export const metadata: Metadata = { title: "Catalogue musical | Ködörö Music", description: "Explorez le catalogue de démonstration Ködörö Music." };
export default function Page() { return <CatalogPremium />; }
