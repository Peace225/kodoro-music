import type { Metadata } from "next";
import { LibraryGuest } from "@/features/library/components/LibraryGuest";

export const metadata: Metadata = {
  title: "Ma bibliothèque | Ködörö Music",
};

export default function Page() {
  return <LibraryGuest section="library" />;
}
