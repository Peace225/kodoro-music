import type { Metadata } from "next";

import {
  FavoritesPage,
} from "@/features/library/components/FavoritesPage";

export const metadata: Metadata = {
  title: "Mes favoris | Ködörö Music",
};

export default function Page() {
  return <FavoritesPage />;
}
