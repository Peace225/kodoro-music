import {
  Headphones,
  Mic2,
  BriefcaseBusiness,
  Wallet,
  GraduationCap,
  Ticket,
  Landmark,
} from "lucide-react";

import type { PoleId } from "@/features/poles";

const icons = {
  streaming: Headphones,
  "artist-studio": Mic2,
  business: BriefcaseBusiness,
  pay: Wallet,
  academy: GraduationCap,
  live: Ticket,
  heritage: Landmark,
};

export function PoleIcon({
  id,
  className,
}: {
  id: PoleId;
  className?: string;
}) {
  const Icon = icons[id];

  return <Icon className={className} aria-hidden="true" />;
}
