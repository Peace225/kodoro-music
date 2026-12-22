import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ReleaseCommerceService} from "./services/release-commerce.service";
@Controller("auth/release-commerce")
@UseGuards(ThrottlerGuard)
export class ReleaseCommerceController{
 constructor(private readonly commerce:ReleaseCommerceService){}
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:40,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.commerce.execute(auth,body);
 }
}
