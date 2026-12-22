import { BadRequestException, ConflictException, Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { SmsDeliveryService } from "./sms-delivery.service";
import { parseArtistAccessRequest, parseArtistAccessResponse } from "./artist-access-contract";

const unavailable = () => new ServiceUnavailableException("Artist application unavailable");

@Injectable()
export class ArtistAccessService {
  constructor(private readonly database: DatabaseService, private readonly sms: SmsDeliveryService) {}

  async execute(authorization: string | undefined, input: unknown) {
    if (process.env.NODE_ENV !== "development" || process.env.KODORO_LOCAL_EXPRESS_AUTH !== "1" || !this.sms.isConfigured()) {
      throw unavailable();
    }

    const token = typeof authorization === "string" ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1] : undefined;
    if (!token || Buffer.from(token, "base64url").toString("base64url") !== token) {
      throw new UnauthorizedException("Invalid session");
    }
    const request = parseArtistAccessRequest(input);
    if (!request) throw new BadRequestException("Invalid artist application request");

    const hash = createHash("sha256").update(token, "utf8").digest("hex");
    const stageName = "stageName" in request ? request.stageName : null;
    const countryCode = "countryCode" in request ? request.countryCode : null;
    let rows: Array<{ state: string; payload: unknown }>;
    try {
      rows = await this.database.getClient().$queryRaw<Array<{ state: string; payload: unknown }>>`
        SELECT * FROM kodoro_auth.artist_access_application(
          ${hash}::text, ${request.action}::text, ${stageName}::text, ${countryCode}::text
        )
      `;
    } catch {
      throw unavailable();
    }
    if (!Array.isArray(rows) || rows.length !== 1 || !rows[0]) throw unavailable();
    const [row] = rows;
    switch (row.state) {
      case "UNAUTHORIZED": throw new UnauthorizedException("Invalid session");
      case "INVALID": throw new BadRequestException("Invalid artist application request");
      case "CONFLICT": throw new ConflictException("Application status changed");
      case "OK": {
        const result = parseArtistAccessResponse(request, row.payload);
        if (result) return result;
        throw unavailable();
      }
      default: throw unavailable();
    }
  }
}
