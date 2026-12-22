import { Body, Controller, ForbiddenException, Header, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ListenerPlaylistsService } from "./services/listener-playlists.service";

@Controller("auth/playlists")
@UseGuards(ThrottlerGuard)
export class ListenerPlaylistsController {
  constructor(private readonly playlists: ListenerPlaylistsService) {}

  @Post()
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  execute(@Headers("authorization") authorization: string | undefined, @Headers("origin") origin: string | undefined, @Body() input: unknown) {
    if (origin !== undefined) throw new ForbiddenException("Use the server-side web adapter");
    return this.playlists.execute(authorization, input);
  }
}
