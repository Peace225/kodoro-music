export const ACCOUNT_TYPES = [
  {
    id: "FAN",
    title: "Auditeur",
    description: "Écoutez, découvrez et soutenez vos artistes."
  },
  {
    id: "ARTIST",
    title: "Artiste",
    description: "Développez votre carrière musicale."
  },
  {
    id: "PROFESSIONAL",
    title: "Professionnel",
    description: "Développez votre réseau Music Business."
  },
  {
    id: "ORGANIZATION",
    title: "Organisation",
    description: "Labels, studios, agences et institutions."
  }
] as const;

export type AccountType =
  (typeof ACCOUNT_TYPES)[number]["id"];

export const PROFESSIONS = [
  ["PRODUCER", "Producteur"],
  ["MANAGER", "Manager"],
  ["SONGWRITER", "Auteur-compositeur"],
  ["SOUND_ENGINEER", "Ingénieur du son"],
  ["DJ", "Disc-jockey"],
  ["LABEL_MANAGER", "Responsable de label"],
  ["DISTRIBUTOR", "Distributeur"],
  ["PUBLISHER", "Éditeur musical"],
  ["PROMOTER", "Promoteur musical"],
  ["EVENT_ORGANIZER", "Organisateur"],
  ["BOOKING_AGENT", "Agent artistique"],
  ["MUSIC_JOURNALIST", "Journaliste musical"],
  ["TRAINER", "Formateur"]
] as const;

export const ORGANIZATION_TYPES = [
  ["RECORD_LABEL", "Maison de disques"],
  ["RECORDING_STUDIO", "Studio d'enregistrement"],
  ["MUSIC_PUBLISHER", "Éditeur musical"],
  ["DISTRIBUTION_COMPANY", "Distributeur musical"],
  ["ARTIST_AGENCY", "Agence artistique"],
  ["EVENT_COMPANY", "Entreprise événementielle"],
  ["MEDIA_COMPANY", "Entreprise médiatique"],
  ["TRAINING_INSTITUTION", "Établissement de formation"],
  ["CULTURAL_INSTITUTION", "Institution culturelle"],
  ["RIGHTS_ORGANIZATION", "Organisme de gestion des droits"],
  ["ASSOCIATION", "Association"],
  ["OTHER", "Autre organisation"]
] as const;

export const COUNTRIES = [
  ["CF", "République centrafricaine"],
  ["CM", "Cameroun"],
  ["TD", "Tchad"],
  ["CG", "République du Congo"],
  ["CD", "RD Congo"],
  ["GA", "Gabon"],
  ["GQ", "Guinée équatoriale"],
  ["AO", "Angola"],
  ["ST", "Sao Tomé-et-Principe"],
  ["BI", "Burundi"],
  ["RW", "Rwanda"],
  ["CI", "Côte d'Ivoire"],
  ["SN", "Sénégal"],
  ["BJ", "Bénin"],
  ["TG", "Togo"],
  ["FR", "France"]
] as const;
