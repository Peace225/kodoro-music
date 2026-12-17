import type { Metadata } from "next";
import { CatalogLive } from "@/features/catalog/components/CatalogLive";
export const metadata: Metadata = { title: "Catalogue musical | Ködörö Music", description: "Découvrez le catalogue musical Ködörö Music." };
export default function Page() { return <CatalogLive />; }
