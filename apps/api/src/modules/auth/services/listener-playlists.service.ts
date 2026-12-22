import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { SmsDeliveryService } from "./sms-delivery.service";
import { parsePlaylistRequest, parsePlaylistResponse } from "./listener-playlists-contract";

const unavailable = () => new ServiceUnavailableException("Listener playlists unavailable");

@Injectable()
export class ListenerPlaylistsService {
  constructor(private readonly database: DatabaseService, private readonly sms: SmsDeliveryService) {}

  async execute(authorization: string | undefined, input: unknown) {
    if (process.env.NODE_ENV !== "development" || process.env.KODORO_LOCAL_EXPRESS_AUTH !== "1" || !this.sms.isConfigured()) {
      throw unavailable();
    }

    const token = typeof authorization === "string" ? /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1] : undefined;
    if (!token || Buffer.from(token, "base64url").toString("base64url") !== token) {
      throw new UnauthorizedException("Invalid session");
    }
    const request = parsePlaylistRequest(input);
    if (!request) throw new BadRequestException("Invalid playlist request");

    const hash = createHash("sha256").update(token, "utf8").digest("hex");
    const playlistId = "playlistId" in request ? request.playlistId : null;
    const recordingId = "recordingId" in request ? request.recordingId : null;
    const name = "name" in request ? request.name : null;
    const position = "position" in request ? request.position : null;
    let rows: Array<{ state: string; payload: unknown }>;
    try {
      rows = await this.database.getClient().$queryRaw<Array<{ state: string; payload: unknown }>>`
        SELECT * FROM kodoro_auth.listener_playlist(
          ${hash}::text, ${request.action}::text, ${playlistId}::uuid,
          ${recordingId}::uuid, ${name}::text, ${position}::integer
        )
      `;
    } catch {
      throw unavailable();
    }
    if (!Array.isArray(rows) || rows.length !== 1 || !rows[0]) throw unavailable();
    const [row] = rows;
    switch (row.state) {
      case "UNAUTHORIZED": throw new UnauthorizedException("Invalid session");
      case "NOT_FOUND": throw new NotFoundException("Playlist item unavailable");
      case "INVALID": throw new BadRequestException("Invalid playlist request");
      case "LIMIT": throw new ConflictException("Playlist limit reached");
      case "OK": {
        const result = parsePlaylistResponse(request, row.payload);
        if (result) return result;
        throw unavailable();
      }
      default: throw unavailable();
    }
  }
}
