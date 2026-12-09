import type { Metadata } from "next";
import { SmartSearchPage } from "@/features/search/components/SmartSearchPage";

export const metadata: Metadata = {
  title: "Recherche musicale | Ködörö Music",
  description:
    "Recherchez des titres, artistes, genres et playlists musicales.",
};

type PageProps = {
  searchParams: Promise<{
    q?: string | string[];
  }>;
};

export default async function Page({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const query =
    typeof params.q === "string"
      ? params.q.slice(0, 150)
      : "";

  return (
    <SmartSearchPage
      key={query}
      initialQuery={query}
    />
  );
}
