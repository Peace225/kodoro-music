import Image from "next/image";
import {
  CENTRAL_AFRICAN_COUNTRIES,
} from "@/data/africanCountries";

interface CountryFlagProps {
  code: string;
  className?: string;
}

export function CountryFlag({
  code,
  className = "",
}: CountryFlagProps) {
  const country = CENTRAL_AFRICAN_COUNTRIES.find(
    item => item.code === code.toLowerCase()
  );

  if (!country) {
    return (
      <span
        aria-label="Territoire non renseigné"
        className={`inline-block rounded-md bg-white/10 ${className}`}
      />
    );
  }

  return (
    <Image
      src={`/flags/${country.code}.svg`}
      alt={`Drapeau — ${country.name}`}
      width={80}
      height={60}
      unoptimized
      className={`aspect-[4/3] rounded-md object-contain ${className}`}
    />
  );
}
