import type { Metadata } from "next";
import { ListenerPlaylistsPage } from "@/features/library/components/ListenerPlaylistsPage";

export const metadata: Metadata = {
  title: "Mes playlists | Ködörö Music",
};

export default function Page() {
  return <ListenerPlaylistsPage />;
}
