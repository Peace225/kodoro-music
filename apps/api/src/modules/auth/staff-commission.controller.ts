import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {StaffCommissionService} from "./services/staff-commission.service";
@Controller("auth/local-staff/commission")
@UseGuards(ThrottlerGuard)
export class StaffCommissionController{
 constructor(private readonly service:StaffCommissionService){}
 @Post() @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the staff adapter");
  return this.service.execute(auth,body);
 }
}
