import { Body,Controller,ForbiddenException,Get,Header,Headers,Put,Query,UseGuards } from "@nestjs/common";
import { Throttle,ThrottlerGuard } from "@nestjs/throttler";
import { ListenerFavoritesService } from "./services/listener-favorites.service";

@Controller("auth/favorites")
@UseGuards(ThrottlerGuard)
export class ListenerFavoritesController{
  constructor(private readonly favorites:ListenerFavoritesService){}
  private serverOnly(origin:string|undefined){
    if(origin!==undefined)throw new ForbiddenException("Use the server-side web adapter");
  }
  @Get()
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:60,ttl:60_000}})
  list(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Query()query:unknown){
    this.serverOnly(origin);return this.favorites.list(auth,query);
  }
  @Get("status")
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:120,ttl:60_000}})
  status(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Query()query:unknown){
    this.serverOnly(origin);return this.favorites.status(auth,query);
  }
  @Put()
  @Header("Cache-Control","no-store")
  @Throttle({default:{limit:40,ttl:60_000}})
  set(@Headers("authorization")auth:string|undefined,@Headers("origin")origin:string|undefined,@Body()body:unknown){
    this.serverOnly(origin);return this.favorites.set(auth,body);
  }
}
