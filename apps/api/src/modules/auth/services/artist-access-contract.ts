export type ArtistAccessRequest =
  | { action: "READ" }
  | { action: "SUBMIT"; stageName: string; countryCode: string }
  | { action: "WITHDRAW" };
export type ArtistApplication = {
  stageName: string; countryCode: string;
  status: "PENDING" | "REJECTED" | "APPROVED";
  submittedAt: string;
};
const record = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

function fields(value: Record<string, unknown>) {
  if (typeof value.stageName !== "string" || value.stageName.length > 300
      || typeof value.countryCode !== "string" || value.countryCode.length !== 2
      || !/^[a-z]{2}$/i.test(value.countryCode)) return null;
  const stageName = value.stageName.trim(), letters = [...stageName];
  if (letters.length < 2 || letters.length > 120 || /[\x00-\x1f\x7f-\x9f]/.test(stageName)
      || letters.some(char => char.length === 1 && /[\ud800-\udfff]/.test(char))) return null;
  return { stageName, countryCode: value.countryCode.toUpperCase() };
}

export function parseArtistAccessRequest(input: unknown): ArtistAccessRequest | null {
  if (!record(input)) return null;
  const count = Object.keys(input).length;
  if ((input.action === "READ" || input.action === "WITHDRAW") && count === 1 && Object.hasOwn(input,"action")) return { action: input.action };
  if (input.action === "SUBMIT" && count === 3 && ["action","stageName","countryCode"].every(k=>Object.hasOwn(input,k))) {
    const result = fields(input);
    return result ? { action: "SUBMIT", ...result } : null;
  }
  return null;
}

export function parseArtistAccessResponse(input: ArtistAccessRequest, value: unknown): { application: ArtistApplication | null } | null {
  if (!record(value)) return null;
  const app = value.application;
  if (app === null) return input.action === "SUBMIT" ? null : { application: null };
  if (!record(app) || input.action === "WITHDRAW" || (app.status !== "APPROVED" && app.status !== "PENDING" && app.status !== "REJECTED")
      || (input.action === "SUBMIT" && app.status === "REJECTED")
      || typeof app.submittedAt !== "string" || app.submittedAt.length > 40 || !Number.isFinite(Date.parse(app.submittedAt))) return null;
  const normalized = fields(app);
  return normalized ? { application: { ...normalized, status: app.status, submittedAt: app.submittedAt } } : null;
}
