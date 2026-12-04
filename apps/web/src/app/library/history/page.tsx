import type { Metadata } from "next";
import { ListeningHistoryPage } from "@/features/library/components/ListeningHistoryPage";

export const metadata: Metadata = {
  title: "Écoutés récemment | Ködörö Music",
};

export default function Page() {
  return <ListeningHistoryPage />;
}
