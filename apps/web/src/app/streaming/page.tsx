import type { Metadata } from "next";

import { StreamingPage } from "@/features/streaming/components/StreamingPage";

export const metadata: Metadata = {
  title: "Music Streaming | Ködörö Music",
  description:
    "Découvrez une expérience de streaming musicale immersive, éditoriale et premium sur Ködörö Music.",
};

export default function Page() {
  return <StreamingPage />;
}
