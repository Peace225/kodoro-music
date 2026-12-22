import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {LocalOfferService} from "./services/local-offer.service";
@Controller("auth/local-staff/local-offer")
@UseGuards(ThrottlerGuard)
export class LocalOfferController{
 constructor(private readonly service:LocalOfferService){}
 @Post() @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the staff adapter");return this.service.execute(auth,body);
 }
}
