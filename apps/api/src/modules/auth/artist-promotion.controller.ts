import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ArtistPromotionService} from "./services/artist-promotion.service";
@Controller("auth/artist-promotion")
@UseGuards(ThrottlerGuard)
export class ArtistPromotionController{
 constructor(private readonly promotions:ArtistPromotionService){}
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:30,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.promotions.execute(auth,body);
 }
}
