import { requestPhoneOtp, verifyPhoneOtp, PhoneRegistrationApiError } from "../phone-registration-api";

const originalFetch = globalThis.fetch;
const base = "http://127.0.0.1:4000/api/v1";
const challengeId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const mockFetch = jest.fn();

beforeEach(() => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function response(status: number, payload: object) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

test("local request uses correct API route and no persisted credentials", async () => {
  mockFetch.mockResolvedValue(response(202,{challengeId,expiresInSeconds:299,resendAfterSeconds:59}));
  await expect(requestPhoneOtp(base,"+99900000000001","qa-device-01")).resolves.toEqual({
    challengeId,expiresInSeconds:299,resendAfterSeconds:59
  });
  const [url,options] = mockFetch.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(base + "/auth/registration/otp/request");
  expect(options.credentials).toBe("omit");
  expect(options.cache).toBe("no-store");
  expect(options.redirect).toBe("error");
  expect(JSON.parse(String(options.body))).toEqual({phoneE164:"+99900000000001",deviceId:"qa-device-01"});
});

test("non-loopback and wrong base path are refused before sending secrets", async () => {
  await expect(requestPhoneOtp("https://example.test/api/v1","+99900000000001")).rejects.toMatchObject({status:0});
  await expect(requestPhoneOtp("http://127.0.0.1:4000/other","+99900000000001")).rejects.toMatchObject({status:0});
  expect(mockFetch).not.toHaveBeenCalled();
});

test("HTTP throttle is represented by a safe error status", async () => {
  mockFetch.mockResolvedValue(response(429,{message:"internal detail"}));
  await expect(requestPhoneOtp(base,"+99900000000001")).rejects.toMatchObject({status:429});
});

test("verification rejects malformed success payloads", async () => {
  mockFetch.mockResolvedValue(response(200,{registrationGrant:"bad",expiresInSeconds:600}));
  await expect(verifyPhoneOtp(base,challengeId,"123456")).rejects.toBeInstanceOf(PhoneRegistrationApiError);
});
