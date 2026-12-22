import { Body, Controller, ForbiddenException, Header, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ArtistAccessService } from "./services/artist-access.service";

@Controller("auth/artist-access")
@UseGuards(ThrottlerGuard)
export class ArtistAccessController {
  constructor(private readonly access: ArtistAccessService) {}

  @Post()
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  execute(@Headers("authorization") authorization: string | undefined, @Headers("origin") origin: string | undefined, @Body() input: unknown) {
    if (origin !== undefined) throw new ForbiddenException("Use the server-side web adapter");
    return this.access.execute(authorization, input);
  }
}
