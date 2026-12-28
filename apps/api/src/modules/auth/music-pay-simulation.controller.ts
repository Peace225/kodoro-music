import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {MusicPaySimulationService} from "./services/music-pay-simulation.service";
@Controller("auth/music-pay")
@UseGuards(ThrottlerGuard)
export class MusicPaySimulationController{
 constructor(private readonly service:MusicPaySimulationService){}
 @Post() @Header("Cache-Control","no-store") @HttpCode(200) @Throttle({default:{limit:30,ttl:60000}})
 execute(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.execute(auth,body);}
}
