import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
  ConflictException
} from "@nestjs/common";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import {
  DatabaseService
} from "../../../database/database.service";

import {
  RegisterListenerDto
} from "../dto/register-listener.dto";

import { PasswordService } from "./password.service";
import { TokenService } from "./token.service";

@Injectable()
export class RegistrationService {
  private activeRegistrations = 0;

  constructor(
    private readonly database: DatabaseService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService
  ) {}

  async registerListener(input: unknown): Promise<{
    userId: string;
    verificationToken: string;
  }> {
    if (
      typeof input !== "object" ||
      input === null ||
      Array.isArray(input)
    ) {
      throw new BadRequestException(
        "Invalid registration data"
      );
    }

    const dto = plainToInstance(
      RegisterListenerDto,
      input
    );

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      validationError: {
        target: false,
        value: false
      }
    });

    if (errors.length > 0) {
      throw new BadRequestException(
        "Invalid registration data"
      );
    }

    const countries = new Set([
      "CF", "CM", "TD", "CG", "CD",
      "GA", "GQ", "AO", "ST", "BI",
      "RW", "CI", "SN", "BJ", "TG", "FR"
    ]);

    if (!countries.has(dto.countryCode)) {
      throw new BadRequestException(
        "Unsupported country"
      );
    }

    this.passwords.validatePassword(dto.password);

    if (this.activeRegistrations >= 2) {
      throw new HttpException(
        "Registration temporarily busy",
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    this.activeRegistrations++;

    try {
      const passwordHash = await this.passwords.hash(
        dto.password
      );

      const verification = this.tokens.generate();

      // Local QA only. Not an official legal document.
      const termsVersion = "QA-TERMS-V1";

      const db = this.database.getClient();

      const result = await db.$queryRaw<
        Array<{ user_id: string }>
      >`
        SELECT kodoro_auth.register_listener(
          ${dto.email}::text,
          ${dto.username}::text,
          ${dto.displayName}::text,
          ${dto.countryCode}::text,
          ${passwordHash}::text,
          ${verification.hash}::text,
          ${termsVersion}::text
        ) AS user_id
      `;

      if (
        result.length !== 1 ||
        typeof result[0].user_id !== "string"
      ) {
        throw new ServiceUnavailableException(
          "Registration unavailable"
        );
      }

      return {
        userId: result[0].user_id,
        verificationToken: verification.token
      };

    } catch (error: unknown) {
      const failure = error as {
        code?: string;
        meta?: { code?: string };
      } | null;

      if (
        failure?.code === "P2002" ||
        (
          failure?.code === "P2010" &&
          failure?.meta?.code === "23505"
        )
      ) {
        throw new ConflictException(
          "Registration could not be completed"
        );
      }

      throw new ServiceUnavailableException(
        "Registration unavailable"
      );

    } finally {
      this.activeRegistrations--;
    }
  }
}
