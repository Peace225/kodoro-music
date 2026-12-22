import type { Metadata } from "next";
import { ListenerAccountHistoryPage } from "@/features/library/components/ListenerAccountHistoryPage";

export const metadata: Metadata = {
  title: "Écoutés récemment | Ködörö Music",
};

export default function Page() {
  return <ListenerAccountHistoryPage />;
}
