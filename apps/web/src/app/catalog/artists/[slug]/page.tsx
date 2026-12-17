import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CatalogDetailLive } from "@/features/catalog/components/CatalogDetailLive";
import { catalogSlugSchema } from "@/features/catalog/services/catalog-contract";

export const metadata: Metadata = {
  title: "Artiste | Ködörö Music",
};

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!catalogSlugSchema.safeParse(slug).success) {
    notFound();
  }

  return (
    <CatalogDetailLive
      key={`artist:${slug}`}
      kind="artist"
      identifier={slug}
    />
  );
}
