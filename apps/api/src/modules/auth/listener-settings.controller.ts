import { Body,Controller,ForbiddenException,Header,Headers,HttpCode,HttpStatus,Ip,Patch,Post,UseGuards } from "@nestjs/common";
import { Throttle,ThrottlerGuard } from "@nestjs/throttler";
import { ListenerSettingsService } from "./services/listener-settings.service";

@Controller("auth/settings")
@UseGuards(ThrottlerGuard)
export class ListenerSettingsController{
  constructor(private readonly settings:ListenerSettingsService){}
  private serverOnly(origin:string|undefined){
    if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  }
  @Patch("language")
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:15,ttl:60_000}})
  language(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Body()input:unknown){
    this.serverOnly(origin);return this.settings.language(auth,input);
  }
  @Post("sessions/revoke-others")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:8,ttl:60_000}})
  revokeOthers(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Body()input:unknown){
    this.serverOnly(origin);return this.settings.revokeOthers(auth,input);
  }
  @Post("deletion/request")
  @HttpCode(HttpStatus.ACCEPTED)
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:10,ttl:60_000}})
  requestDeletion(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Body()input:unknown,@Ip()ip:string){
    this.serverOnly(origin);return this.settings.requestDeletion(auth,input,ip);
  }
  @Post("deletion/confirm")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:15,ttl:60_000}})
  confirmDeletion(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Body()input:unknown){
    this.serverOnly(origin);return this.settings.confirmDeletion(auth,input);
  }
}
