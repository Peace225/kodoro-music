import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ArtistMobileMoneyService} from "./services/artist-mobile-money.service";
@Controller("auth/artist-mobile-money")
@UseGuards(ThrottlerGuard)
export class ArtistMobileMoneyController{
 constructor(private readonly money:ArtistMobileMoneyService){}
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:20,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.money.execute(auth,body);
 }
}
