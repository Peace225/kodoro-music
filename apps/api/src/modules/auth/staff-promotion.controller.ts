import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {StaffPromotionService} from "./services/staff-promotion.service";
@Controller("auth/local-staff/promotion")
@UseGuards(ThrottlerGuard)
export class StaffPromotionController{
 constructor(private readonly service:StaffPromotionService){}
 @Post() @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the staff adapter");return this.service.execute(auth,body);
 }
}
