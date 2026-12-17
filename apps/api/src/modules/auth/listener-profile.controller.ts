import { Body, Controller, Delete, ForbiddenException, Get, Header, Headers, HttpCode, HttpStatus,
  Patch, Post, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Throttle,ThrottlerGuard } from "@nestjs/throttler";
import { ListenerProfileService } from "./services/listener-profile.service";
import { MAX_AVATAR_BYTES,type AvatarUpload } from "./services/listener-avatar-storage.service";

@Controller("auth/profile")
@UseGuards(ThrottlerGuard)
export class ListenerProfileController{
  constructor(private readonly profile:ListenerProfileService){}
  private serverOnly(origin:string|undefined){
    if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  }
  @Get()
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:60,ttl:60_000}})
  read(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined){
    this.serverOnly(origin);return this.profile.read(auth);
  }
  @Patch()
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:15,ttl:60_000}})
  update(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Body()input:unknown){
    this.serverOnly(origin);return this.profile.update(auth,input);
  }
  @Post("avatar")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:8,ttl:60_000}})
  @UseInterceptors(FileInterceptor("photo",{limits:{fileSize:MAX_AVATAR_BYTES+1,files:1,fields:0,parts:2}}))
  upload(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@UploadedFile()file:AvatarUpload|undefined){
    this.serverOnly(origin);return this.profile.upload(auth,file);
  }
  @Get("avatar")
  @Header("Cache-Control","no-store")
  @Header("X-Content-Type-Options","nosniff")
  @Throttle({default:{limit:60,ttl:60_000}})
  async avatar(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined){
    this.serverOnly(origin);
    return new StreamableFile(await this.profile.avatar(auth),{type:"image/webp"});
  }
  @Delete("avatar")
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:8,ttl:60_000}})
  remove(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined){
    this.serverOnly(origin);return this.profile.remove(auth);
  }
}
