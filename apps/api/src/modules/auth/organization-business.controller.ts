import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {OrganizationBusinessService} from "./services/organization-business.service";
@Controller("auth/organization-business")
@UseGuards(ThrottlerGuard)
export class OrganizationBusinessController{
 constructor(private readonly service:OrganizationBusinessService){}
 @Post() @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.execute(auth,body);
 }
}
