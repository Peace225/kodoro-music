export interface ExpressListenerSession {
  userId: string;
  username: string;
  accountType: "FAN";
  expiresAt: string;
}
export interface ExpressOtpChallenge {
  challengeId: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}
export interface ExpressConsent {
  termsDocumentId: string;
  privacyDocumentId: string;
  acceptedTerms: true;
  acceptedPrivacy: true;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
function duration(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
}
export function parseChallenge(value: unknown): ExpressOtpChallenge | null {
  if (!isRecord(value) || !isUuid(value.challengeId) ||
    !duration(value.expiresInSeconds,300) || !duration(value.resendAfterSeconds,60)) return null;
  return { challengeId:value.challengeId,expiresInSeconds:value.expiresInSeconds,resendAfterSeconds:value.resendAfterSeconds };
}
export function parseSession(value: unknown): ExpressListenerSession | null {
  if (!isRecord(value) || !isUuid(value.userId) || value.accountType !== "FAN" ||
    typeof value.username !== "string" || !/^[a-z0-9_.-]{3,50}$/.test(value.username) ||
    typeof value.expiresAt !== "string" || !Number.isFinite(Date.parse(value.expiresAt)) ||
    Date.parse(value.expiresAt) <= Date.now()) return null;
  return {userId:value.userId,username:value.username,accountType:"FAN",expiresAt:value.expiresAt};
}
