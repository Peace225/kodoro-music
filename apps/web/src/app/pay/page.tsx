import type { Metadata } from "next";
import { PayPremiumPage } from "@/features/music-pay/components/PayPremiumPage";

export const metadata: Metadata = { title: "Music Pay | Ködörö Music" };

export default function Page() { return <PayPremiumPage />; }
