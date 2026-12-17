import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException
} from "@nestjs/common";

import { DatabaseService } from "../../../database/database.service";
import { RequestRegistrationOtpDto, VerifyRegistrationOtpDto } from "../dto/phone-registration.dto";
import { parseAuthDto } from "../dto/parse-auth-dto";
import { OtpCryptoService } from "./otp-crypto.service";
import { SmsDeliveryService } from "./sms-delivery.service";

@Injectable()
export class RegistrationOtpService {
  constructor(
    private readonly database: DatabaseService,
    private readonly crypto: OtpCryptoService,
    private readonly sms: SmsDeliveryService
  ) {}

  private assertConfigured(): void {
    if (!this.sms.isConfigured()) {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }
  }

  private async readState(
    operation: () => Promise<Array<{ state: string }>>
  ): Promise<string> {
    try {
      const result = await operation();
      const row = result[0];
      if (result.length !== 1 || !row || typeof row.state !== "string") {
        throw new Error("Unexpected database result");
      }
      return row.state;
    } catch {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }
  }

  private async markDelivery(challengeId: string, delivered: boolean, reference: string | null): Promise<string> {
    return this.readState(() => this.database.getClient().$queryRaw<Array<{ state: string }>>`
      SELECT kodoro_auth.mark_registration_otp_delivery(
        ${challengeId}::uuid, ${delivered}::boolean, ${reference}::text
      ) AS state
    `);
  }

  async request(input: unknown, ip: string): Promise<{
    challengeId: string;
    expiresInSeconds: number;
    resendAfterSeconds: number;
  }> {
    this.assertConfigured();
    const dto = await parseAuthDto(RequestRegistrationOtpDto, input, ["phoneE164", "deviceId"]);
    const challenge = this.crypto.createChallenge();
    const ipHash = this.crypto.hashIp(ip);
    const deviceHash = dto.deviceId === undefined ? null : this.crypto.hashDevice(dto.deviceId);
    const startedAt = Date.now();

    const state = await this.readState(() => this.database.getClient().$queryRaw<Array<{ state: string }>>`
      SELECT kodoro_auth.request_registration_otp(
        ${challenge.challengeId}::uuid,
        ${dto.phoneE164}::text,
        ${challenge.codeHash}::text,
        ${challenge.keyVersion}::integer,
        ${ipHash}::text,
        ${deviceHash}::text
      ) AS state
    `);

    if (state === "THROTTLED") {
      throw new HttpException("Too many verification requests", HttpStatus.TOO_MANY_REQUESTS);
    }
    if (state !== "PENDING") {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }

    let reference: string | null = null;
    try {
      const remaining = Math.max(0, 300 - Math.ceil(Math.max(0, Date.now() - startedAt) / 1000));
      if (remaining === 0) throw new Error("Delivery window elapsed");
      const result = await this.sms.sendRegistrationCode({
        phoneE164: dto.phoneE164,
        code: challenge.code,
        expiresInSeconds: remaining
      });
      if (typeof result?.reference === "string" && result.reference.length <= 200) {
        reference = result.reference;
      }
    } catch {
      try {
        await this.markDelivery(challenge.challengeId, false, null);
      } catch {
        // Remain fail-closed: PENDING challenges cannot be verified.
      }
      throw new ServiceUnavailableException("Phone verification unavailable");
    }

    const delivered = await this.markDelivery(challenge.challengeId, true, reference);
    if (delivered !== "SENT") {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }

    // Start the local countdown before the SQL call to avoid overstating the TTL
    // when database or delivery processing takes time.
    const elapsedSeconds = Math.ceil(Math.max(0, Date.now() - startedAt) / 1000);
    return {
      challengeId: challenge.challengeId,
      expiresInSeconds: Math.max(0, 300 - elapsedSeconds),
      resendAfterSeconds: Math.max(0, 60 - elapsedSeconds)
    };
  }

  async verify(input: unknown): Promise<{ registrationGrant: string; expiresInSeconds: number }> {
    this.assertConfigured();
    const dto = await parseAuthDto(VerifyRegistrationOtpDto, input, ["challengeId", "code"]);
    const candidate = this.crypto.hashCode(dto.challengeId, dto.code);
    const grant = this.crypto.generateGrant();
    const startedAt = Date.now();

    const state = await this.readState(() => this.database.getClient().$queryRaw<Array<{ state: string }>>`
      SELECT kodoro_auth.verify_registration_otp(
        ${dto.challengeId}::uuid,
        ${candidate.codeHash}::text,
        ${candidate.keyVersion}::integer,
        ${grant.hash}::text
      ) AS state
    `);

    if (state === "LOCKED") {
      throw new HttpException("Too many verification attempts", HttpStatus.TOO_MANY_REQUESTS);
    }
    if (state === "INVALID" || state === "EXPIRED") {
      throw new BadRequestException("Invalid or expired verification code");
    }
    if (state !== "VERIFIED") {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }

    const elapsedSeconds = Math.ceil(Math.max(0, Date.now() - startedAt) / 1000);
    return { registrationGrant: grant.token, expiresInSeconds: Math.max(0, 600 - elapsedSeconds) };
  }
}
