import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { SmsDeliveryService } from "./sms-delivery.service";
import { parseHistoryRequest, parseHistoryResponse } from "./listener-history-contract";

const unavailable = () => new ServiceUnavailableException("Listener history unavailable");

@Injectable()
export class ListenerHistoryService {
  constructor(private readonly database: DatabaseService, private readonly sms: SmsDeliveryService) {}

  async execute(authorization: string | undefined, input: unknown) {
    if (process.env.NODE_ENV !== "development" || process.env.KODORO_LOCAL_EXPRESS_AUTH !== "1" || !this.sms.isConfigured()) {
      throw unavailable();
    }

    const token = typeof authorization === "string" ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1] : undefined;
    if (!token || Buffer.from(token, "base64url").toString("base64url") !== token) {
      throw new UnauthorizedException("Invalid session");
    }
    const request = parseHistoryRequest(input);
    if (!request) throw new BadRequestException("Invalid history request");

    const hash = createHash("sha256").update(token, "utf8").digest("hex");
    const enabled = "enabled" in request ? request.enabled : null;
    const recordingId = "recordingId" in request ? request.recordingId : null;
    const revision = "revision" in request ? request.revision : null;
    let rows: Array<{ state: string; payload: unknown }>;
    try {
      rows = await this.database.getClient().$queryRaw<Array<{ state: string; payload: unknown }>>`
        SELECT * FROM kodoro_auth.listener_history(
          ${hash}::text, ${request.action}::text, ${enabled}::boolean,
          ${recordingId}::uuid, ${revision}::uuid
        )
      `;
    } catch {
      throw unavailable();
    }
    if (!Array.isArray(rows) || rows.length !== 1 || !rows[0]) throw unavailable();
    const [row] = rows;
    switch (row.state) {
      case "UNAUTHORIZED": throw new UnauthorizedException("Invalid session");
      case "NOT_FOUND": throw new NotFoundException("Recording unavailable");
      case "INVALID": throw new BadRequestException("Invalid history request");
      case "DISABLED": throw new ForbiddenException("Listening history disabled");
      case "STALE": throw new ConflictException("Listening history preference changed");
      case "OK": {
        const result = parseHistoryResponse(request, row.payload);
        if (result) return result;
        throw unavailable();
      }
      default: throw unavailable();
    }
  }
}
