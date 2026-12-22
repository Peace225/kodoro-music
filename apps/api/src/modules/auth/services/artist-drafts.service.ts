import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { SmsDeliveryService } from "./sms-delivery.service";
import { parseDraftRequest, parseDraftResponse } from "./artist-drafts-contract";

const unavailable = () => new ServiceUnavailableException("Studio drafts unavailable");

@Injectable()
export class ArtistDraftsService {
  constructor(private readonly database: DatabaseService, private readonly sms: SmsDeliveryService) {}

  async execute(authorization: string | undefined, input: unknown) {
    if (process.env.NODE_ENV !== "development" || process.env.KODORO_LOCAL_EXPRESS_AUTH !== "1" || !this.sms.isConfigured()) {
      throw unavailable();
    }

    const token = typeof authorization === "string" ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1] : undefined;
    if (!token || Buffer.from(token, "base64url").toString("base64url") !== token) {
      throw new UnauthorizedException("Invalid session");
    }
    const request = parseDraftRequest(input);
    if (!request) throw new BadRequestException("Invalid studio draft request");

    const hash = createHash("sha256").update(token, "utf8").digest("hex");
    const title = "title" in request ? request.title : null;
    const draftId = "draftId" in request ? request.draftId : null;
    let rows: Array<{ state: string; payload: unknown }>;
    try {
      rows = await this.database.getClient().$queryRaw<Array<{ state: string; payload: unknown }>>`
        SELECT * FROM kodoro_auth.artist_studio_drafts(
          ${hash}::text, ${request.action}::text, ${title}::text, ${draftId}::uuid
        )
      `;
    } catch {
      throw unavailable();
    }
    if (!Array.isArray(rows) || rows.length !== 1 || !rows[0]) throw unavailable();
    const [row] = rows;
    switch (row.state) {
      case "UNAUTHORIZED": throw new UnauthorizedException("Invalid session");
      case "INVALID": throw new BadRequestException("Invalid studio draft request");
      case "FORBIDDEN": throw new ForbiddenException("Artist approval required");
      case "LIMIT": throw new ConflictException("Draft limit reached");
      case "NOT_FOUND": throw new NotFoundException("Draft not found");
      case "OK": {
        const result = parseDraftResponse(request, row.payload);
        if (result) return result;
        throw unavailable();
      }
      default: throw unavailable();
    }
  }
}
