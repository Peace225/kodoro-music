# Listener express / local only

The local OTP simulator enables the express routes. The default API provider
and production mode keep them disabled. Existing registration paths are unchanged.

- POST /api/v1/auth/registration/otp/request — unchanged.
- POST /api/v1/auth/registration/express — challengeId, code, termsDocumentId,
  privacyDocumentId, acceptedTerms: true, acceptedPrivacy: true. Returns the
  opaque sessionToken, created, userId, username, accountType and expiresAt.
  The earlier verification grant is internal to the service.
- GET /api/v1/auth/session — Authorization: Bearer <sessionToken>.
- POST /api/v1/auth/session/logout — same bearer; returns 204.

The session token is intentionally an API bearer for a future server-side
Next.js adapter; do not call the express endpoint directly from browser
JavaScript or persist its bearer in client storage. The web adapter will
set an HttpOnly cookie and forward bearer requests from the server.

No production SMS delivery, public passwordless login, refresh rotation,
or web session integration is enabled yet. Local sessions expire in 24 hours.
