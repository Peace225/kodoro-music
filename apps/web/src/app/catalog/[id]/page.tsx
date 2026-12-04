import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { INITIAL_TRACKS } from "@/data/catalogData";

import {
  TrackDetail,
} from "@/features/catalog/components/TrackDetail";

export const dynamicParams = false;

export function generateStaticParams() {
  return INITIAL_TRACKS.map(track => ({
    id: track.id,
  }));
}

interface TrackPageProps {
  params: Promise<{
    id: string;
  }>;
}

export async function generateMetadata({
  params,
}: TrackPageProps): Promise<Metadata> {
  const { id } = await params;

  const track = INITIAL_TRACKS.find(
    item => item.id === id
  );

  if (!track) {
    return { title: "Titre introuvable" };
  }

  return {
    title: `${track.title} — ${track.artist} | Ködörö Music`,
    description: "Découvrez ce titre du catalogue de démonstration Ködörö Music.",
  };
}

export default async function TrackDetailPage({
  params,
}: TrackPageProps) {
  const { id } = await params;

  const track = INITIAL_TRACKS.find(
    item => item.id === id
  );

  if (!track) notFound();

  const related = INITIAL_TRACKS
    .filter(item => item.id !== track.id)
    .sort((a, b) =>
      Number(b.genre === track.genre) -
      Number(a.genre === track.genre)
    )
    .slice(0, 4);

  return (
    <TrackDetail
      track={track}
      related={related}
    />
  );
}
