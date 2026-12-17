# Phone registration — local development

The database contains the phone registration and OTP SQL functions. The API
default SMS provider is disabled. No OTP is printed or returned to clients.
Services use a keyed HMAC for codes and separate keyed hashes for IP/device
rate limits. Registration grants are random 256-bit bearer tokens.

When a real provider is selected, configure these two independent secrets in
the API environment (64 hexadecimal characters from a secure random
generator, never in Git):

- `KODORO_OTP_HMAC_KEY`
- `KODORO_OTP_RATE_HMAC_KEY`
- `KODORO_OTP_HMAC_KEY_VERSION` (default 1)

Current code supports a single active OTP key version. Rotating it invalidates
outstanding OTPs. Keep the rate-limit key separate. The existing database
limits phone and global issuance independently of the API secrets.

All paths below are under `/api/v1/auth/registration`.

- POST `/otp/request` — `phoneE164` and optional opaque `deviceId`. HTTP 202,
  returns challenge ID and remaining validity/resend duration when SMS is accepted.
- POST `/otp/verify` — `challengeId` and six-digit `code`. HTTP 200, returns
  a short-lived registration grant.
- POST `/phone` — `accountType: "FAN"`, registration grant, username, display
  name, country code, password, IDs of active terms/privacy documents and
  explicit acceptance of both. HTTP 201, returns user ID.

There is no login/session creation in this phase. The verified phone is taken
from PostgreSQL, never from the final client's registration payload. Real
published legal documents and a provider adapter are needed before opening
the flow. No provider credentials or legal text are included. All three
endpoints return 503 with the disabled provider.

The HTTP guard adds process-local rate limits, in addition to the persistent
SQL limits. Before deploying multiple API instances or using a reverse proxy,
configure the shared HTTP limiting strategy and trusted proxy/IP handling.
Do not log request bodies that contain passwords, OTPs or registration grants.
