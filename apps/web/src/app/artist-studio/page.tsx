import type { Metadata } from "next";

import {
  ArtistStudioPage,
} from "@/features/artist-studio/components/ArtistStudioPage";

export const metadata: Metadata = {
  title: "Artist Studio Pro | Ködörö Music",
  description:
    "Découvrez les futurs outils professionnels de distribution musicale, de marketing, de gestion de carrière et de rémunération des artistes.",
};

export default function Page() {
  return <ArtistStudioPage />;
}
