import { Body, Controller, ForbiddenException, Header, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ListenerHistoryService } from "./services/listener-history.service";

@Controller("auth/history")
@UseGuards(ThrottlerGuard)
export class ListenerHistoryController {
  constructor(private readonly history: ListenerHistoryService) {}

  @Post()
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  execute(@Headers("authorization") authorization: string | undefined, @Headers("origin") origin: string | undefined, @Body() input: unknown) {
    if (origin !== undefined) throw new ForbiddenException("Use the server-side web adapter");
    return this.history.execute(authorization, input);
  }
}
