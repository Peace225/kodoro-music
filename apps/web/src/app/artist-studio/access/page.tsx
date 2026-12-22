import type { Metadata } from "next";
import { ArtistAccessPage } from "@/features/artist-studio/components/ArtistAccessPage";

export const metadata: Metadata = { title: "Demande d’accès artiste | Ködörö Music" };
export default function Page() { return <ArtistAccessPage />; }
