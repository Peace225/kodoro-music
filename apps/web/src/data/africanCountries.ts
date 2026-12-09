export interface AfricanCountry {
  code: string;
  name: string;
  available: boolean;
}

export const CENTRAL_AFRICAN_COUNTRIES: AfricanCountry[] = [
  { code: "cf", name: "Centrafrique", available: false },
  { code: "cm", name: "Cameroun", available: false },
  { code: "cg", name: "Congo", available: false },
  { code: "cd", name: "RD Congo", available: false },
  { code: "ga", name: "Gabon", available: false },
  { code: "td", name: "Tchad", available: false },
  { code: "gq", name: "Guinée équatoriale", available: false },
  { code: "ao", name: "Angola", available: false },
  { code: "st", name: "São Tomé-et-Príncipe", available: false },
  { code: "bi", name: "Burundi", available: false },
  { code: "rw", name: "Rwanda", available: false },
];
