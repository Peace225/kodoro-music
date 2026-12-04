import type { Metadata } from "next";
import { LivePremiumPage } from "@/features/music-live/components/LivePremiumPage";

export const metadata: Metadata = { title: "Music Live | Ködörö Music" };

export default function Page() { return <LivePremiumPage />; }
