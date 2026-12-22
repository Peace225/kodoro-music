import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,Query,Req,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import type {IncomingMessage} from "node:http";
import {OfficialCatalogService} from "./services/official-catalog.service";
function adapterOnly(origin:string|undefined){if(origin!==undefined)throw new ForbiddenException("Use the staff adapter");}
@Controller("auth/local-staff/official")
@UseGuards(ThrottlerGuard)
export class OfficialCatalogController{
 constructor(private readonly service:OfficialCatalogService){}
 @Post() @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){adapterOnly(origin);return this.service.execute(auth,body);}
 @Post("audio") @HttpCode(200) @Header("Cache-Control","no-store") @Throttle({default:{limit:10,ttl:60000}})
 upload(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Query() query:unknown,@Req() req:IncomingMessage){adapterOnly(origin);return this.service.upload(auth,query,req);}
}
