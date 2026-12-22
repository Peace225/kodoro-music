import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ArtistRevenueService} from "./services/artist-revenue.service";
@Controller("auth/artist-revenue")
@UseGuards(ThrottlerGuard)
export class ArtistRevenueController{
 constructor(private readonly revenue:ArtistRevenueService){}
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:30,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.revenue.execute(auth,body);
 }
}
