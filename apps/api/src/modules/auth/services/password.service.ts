import {
  Injectable,
  BadRequestException
} from "@nestjs/common";

import * as argon2 from "argon2";

@Injectable()
export class PasswordService {
  private readonly options = {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
    hashLength: 32
  } as const;

  validatePassword(password: unknown): asserts password is string {
    if (typeof password !== "string") {
      throw new BadRequestException(
        "Invalid password"
      );
    }

    const length = Array.from(password).length;

    if (
      length < 12 ||
      length > 256 ||
      Buffer.byteLength(password, "utf8") > 1024 ||
      password.includes("\0")
    ) {
      throw new BadRequestException(
        "Password does not meet security requirements"
      );
    }
  }

  async hash(password: string): Promise<string> {
    this.validatePassword(password);

    return argon2.hash(password, this.options);
  }

  async verify(
    password: string,
    passwordHash: string
  ): Promise<boolean> {
    try {
      this.validatePassword(password);

      if (
        typeof passwordHash !== "string" ||
        passwordHash.length > 512 ||
        !passwordHash.startsWith("$argon2id$")
      ) {
        return false;
      }

      return await argon2.verify(
        passwordHash,
        password
      );

    } catch {
      return false;
    }
  }

  needsRehash(passwordHash: string): boolean {
    return argon2.needsRehash(
      passwordHash,
      this.options
    );
  }
}
