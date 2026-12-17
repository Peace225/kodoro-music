import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException
} from "@nestjs/common";
import { DatabaseService } from "../../../database/database.service";
import { isUniqueViolation } from "../../../database/utils/postgres-error";
import { RegisterPhoneListenerDto } from "../dto/phone-registration.dto";
import { parseAuthDto } from "../dto/parse-auth-dto";
import { OtpCryptoService } from "./otp-crypto.service";
import { PasswordService } from "./password.service";
import { SmsDeliveryService } from "./sms-delivery.service";

const supportedCountries = new Set([
  "CF","CM","TD","CG","CD","GA","GQ","AO","ST","BI","RW","CI","SN","BJ","TG","FR"
]);

// Detect only a consistent SQLSTATE 22023 from known Prisma/driver wrappers.
// An unknown or conflicting error remains an infrastructure error.
function isInvalidRegistrationParameter(error: unknown): boolean {
  const seen = new Set<object>();
  const pending: unknown[] = [error];
  const states = new Set<string>();
  let inspected = 0;
  while (pending.length > 0 && inspected++ < 24) {
    const value = pending.pop();
    if (typeof value !== "object" || value === null || seen.has(value)) continue;
    seen.add(value);
    const object = value as Record<string, unknown>;
    for (const key of ["code", "originalCode", "sqlState", "sqlstate"]) {
      const field = object[key];
      if (typeof field === "string" && /^[A-Z0-9]{5}$/.test(field)
          && field !== "P2010" && field !== "P2002") {
        states.add(field);
      }
    }
    for (const key of ["meta", "cause", "driverAdapterError", "originalError", "error"]) {
      pending.push(object[key]);
    }
  }
  return states.size === 1 && states.has("22023");
}

@Injectable()
export class PhoneRegistrationService {
  private activeRegistrations = 0;

  constructor(
    private readonly database: DatabaseService,
    private readonly passwords: PasswordService,
    private readonly crypto: OtpCryptoService,
    private readonly sms: SmsDeliveryService
  ) {}

  async registerListener(input: unknown): Promise<{ userId: string }> {
    if (!this.sms.isConfigured()) {
      throw new ServiceUnavailableException("Phone registration unavailable");
    }
    const dto = await parseAuthDto(RegisterPhoneListenerDto, input, [
      "accountType", "registrationGrant", "username", "displayName", "countryCode", "password",
      "termsDocumentId", "privacyDocumentId", "acceptedTerms", "acceptedPrivacy"
    ]);
    if (!supportedCountries.has(dto.countryCode) || dto.termsDocumentId === dto.privacyDocumentId) {
      throw new BadRequestException("Invalid registration data");
    }

    const grantHash = this.crypto.hashGrant(dto.registrationGrant);
    this.passwords.validatePassword(dto.password);

    if (this.activeRegistrations >= 2) {
      throw new HttpException("Registration temporarily busy", HttpStatus.TOO_MANY_REQUESTS);
    }
    this.activeRegistrations++;
    try {
      const passwordHash = await this.passwords.hash(dto.password);
      const result = await this.database.getClient().$queryRaw<Array<{ user_id: string }>>`
        SELECT kodoro_auth.register_listener_by_phone(
          ${grantHash}::text,
          ${dto.username}::text,
          ${dto.displayName}::text,
          ${dto.countryCode}::text,
          ${passwordHash}::text,
          ${dto.termsDocumentId}::uuid,
          ${dto.privacyDocumentId}::uuid
        ) AS user_id
      `;

      const row = result[0];
      if (result.length !== 1 || !row || typeof row.user_id !== "string") {
        throw new ServiceUnavailableException("Registration unavailable");
      }
      return { userId: row.user_id };
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException("Registration could not be completed");
      }
      if (isInvalidRegistrationParameter(error)) {
        throw new BadRequestException("Invalid registration authorization or consent");
      }
      throw new ServiceUnavailableException("Registration unavailable");
    } finally {
      this.activeRegistrations--;
    }
  }
}
