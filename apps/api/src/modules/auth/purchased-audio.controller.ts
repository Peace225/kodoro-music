import { Controller, ForbiddenException, Get, Head, Header, Headers, Query, Req, Res, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { IncomingMessage,ServerResponse } from "node:http";
import { PurchasedAudioService } from "./services/purchased-audio.service";

@Controller("auth/purchased-audio")
@UseGuards(ThrottlerGuard)
export class PurchasedAudioController{
  constructor(private readonly preview:PurchasedAudioService){}
  @Get("tracks")
  @Header("Cache-Control","private, no-store")
  @Throttle({default:{limit:30,ttl:60_000}})
  tracks(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,@Query() query:unknown){
    if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
    return this.preview.tracks(auth,query);
  }
  @Get()
  @Throttle({default:{limit:120,ttl:60_000}})
  get(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,
      @Headers("range") range:string|undefined,@Query() query:unknown,@Req() request:IncomingMessage,@Res() response:ServerResponse){
    return this.send(auth,origin,range,query,response,request.method==="HEAD");
  }
  @Head()
  @Throttle({default:{limit:120,ttl:60_000}})
  head(@Headers("authorization") auth:string|undefined,@Headers("origin") origin:string|undefined,
       @Query() query:unknown,@Res() response:ServerResponse){
    return this.send(auth,origin,undefined,query,response,true);
  }
  private async send(auth:string|undefined,origin:string|undefined,range:string|undefined,
    query:unknown,response:ServerResponse,head:boolean){
    response.setHeader("Cache-Control","private, no-store");
    response.setHeader("Cross-Origin-Resource-Policy","same-origin");
    response.setHeader("X-Content-Type-Options","nosniff");
    if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
    const result=await this.preview.read(auth,query,range,head);
    response.setHeader("Accept-Ranges","bytes");
    if(result.kind==="range"){
      response.statusCode=416;
      response.setHeader("Content-Range","bytes */"+result.total);
      response.end();return;
    }
    response.statusCode=result.partial?206:200;
    response.setHeader("Content-Type",result.type);
    response.setHeader("Content-Length",result.length);
    if(result.partial)response.setHeader("Content-Range","bytes "+result.start+"-"+result.end+"/"+result.total);
    response.end(head||!result.data?undefined:Buffer.from(result.data));
  }
}
