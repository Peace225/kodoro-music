import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException
} from "@nestjs/common";
import { createHash, createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { isIP } from "node:net";

@Injectable()
export class OtpCryptoService {
  private readSecret(name: string): Buffer {
    const value = process.env[name];
    if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }
    return Buffer.from(value, "hex");
  }

  private readVersion(): number {
    const raw = process.env.KODORO_OTP_HMAC_KEY_VERSION ?? "1";
    if (!/^[1-9][0-9]{0,9}$/.test(raw)) {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }
    const version = Number(raw);
    if (!Number.isSafeInteger(version) || version > 2147483647) {
      throw new ServiceUnavailableException("Phone verification unavailable");
    }
    return version;
  }

  hashCode(challengeId: string, code: string): { codeHash: string; keyVersion: number } {
    const keyVersion = this.readVersion();
    const key = this.readSecret("KODORO_OTP_HMAC_KEY");
    const codeHash = createHmac("sha256", key)
      .update(`kodoro:registration:otp:${keyVersion}:${challengeId.toLowerCase()}:${code}`, "utf8")
      .digest("hex");
    return { codeHash, keyVersion };
  }

  hashDeletionCode(challengeId:string,code:string):{codeHash:string;keyVersion:number}{
    const keyVersion=this.readVersion();
    const key=this.readSecret("KODORO_OTP_HMAC_KEY");
    const codeHash=createHmac("sha256",key)
      .update(`kodoro:account-deletion:otp:${keyVersion}:${challengeId.toLowerCase()}:${code}`,"utf8").digest("hex");
    return {codeHash,keyVersion};
  }

  createDeletionChallenge():{challengeId:string;code:string;codeHash:string;keyVersion:number}{
    const challengeId=randomUUID(),code=randomInt(0,1_000_000).toString().padStart(6,"0");
    return {challengeId,code,...this.hashDeletionCode(challengeId,code)};
  }

  createChallenge(): { challengeId: string; code: string; codeHash: string; keyVersion: number } {
    const challengeId = randomUUID();
    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    return { challengeId, code, ...this.hashCode(challengeId, code) };
  }

  private hashRateSubject(kind: "ip" | "device", value: string): string {
    const key = this.readSecret("KODORO_OTP_RATE_HMAC_KEY");
    return createHmac("sha256", key)
      .update(`kodoro:registration:rate:${kind}:${value}`, "utf8")
      .digest("hex");
  }

  hashIp(ip: string): string {
    const normalized = typeof ip === "string" ? ip.trim().toLowerCase() : "";
    if (isIP(normalized) === 0) {
      throw new BadRequestException("Invalid request context");
    }
    const mapped = normalized.startsWith("::ffff:") ? normalized.slice(7) : "";
    return this.hashRateSubject("ip", isIP(mapped) === 4 ? mapped : normalized);
  }

  hashDevice(deviceId: string): string {
    return this.hashRateSubject("device", deviceId);
  }

  generateGrant(): { token: string; hash: string } {
    const token = randomBytes(32).toString("base64url");
    return { token, hash: this.hashGrant(token) };
  }

  hashGrant(token: string): string {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)
      || Buffer.from(token, "base64url").toString("base64url") !== token) {
      throw new BadRequestException("Invalid registration authorization");
    }
    return createHash("sha256").update(token, "utf8").digest("hex");
  }
}
