import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ProfessionalBusinessService} from "./services/professional-business.service";
@Controller("auth/professional-business")
@UseGuards(ThrottlerGuard)
export class ProfessionalBusinessController{
 constructor(private readonly service:ProfessionalBusinessService){}
 @Post() @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.execute(auth,body);
 }
}
