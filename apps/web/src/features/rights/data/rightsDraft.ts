export type Currency = "XAF" | "XOF";

export interface RightsDraft {
  title: string;
  genre: string;
  language: string;

  author: string;
  composer: string;
  performer: string;
  producer: string;
  masterOwner: string;
  label: string;
  isrc: string;

  rightsBasis: string;
  territories: string;
  licenceStart: string;
  licenceEnd: string;

  streaming: boolean;
  sale: boolean;
  download: boolean;

  currency: Currency;
  price: number;

  containsSamples: boolean;
  containsAI: boolean;
  declaration: boolean;
}

export const EMPTY_RIGHTS_DRAFT: RightsDraft = {
  title: "",
  genre: "",
  language: "",

  author: "",
  composer: "",
  performer: "",
  producer: "",
  masterOwner: "",
  label: "",
  isrc: "",

  rightsBasis: "",
  territories: "",
  licenceStart: "",
  licenceEnd: "",

  streaming: false,
  sale: false,
  download: false,

  currency: "XAF",
  price: 0,

  containsSamples: false,
  containsAI: false,
  declaration: false,
};

export const RIGHTS_STEPS = [
  "Identification",
  "Contributeurs",
  "Droits et licences",
  "Commercialisation",
  "Vérification",
] as const;

export function validateRightsStep(
  draft: RightsDraft,
  step: number
): string[] {
  const errors: string[] = [];

  if (step === 0) {
    if (!draft.title.trim()) {
      errors.push("Le titre est obligatoire.");
    }

    if (!draft.genre.trim()) {
      errors.push("Le genre est obligatoire.");
    }

    if (!draft.language.trim()) {
      errors.push("La langue est obligatoire.");
    }
  }

  if (step === 1) {
    const fields = [
      ["Auteur", draft.author],
      ["Compositeur", draft.composer],
      ["Interprète", draft.performer],
      ["Producteur", draft.producer],
      ["Titulaire du master", draft.masterOwner],
    ];

    for (const [label, value] of fields) {
      if (!value?.trim()) {
        errors.push(`${label} : information obligatoire.`);
      }
    }

    if (
      draft.isrc &&
      !/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(
        draft.isrc.replace(/-/g, "").toUpperCase()
      )
    ) {
      errors.push("Le format du code ISRC est invalide.");
    }
  }

  if (step === 2) {
    if (!draft.rightsBasis) {
      errors.push("Précisez la base des autorisations.");
    }

    if (!draft.territories.trim()) {
      errors.push("Précisez les territoires autorisés.");
    }

    if (!draft.licenceStart) {
      errors.push("Indiquez la date de début.");
    }

    if (
      draft.licenceEnd &&
      draft.licenceEnd < draft.licenceStart
    ) {
      errors.push("La période de licence est invalide.");
    }
  }

  if (step === 3) {
    if (
      !draft.streaming &&
      !draft.sale &&
      !draft.download
    ) {
      errors.push("Sélectionnez un mode d'exploitation.");
    }

    if (
      draft.sale &&
      (
        !Number.isSafeInteger(draft.price) ||
        draft.price <= 0
      )
    ) {
      errors.push("Indiquez un prix entier positif.");
    }
  }

  if (step === 4 && !draft.declaration) {
    errors.push("La déclaration doit être confirmée.");
  }

  return errors;
}

export function validateRightsDraft(
  draft: RightsDraft
): string[] {
  return RIGHTS_STEPS.flatMap(
    (_, step) => validateRightsStep(draft, step)
  );
}
