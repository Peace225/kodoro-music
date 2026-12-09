export const PRIVACY_VERSION = 1;

export interface PrivacyPreferences {
  version: number;
  essential: true;
  history: boolean;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

export function createPreferences(
  history = false
): PrivacyPreferences {
  return {
    version: PRIVACY_VERSION,
    essential: true,
    history,
    analytics: false,
    marketing: false,
    updatedAt: new Date().toISOString(),
  };
}

export function parsePreferences(
  raw: string | null
): PrivacyPreferences | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw);

    if (
      !data ||
      data.version !== PRIVACY_VERSION ||
      data.essential !== true ||
      typeof data.history !== "boolean" ||
      data.analytics !== false ||
      data.marketing !== false ||
      typeof data.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(data.updatedAt))
    ) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}
