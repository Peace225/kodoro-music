import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {OrganizationWorkspaceService} from "./services/organization-workspace.service";
@Controller("auth")
@UseGuards(ThrottlerGuard)
export class OrganizationWorkspaceController{
 constructor(private readonly service:OrganizationWorkspaceService){}
 @Post("organization-workspace") @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 listener(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.listener(auth,body);
 }
 @Post("local-staff/organization-workspace") @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 staff(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use staff adapter");return this.service.staff(auth,body);
 }
}
