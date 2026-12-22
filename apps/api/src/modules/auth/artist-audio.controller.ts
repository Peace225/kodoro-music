import { Controller, ForbiddenException, Header, Headers, HttpCode, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { IncomingMessage } from "node:http";
import { ArtistAudioService } from "./services/artist-audio.service";

@Controller("auth/draft-audio")
@UseGuards(ThrottlerGuard)
export class ArtistAudioController {
  constructor(private readonly audio:ArtistAudioService){}
  @Post()
  @HttpCode(200)
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:40,ttl:60_000}})
  execute(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Query() query:unknown,@Req() request:IncomingMessage){
    if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
    return this.audio.execute(auth,query,request);
  }
}
