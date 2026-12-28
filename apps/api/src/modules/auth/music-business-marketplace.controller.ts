import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {MusicBusinessMarketplaceService} from "./services/music-business-marketplace.service";
@Controller("auth/music-business")
@UseGuards(ThrottlerGuard)
export class MusicBusinessMarketplaceController {
 constructor(private readonly service:MusicBusinessMarketplaceService){}
 @Post("public") @Header("Cache-Control","no-store") @HttpCode(200) @Throttle({default:{limit:60,ttl:60000}})
 publicList(@Headers("origin") origin:string|undefined,@Body() body:unknown){if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.publicList(body);}
 @Post("private") @Header("Cache-Control","no-store") @HttpCode(200) @Throttle({default:{limit:40,ttl:60000}})
 privateAction(@Headers("origin") origin:string|undefined,@Headers("authorization") auth:string|undefined,@Body() body:unknown){if(origin!==undefined)throw new ForbiddenException("Use server adapter");return this.service.privateAction(auth,body);}
}
