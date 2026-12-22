import type { Metadata } from "next";

import { ListenerFavoritesPage } from "@/features/library/components/ListenerFavoritesPage";

export const metadata: Metadata = {
  title: "Mes favoris | Ködörö Music",
};

export default function Page() {
  return <ListenerFavoritesPage />;
}
