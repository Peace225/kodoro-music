import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {MusicAcademyService} from "./services/music-academy.service";
@Controller("auth")
@UseGuards(ThrottlerGuard)
export class MusicAcademyController{
 constructor(private readonly service:MusicAcademyService){}
 @Post("academy/public") @Header("Cache-Control","no-store") @HttpCode(200) @Throttle({default:{limit:60,ttl:60000}})
 publicList(@Headers("origin") origin:string|undefined,@Body() body:unknown){if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.publicList(body);}
 @Post("academy/learner") @Header("Cache-Control","no-store") @HttpCode(200) @Throttle({default:{limit:40,ttl:60000}})
 learner(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.learner(auth,body);}
 @Post("local-staff/academy") @Header("Cache-Control","no-store") @HttpCode(200) @Throttle({default:{limit:30,ttl:60000}})
 staff(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.staff(auth,body);}
}
