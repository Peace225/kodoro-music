// This configuration is evaluated only by server pages.
// It deliberately cannot activate the local simulator in a production build.
export interface LocalPhoneRegistrationConfig {
  apiBaseUrl: string;
  testPhone: string;
  terms: { id: string; title: string; content: string };
  privacy: { id: string; title: string; content: string };
}

export function getLocalPhoneRegistrationConfig(): LocalPhoneRegistrationConfig | null {
  if (process.env.NODE_ENV !== "development" || process.env.KODORO_LOCAL_PHONE_REGISTRATION !== "1") {
    return null;
  }

  const port = Number(process.env.KODORO_LOCAL_SMS_PORT ?? "4000");
  const testPhone = process.env.KODORO_LOCAL_SMS_PHONE ?? "+99900000000001";

  if (!Number.isInteger(port) || port < 1024 || port > 65535
    || !/^\+[1-9][0-9]{1,14}$/.test(testPhone)) {
    throw new Error("Configuration du simulateur OTP local invalide");
  }

  // IDs and exact content of the test-only documents seeded by the local runner.
  return {
    apiBaseUrl: `http://127.0.0.1:${port}/api/v1`,
    testPhone,
    terms: {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeee0101",
      title: "Conditions de test (non officielles)",
      content: "Document fictif pour tester le consentement en environnement local KODORO MUSIC."
    },
    privacy: {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeee0102",
      title: "Confidentialité de test (non officielle)",
      content: "Document fictif de simulation locale. Aucune politique de confidentialite officielle."
    }
  };
}
