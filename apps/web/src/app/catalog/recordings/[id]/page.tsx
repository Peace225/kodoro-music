import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CatalogDetailLive } from "@/features/catalog/components/CatalogDetailLive";
import { catalogIdSchema } from "@/features/catalog/services/catalog-contract";

export const metadata: Metadata = {
  title: "Enregistrement musical | Ködörö Music",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!catalogIdSchema.safeParse(id).success) {
    notFound();
  }

  return (
    <CatalogDetailLive
      key={`recording:${id}`}
      kind="recording"
      identifier={id}
    />
  );
}
