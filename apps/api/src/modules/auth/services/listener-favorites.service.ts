import { BadRequestException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { SmsDeliveryService } from "./sms-delivery.service";

type Kind="RECORDING"|"RELEASE";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function invalid():never{throw new BadRequestException("Invalid favorites request");}
function unavailable():never{throw new ServiceUnavailableException("Listener favorites unavailable");}
function record(v:unknown):v is Record<string,unknown>{return typeof v==="object"&&v!==null&&!Array.isArray(v);}
function exact(v:unknown,keys:string[]):Record<string,unknown>{
  if(!record(v)||Object.keys(v).length!==keys.length||!keys.every(k=>Object.prototype.hasOwnProperty.call(v,k)))return invalid();
  return v;
}
function kindOf(v:unknown):Kind{if(v==="RELEASE"||v==="RECORDING")return v;return invalid();}
function idOf(v:unknown):string{if(typeof v==="string"&&uuid.test(v))return v.toLowerCase();return invalid();}
function integer(v:unknown,max:number):number{
  if(typeof v!=="string"||!/^\d{1,4}$/.test(v))return invalid();
  const n=Number(v);return n>=1&&n<=max?n:invalid();
}
function state(v:unknown){
  if(v==="UNAUTHORIZED")throw new UnauthorizedException("Invalid session");
  if(v==="NOT_FOUND")throw new NotFoundException("Music item unavailable");
  if(v==="INVALID")return invalid();
  if(v!=="OK")return unavailable();
}
function parseItem(v:unknown,kind:Kind){
  if(!record(v)||typeof v.id!=="string"||!uuid.test(v.id)||typeof v.title!=="string"||v.title.length>250||
     typeof v.favorited_at!=="string"||!Number.isFinite(Date.parse(v.favorited_at)))return unavailable();
  const core={id:v.id,title:v.title,favoritedAt:v.favorited_at};
  if(kind==="RELEASE"){
    if(typeof v.slug!=="string"||v.slug.length>180||
      (v.type!=="SINGLE"&&v.type!=="EP"&&v.type!=="ALBUM"))return unavailable();
    return {...core,slug:v.slug,type:v.type};
  }
  if(!(v.duration_seconds===null||typeof v.duration_seconds==="number"&&Number.isSafeInteger(v.duration_seconds)&&v.duration_seconds>=0)||
     !(v.genre_name===null||typeof v.genre_name==="string"))return unavailable();
  return {...core,durationSeconds:v.duration_seconds,genreName:v.genre_name};
}

@Injectable()
export class ListenerFavoritesService{
  constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService){}
  private hash(authorization:string|undefined){
    if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())return unavailable();
    const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
    if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
    return createHash("sha256").update(token,"utf8").digest("hex");
  }
  private async one(operation:()=>Promise<unknown[]>):Promise<Record<string,unknown>>{
    try{
      const rows=await operation();
      if(!Array.isArray(rows)||rows.length!==1||!record(rows[0]))return unavailable();
      return rows[0];
    }catch{return unavailable();}
  }
  async list(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization),q=exact(input,["kind","page","limit"]);
    const kind=kindOf(q.kind),page=integer(q.page,1000),limit=integer(q.limit,50);
    const row=await this.one(()=>this.database.getClient().$queryRaw<unknown[]>`
      SELECT * FROM kodoro_auth.list_listener_favorites(${hash}::text,${kind}::text,${page}::integer,${limit}::integer)
    `);
    state(row.state);
    if(!Array.isArray(row.items)||row.items.length>limit||typeof row.has_more!=="boolean")return unavailable();
    const items=row.items.map(v=>parseItem(v,kind));
    if(new Set(items.map(x=>x.id)).size!==items.length)return unavailable();
    return {kind,items,hasMore:row.has_more};
  }
  async status(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization),q=exact(input,["kind","targetId"]);
    const kind=kindOf(q.kind),id=idOf(q.targetId);
    const row=await this.one(()=>this.database.getClient().$queryRaw<unknown[]>`
      SELECT * FROM kodoro_auth.get_listener_favorite_status(${hash}::text,${kind}::text,${id}::uuid)
    `);
    state(row.state);
    if(typeof row.is_favorite!=="boolean")return unavailable();
    return {isFavorite:row.is_favorite};
  }
  async set(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization),q=exact(input,["kind","targetId","enabled"]);
    const kind=kindOf(q.kind),id=idOf(q.targetId),enabled=q.enabled;
    if(typeof enabled!=="boolean")return invalid();
    const row=await this.one(()=>this.database.getClient().$queryRaw<unknown[]>`
      SELECT * FROM kodoro_auth.set_listener_favorite(${hash}::text,${kind}::text,${id}::uuid,${enabled}::boolean)
    `);
    state(row.state);
    if(row.is_favorite!==enabled)return unavailable();
    return {isFavorite:enabled};
  }
}
