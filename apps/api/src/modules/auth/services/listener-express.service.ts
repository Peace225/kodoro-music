import {
  BadRequestException, Injectable, ServiceUnavailableException, UnauthorizedException,
  ConflictException
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { isUniqueViolation } from "../../../database/utils/postgres-error";
import { ListenerExpressDto } from "../dto/listener-express.dto";
import { parseAuthDto } from "../dto/parse-auth-dto";
import { OtpCryptoService } from "./otp-crypto.service";
import { RegistrationOtpService } from "./registration-otp.service";
import { SmsDeliveryService } from "./sms-delivery.service";

type SessionRow = { user_id: string; username: string; expires_at: Date };
type CompleteRow = SessionRow & { created: boolean };
type ListenerSession = {
  userId: string; username: string; accountType: "FAN"; expiresAt: string;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function bearerHash(authorization: string | undefined): string {
  const token = typeof authorization === "string"
    ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1] : undefined;
  if (!token || Buffer.from(token, "base64url").toString("base64url") !== token) {
    throw new UnauthorizedException("Invalid session");
  }
  return hashToken(token);
}

function sessionData(row: SessionRow | undefined): ListenerSession {
  if (!row || typeof row.user_id !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.user_id)
    || typeof row.username !== "string"
    || !/^[a-z0-9_.-]{3,50}$/.test(row.username)
    || !(row.expires_at instanceof Date) || !Number.isFinite(row.expires_at.getTime())) {
    throw new ServiceUnavailableException("Session unavailable");
  }
  return { userId: row.user_id, username: row.username, accountType: "FAN", expiresAt: row.expires_at.toISOString() };
}

// Recognize only a consistent known database SQLSTATE. A conflicting or
// unknown adapter error is treated as an infrastructure failure.
function invalidAuthorization(error: unknown): boolean {
  const pending: unknown[] = [error];
  const seen = new Set<object>();
  const states = new Set<string>();
  let inspected = 0;
  while (pending.length > 0 && inspected++ < 24) {
    const value = pending.pop();
    if (typeof value !== "object" || value === null || seen.has(value)) continue;
    seen.add(value);
    const object = value as Record<string, unknown>;
    for (const key of ["code","originalCode","sqlState","sqlstate"]) {
      const field = object[key];
      if (typeof field === "string" && /^[A-Z0-9]{5}$/.test(field)
        && field !== "P2010" && field !== "P2002") states.add(field);
    }
    for (const key of ["meta","cause","driverAdapterError","originalError","error"]) pending.push(object[key]);
  }
  return states.size === 1 && states.has("22023");
}

@Injectable()
export class ListenerExpressService {
  constructor(
    private readonly database: DatabaseService,
    private readonly otp: RegistrationOtpService,
    private readonly crypto: OtpCryptoService,
    private readonly sms: SmsDeliveryService
  ) {}

  private assertLocal(): void {
    // This feature is for a locally injected SMS simulator only. A separate
    // production review is required before enabling real passwordless login.
    if (process.env.NODE_ENV !== "development" ||
      process.env.KODORO_LOCAL_EXPRESS_AUTH !== "1" || !this.sms.isConfigured()) {
      throw new ServiceUnavailableException("Express phone authentication unavailable");
    }
  }

  async complete(input: unknown): Promise<ListenerSession & { sessionToken: string; created: boolean }> {
    this.assertLocal();
    const dto = await parseAuthDto(ListenerExpressDto,input,[
      "challengeId","code","termsDocumentId","privacyDocumentId","acceptedTerms","acceptedPrivacy"
    ]);
    if (dto.termsDocumentId === dto.privacyDocumentId) {
      throw new BadRequestException("Invalid consent documents");
    }

    // Reuse the existing OTP verifier. The registration grant never reaches
    // the browser. The SQL completion function consumes it atomically.
    const verified = await this.otp.verify({ challengeId: dto.challengeId, code: dto.code });
    const grantHash = this.crypto.hashGrant(verified.registrationGrant);
    const sessionToken = randomBytes(32).toString("base64url");
    const sessionHash = hashToken(sessionToken);

    let rows: CompleteRow[];
    try {
      rows = await this.database.getClient().$queryRaw<CompleteRow[]>`
        SELECT user_id, username, expires_at, created
        FROM kodoro_auth.complete_listener_express(
          ${grantHash}::text,${sessionHash}::text,
          ${dto.termsDocumentId}::uuid,${dto.privacyDocumentId}::uuid
        )
      `;
    } catch (error: unknown) {
      if (invalidAuthorization(error)) throw new BadRequestException("Express authentication could not be completed");
      if (isUniqueViolation(error)) throw new ConflictException("Express authentication could not be completed");
      throw new ServiceUnavailableException("Express authentication unavailable");
    }
    if (rows.length !== 1 || typeof rows[0]?.created !== "boolean") {
      throw new ServiceUnavailableException("Express authentication unavailable");
    }
    // The private local API returns a bearer only to the server-side web
    // adapter. Next.js will place it in an HttpOnly cookie, never client storage.
    return { ...sessionData(rows[0]), sessionToken, created: rows[0].created };
  }

  async read(authorization: string | undefined): Promise<ListenerSession> {
    this.assertLocal();
    const hash = bearerHash(authorization);
    let rows: SessionRow[];
    try {
      rows = await this.database.getClient().$queryRaw<SessionRow[]>`
        SELECT user_id, username, expires_at
        FROM kodoro_auth.read_listener_express_session(${hash}::text)
      `;
    } catch {
      throw new ServiceUnavailableException("Session unavailable");
    }
    if (rows.length === 0) throw new UnauthorizedException("Invalid session");
    if (rows.length !== 1) throw new ServiceUnavailableException("Session unavailable");
    return sessionData(rows[0]);
  }

  async revoke(authorization: string | undefined): Promise<void> {
    this.assertLocal();
    const hash = bearerHash(authorization);
    try {
      const rows = await this.database.getClient().$queryRaw<Array<{ revoked: boolean }>>`
        SELECT kodoro_auth.revoke_listener_express_session(${hash}::text) AS revoked
      `;
      if (rows.length !== 1 || typeof rows[0]?.revoked !== "boolean") throw new Error("Unexpected result");
    } catch {
      throw new ServiceUnavailableException("Session unavailable");
    }
  }
}
