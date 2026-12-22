import { BadRequestException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { MAX_OFFICIAL_AUDIO, MIN_OFFICIAL_AUDIO } from "./official-catalog-contract";

import {SmsDeliveryService} from "./sms-delivery.service";
import {parsePurchasedTracks,purchaseIdValid} from "./purchased-audio-contract";
type Mode="FULL"|"HEAD"|"SLICE"|"SUFFIX";
type RequestedRange={ mode:Mode; start:number|null; end:number|null };
type PreviewRow={state:string;format:string|null;total:number|null;start_at:number|null;end_at:number|null;content:Uint8Array|null};
const mediaTypes={WAV:"audio/wav",FLAC:"audio/flac",MP3:"audio/mpeg"} as const;
const int=(value:unknown,min:number,max:number):value is number =>
  typeof value==="number"&&Number.isSafeInteger(value)&&value>=min&&value<=max;
const unavailable=()=>new ServiceUnavailableException("Private audio preview unavailable");

export function parsePreviewRange(value:string|undefined,head:boolean):RequestedRange|null{
  if(head)return{mode:"HEAD",start:null,end:null};
  if(value===undefined)return{mode:"FULL",start:null,end:null};
  const match=/^bytes=(\d{0,10})-(\d{0,10})$/.exec(value);
  if(!match||(!match[1]&&!match[2]))return null;
  if(!match[1]){
    const length=Number(match[2]);
    return int(length,1,2147483647)?{mode:"SUFFIX",start:length,end:null}:null;
  }
  const start=Number(match[1]),end=match[2]?Number(match[2]):null;
  return int(start,0,2147483647)&&(end===null||int(end,0,2147483647))?{mode:"SLICE",start,end}:null;
}

@Injectable()
export class PurchasedAudioService{
  constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService){}
  async tracks(authorization:string|undefined,query:unknown){
    if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();
    const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
    if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
    if(!query||typeof query!=="object"||Array.isArray(query)||Object.keys(query).length!==1||!Object.hasOwn(query,"purchaseId"))throw new BadRequestException("Invalid purchase");
    const {purchaseId}=query as Record<string,unknown>;
    if(!purchaseIdValid(purchaseId))throw new BadRequestException("Invalid purchase");
    const hash=createHash("sha256").update(token).digest("hex");
    let rows:Array<{state:string;payload:unknown}>;
    try{rows=await this.database.getClient().$queryRaw<Array<{state:string;payload:unknown}>>`SELECT * FROM kodoro_auth.local_purchased_tracks(${hash}::text,${purchaseId}::uuid)`;}catch{throw unavailable();}
    if(!Array.isArray(rows)||rows.length!==1||!rows[0])throw unavailable();
    if(rows[0].state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid session");
    if(rows[0].state==="NOT_FOUND")throw new NotFoundException("Purchase unavailable");
    if(rows[0].state==="FORBIDDEN")throw new ForbiddenException("Playback denied");
    const result=rows[0].state==="OK"?parsePurchasedTracks(rows[0].payload,purchaseId):null;
    if(!result)throw unavailable();
    return result;
  }
  async read(authorization:string|undefined,query:unknown,rangeHeader:string|undefined,head:boolean){
    if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();
    const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
    if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
    if(typeof query!=="object"||query===null||Array.isArray(query)||Object.keys(query).length!==2||!Object.hasOwn(query,"purchaseId")||!Object.hasOwn(query,"recordingId"))throw new BadRequestException("Invalid purchase");
    const {purchaseId,recordingId}=query as Record<string,unknown>;
    const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
    if(!id(purchaseId)||!id(recordingId))throw new BadRequestException("Invalid purchase");
    const range=parsePreviewRange(rangeHeader,head);
    if(!range)throw new BadRequestException("Invalid byte range");
    const hash=createHash("sha256").update(token,"utf8").digest("hex");
    let rows:PreviewRow[];
    try{
      rows=await this.database.getClient().$queryRaw<PreviewRow[]>`
        SELECT * FROM kodoro_auth.read_local_purchased_audio(${hash}::text,${purchaseId}::uuid,${recordingId}::uuid,${range.mode}::text,${range.start}::integer,${range.end}::integer)
      `;
    }catch{throw unavailable();}
    if(!Array.isArray(rows)||rows.length!==1||!rows[0])throw unavailable();
    const row=rows[0];
    if(row.state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid session");
    if(row.state==="FORBIDDEN")throw new ForbiddenException("Playback denied");
    if(row.state==="NOT_FOUND")throw new NotFoundException("Preview unavailable");
    if(row.state==="INVALID")throw new BadRequestException("Invalid byte range");
    if(!int(row.total,MIN_OFFICIAL_AUDIO,MAX_OFFICIAL_AUDIO))throw unavailable();
    if(row.state==="RANGE_INVALID")return {kind:"range" as const,total:row.total};
    const format=row.format;
    if(row.state!=="OK"||(format!=="WAV"&&format!=="FLAC"&&format!=="MP3")||
      !int(row.start_at,0,row.total-1)||!int(row.end_at,row.start_at,row.total-1))throw unavailable();
    const expected=row.end_at-row.start_at+1;
    if(head?row.content!==null:!(row.content instanceof Uint8Array)||row.content.byteLength!==expected)throw unavailable();
    return {kind:"audio" as const,total:row.total,start:row.start_at,end:row.end_at,length:expected,
      partial:range.mode==="SLICE"||range.mode==="SUFFIX",type:mediaTypes[format],data:row.content};
  }
}
