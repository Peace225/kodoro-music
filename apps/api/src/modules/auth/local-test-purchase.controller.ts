import {Body,Controller,ForbiddenException,Get,Query,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {LocalTestPurchaseService} from "./services/local-test-purchase.service";
@Controller("auth/local-test-purchase")
@UseGuards(ThrottlerGuard)
export class LocalTestPurchaseController{
 constructor(private readonly promotions:LocalTestPurchaseService){}
 @Get("offer")
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:60,ttl:60_000}})
 publicOffer(@Headers("origin") origin:string|undefined,@Query() query:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.promotions.publicOffer(query);
 }
 @Post("cart")
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:10,ttl:60_000}})
 cart(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.promotions.cart(auth,body);
 }
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:30,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.promotions.execute(auth,body);
 }
}
