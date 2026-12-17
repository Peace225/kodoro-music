export class PhoneRegistrationApiError extends Error {
  constructor(public readonly status: number) {
    super("Erreur du parcours d'inscription téléphonique");
    this.name = "PhoneRegistrationApiError";
  }
}

export interface OtpRequestResult {
  challengeId: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface OtpVerifyResult {
  registrationGrant: string;
  expiresInSeconds: number;
}

export interface PhoneListenerRegistration {
  accountType: "FAN";
  registrationGrant: string;
  username: string;
  displayName: string;
  countryCode: string;
  password: string;
  termsDocumentId: string;
  privacyDocumentId: string;
  acceptedTerms: true;
  acceptedPrivacy: true;
}

function localEndpoint(base: string, route: string): string {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new PhoneRegistrationApiError(0);
  }
  const port = Number(url.port);
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1"
    || !Number.isInteger(port) || port < 1024 || port > 65535
    || url.pathname !== "/api/v1" || url.username || url.password || url.search || url.hash) {
    throw new PhoneRegistrationApiError(0);
  }
  return `${url.origin}/api/v1/auth/registration/${route}`;
}

async function post(base: string, route: string, body: object): Promise<unknown> {
  const endpoint = localEndpoint(base, route);
  let response: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: controller.signal
    });
  } catch {
    clearTimeout(timer);
    throw new PhoneRegistrationApiError(0);
  }
  try {
    if (!response.ok) throw new PhoneRegistrationApiError(response.status);
    return await response.json();
  } catch (error) {
    if (error instanceof PhoneRegistrationApiError) throw error;
    throw new PhoneRegistrationApiError(502);
  } finally {
    clearTimeout(timer);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
function isDuration(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

export async function requestPhoneOtp(
  base: string, phoneE164: string, deviceId?: string
): Promise<OtpRequestResult> {
  const value = await post(base, "otp/request", {
    phoneE164,
    ...(deviceId ? { deviceId } : {})
  });
  if (!isObject(value) || !isUuid(value.challengeId)
    || !isDuration(value.expiresInSeconds, 300)
    || !isDuration(value.resendAfterSeconds, 60)) {
    throw new PhoneRegistrationApiError(502);
  }
  return {
    challengeId: value.challengeId,
    expiresInSeconds: value.expiresInSeconds,
    resendAfterSeconds: value.resendAfterSeconds
  };
}

export async function verifyPhoneOtp(
  base: string, challengeId: string, code: string
): Promise<OtpVerifyResult> {
  const value = await post(base, "otp/verify", { challengeId, code });
  if (!isObject(value) || typeof value.registrationGrant !== "string"
    || !/^[A-Za-z0-9_-]{43}$/.test(value.registrationGrant)
    || !isDuration(value.expiresInSeconds, 600)) {
    throw new PhoneRegistrationApiError(502);
  }
  return { registrationGrant: value.registrationGrant, expiresInSeconds: value.expiresInSeconds };
}

export async function registerPhoneListener(
  base: string, input: PhoneListenerRegistration
): Promise<{ userId: string }> {
  const value = await post(base, "phone", input);
  if (!isObject(value) || !isUuid(value.userId)) {
    throw new PhoneRegistrationApiError(502);
  }
  return { userId: value.userId };
}
