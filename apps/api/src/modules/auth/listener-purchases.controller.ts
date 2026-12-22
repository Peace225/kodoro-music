import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ListenerPurchasesService} from "./services/listener-purchases.service";

@Controller("auth/purchases")
@UseGuards(ThrottlerGuard)
export class ListenerPurchasesController {
  constructor(private readonly purchases:ListenerPurchasesService) {}
  @Post()
  @HttpCode(200)
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:30,ttl:60_000}})
  list(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown) {
    if(origin!==undefined) throw new ForbiddenException("Use the server-side web adapter");
    return this.purchases.list(auth,body);
  }
}
