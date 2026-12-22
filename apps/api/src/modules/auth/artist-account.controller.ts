import {Body,Controller,ForbiddenException,Header,Headers,HttpCode,Post,UseGuards} from "@nestjs/common";
import {Throttle,ThrottlerGuard} from "@nestjs/throttler";
import {ArtistAccountService} from "./services/artist-account.service";

@Controller("auth/artist-account")
@UseGuards(ThrottlerGuard)
export class ArtistAccountController{
 constructor(private readonly account:ArtistAccountService){}
 @Post()
 @HttpCode(200)
 @Header("Cache-Control","no-store")
 @Throttle({default:{limit:40,ttl:60_000}})
 execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Body() body:unknown){
  if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  return this.account.execute(auth,body);
 }
}
