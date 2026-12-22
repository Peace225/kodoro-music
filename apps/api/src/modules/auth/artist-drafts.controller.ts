import { Body, Controller, ForbiddenException, Header, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ArtistDraftsService } from "./services/artist-drafts.service";

@Controller("auth/artist-drafts")
@UseGuards(ThrottlerGuard)
export class ArtistDraftsController {
  constructor(private readonly access: ArtistDraftsService) {}

  @Post()
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  execute(@Headers("authorization") authorization: string | undefined, @Headers("origin") origin: string | undefined, @Body() input: unknown) {
    if (origin !== undefined) throw new ForbiddenException("Use the server-side web adapter");
    return this.access.execute(authorization, input);
  }
}
