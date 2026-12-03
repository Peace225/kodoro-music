import { PolePage } from "@/components/shared/PolePage";
import { POLES } from "@/features/poles";

export default function Page() {
  const pole = POLES.find((item) => item.id === "artist-studio");

  if (!pole) {
    throw new Error("Pole introuvable");
  }

  return <PolePage pole={pole} />;
}
