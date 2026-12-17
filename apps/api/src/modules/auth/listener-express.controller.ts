import { Body, Controller, ForbiddenException, Get, Header, Headers, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ListenerExpressService } from "./services/listener-express.service";

@Controller("auth")
@UseGuards(ThrottlerGuard)
export class ListenerExpressController {
  constructor(private readonly express: ListenerExpressService) {}

  @Post("registration/express")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control","no-store")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  complete(@Body() input: unknown, @Headers("origin") origin: string | undefined) {
    // The browser uses the same-origin Next.js adapter. Never return a bearer
    // to a cross-origin browser fetch, even in the permissive local simulator.
    if (origin !== undefined) throw new ForbiddenException("Use the server-side web adapter");
    return this.express.complete(input);
  }

  @Get("session")
  @Header("Cache-Control","no-store")
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  session(@Headers("authorization") authorization: string | undefined) {
    return this.express.read(authorization);
  }

  @Post("session/logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header("Cache-Control","no-store")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  logout(@Headers("authorization") authorization: string | undefined) {
    return this.express.revoke(authorization);
  }
}
