/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PhoneRegistrationForm from "../PhoneRegistrationForm";
import type { LocalPhoneRegistrationConfig } from "../../data/local-phone-registration";
import { PhoneRegistrationApiError, requestPhoneOtp, verifyPhoneOtp, registerPhoneListener } from "../../services/phone-registration-api";

jest.mock("../../services/phone-registration-api", () => ({
  ...jest.requireActual("../../services/phone-registration-api"),
  requestPhoneOtp: jest.fn(),
  verifyPhoneOtp: jest.fn(),
  registerPhoneListener: jest.fn()
}));

const request = jest.mocked(requestPhoneOtp);
const verify = jest.mocked(verifyPhoneOtp);
const register = jest.mocked(registerPhoneListener);

const config: LocalPhoneRegistrationConfig = {
  apiBaseUrl: "http://127.0.0.1:4000/api/v1",
  testPhone: "+99900000000001",
  terms: { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeee0101", title: "Conditions de test", content: "QA conditions" },
  privacy: { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeee0102", title: "Confidentialité de test", content: "QA confidentialité" }
};

const challengeId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const grant = "a".repeat(43);

beforeEach(() => {
  jest.resetAllMocks();
  request.mockResolvedValue({ challengeId, expiresInSeconds: 299, resendAfterSeconds: 59 });
  verify.mockResolvedValue({ registrationGrant: grant, expiresInSeconds: 599 });
  register.mockResolvedValue({ userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" });
});

async function requestOtp() {
  fireEvent.click(screen.getByRole("button", { name: "Recevoir mon code" }));
  await screen.findByRole("heading", { name: "Vérifier le code" });
}

async function verifyOtp() {
  fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Vérifier le code" }));
  await screen.findByRole("heading", { name: "Vos informations" });
}

test("completes phone registration while keeping OTP and grant out of persistent storage", async () => {
  const storedBefore = [window.localStorage.length, window.sessionStorage.length];
  render(<PhoneRegistrationForm config={config} />);
  await requestOtp();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0]?.slice(0, 2)).toEqual([config.apiBaseUrl, config.testPhone]);
  await verifyOtp();
  expect(verify).toHaveBeenCalledWith(config.apiBaseUrl, challengeId, "123456");

  fireEvent.change(screen.getByLabelText("Nom complet"), { target: { value: "QA Listener" } });
  fireEvent.change(screen.getByLabelText("Nom d’utilisateur"), { target: { value: "qa_phone" } });
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
  expect(screen.getByRole("heading", { name: "Protéger votre compte" })).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "QA-password-123456" } });
  fireEvent.change(screen.getByLabelText("Confirmer le mot de passe"), { target: { value: "QA-password-123456" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "J’accepte les conditions de test." }));
  fireEvent.click(screen.getByRole("checkbox", { name: "J’accepte le document de confidentialité de test." }));
  fireEvent.click(screen.getByRole("button", { name: "Créer mon compte de test" }));

  await screen.findByRole("heading", { name: "Compte de test créé" });
  expect(register).toHaveBeenCalledWith(config.apiBaseUrl, {
    accountType: "FAN", registrationGrant: grant, username: "qa_phone",
    displayName: "QA Listener", countryCode: "CF", password: "QA-password-123456",
    termsDocumentId: config.terms.id, privacyDocumentId: config.privacy.id,
    acceptedTerms: true, acceptedPrivacy: true
  });
  expect([window.localStorage.length, window.sessionStorage.length]).toEqual(storedBefore);
});

test("refuses a phone outside the local simulator allowlist", async () => {
  render(<PhoneRegistrationForm config={config} />);
  fireEvent.change(screen.getByLabelText("Numéro de téléphone"), { target: { value: "+2250101010101" } });
  fireEvent.click(screen.getByRole("button", { name: "Recevoir mon code" }));
  await screen.findByRole("alert");
  expect(request).not.toHaveBeenCalled();
});

test("shows a failed code message and allows correction", async () => {
  verify.mockRejectedValueOnce(new PhoneRegistrationApiError(400));
  render(<PhoneRegistrationForm config={config} />);
  await requestOtp();
  fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"), { target: { value: "000000" } });
  fireEvent.click(screen.getByRole("button", { name: "Vérifier le code" }));
  await screen.findByText("Ce code est incorrect ou expiré.");
  fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Vérifier le code" }));
  await screen.findByRole("heading", { name: "Vos informations" });
  expect(verify).toHaveBeenCalledTimes(2);
});

test("prevents immediate resend and displays a throttled issuance", async () => {
  request.mockRejectedValueOnce(new PhoneRegistrationApiError(429));
  render(<PhoneRegistrationForm config={config} />);
  fireEvent.click(screen.getByRole("button", { name: "Recevoir mon code" }));
  await screen.findByText("Trop de demandes. Patientez avant de réessayer.");
  await requestOtp();
  const button = screen.getByRole("button", { name: /Renvoyer dans/ }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
});
