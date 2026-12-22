import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
  PayloadTooLargeException, ServiceUnavailableException, UnauthorizedException, UnsupportedMediaTypeException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { DatabaseService } from "../../../database/database.service";
import { SmsDeliveryService } from "./sms-delivery.service";
import { MAX_AUDIO_BYTES, MIN_AUDIO_BYTES, parseArtistAudioRequest, parseArtistAudioResponse, type ArtistAudioRequest } from "./artist-audio-contract";

let activeUploads=0;
const unavailable=()=>new ServiceUnavailableException("Private audio storage unavailable");

async function readAudioBody(request:IncomingMessage) {
  const declared=request.headers["content-length"];
  if (declared!==undefined && (!/^\d+$/.test(declared) || !Number.isSafeInteger(Number(declared)) || Number(declared)>MAX_AUDIO_BYTES)) {
    request.resume();
    throw new PayloadTooLargeException("Audio too large");
  }
  const chunks:Buffer[]=[];
  let total=0;
  try {
    for await (const piece of request.iterator({destroyOnReturn:false})) {
      const chunk=Buffer.isBuffer(piece)?piece:Buffer.from(piece);
      total+=chunk.length;
      if(total>MAX_AUDIO_BYTES) break;
      chunks.push(chunk);
    }
  } catch {
    throw new BadRequestException("Incomplete audio body");
  }
  if(total>MAX_AUDIO_BYTES){request.resume();throw new PayloadTooLargeException("Audio too large");}
  if(total<MIN_AUDIO_BYTES||!request.complete||(declared!==undefined&&total!==Number(declared))) {
    throw new BadRequestException("Incomplete audio body");
  }
  return Buffer.concat(chunks,total);
}

@Injectable()
export class ArtistAudioService {
  constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService){}

  private hash(authorization:string|undefined) {
    if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();
    const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
    if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
    return createHash("sha256").update(token,"utf8").digest("hex");
  }

  private async sql(hash:string,input:ArtistAudioRequest,content:Buffer|null){
    let rows:Array<{state:string;payload:unknown}>;
    const rights=input.action==="ATTACH"?true:null;
    try{
      rows=await this.database.getClient().$queryRaw<Array<{state:string;payload:unknown}>>`
        SELECT * FROM kodoro_auth.artist_draft_audio(${hash}::text,${input.draftId}::uuid,${input.action}::text,${content}::bytea,${rights}::boolean)
      `;
    }catch{throw unavailable();}
    if(!Array.isArray(rows)||rows.length!==1||!rows[0])throw unavailable();
    const [row]=rows;
    switch(row.state){
      case "UNAUTHORIZED":throw new UnauthorizedException("Invalid session");
      case "FORBIDDEN":throw new ForbiddenException("Artist approval required");
      case "NOT_FOUND":throw new NotFoundException("Draft not found");
      case "INVALID":throw new BadRequestException("Invalid audio request");
      case "ALREADY_ATTACHED":throw new ConflictException("Audio already attached");
      case "LIMIT":throw new ConflictException("Private audio quota reached");
      case "TOO_LARGE":throw new PayloadTooLargeException("Audio too large");
      case "UNSUPPORTED":throw new UnsupportedMediaTypeException("Audio header unrecognized");
      case "OK":{
        const result=parseArtistAudioResponse(input,row.payload);
        if(result)return result;
        throw unavailable();
      }
      default:throw unavailable();
    }
  }

  async execute(authorization:string|undefined,query:unknown,request:IncomingMessage){
    const hash=this.hash(authorization),input=parseArtistAudioRequest(query);
    if(!input)throw new BadRequestException("Invalid audio request");
    if(input.action!=="ATTACH"){
      if (request.headers["transfer-encoding"] || Number(request.headers["content-length"]??0)!==0) {
        request.resume();
        throw new BadRequestException("Unexpected request body");
      }
      return this.sql(hash,input,null);
    }
    if (request.headers["content-type"]!=="application/octet-stream") throw new UnsupportedMediaTypeException("Binary audio expected");
    if(activeUploads>=2)throw unavailable();
    activeUploads++;
    try {
      // Confirm current scope before buffering, then re-check inside ATTACH.
      const previous=await this.sql(hash,{action:"READ",draftId:input.draftId},null);
      if(previous.audio){request.resume();throw new ConflictException("Audio already attached");}
      const content=await readAudioBody(request);
      return await this.sql(hash,input,content);
    }finally{activeUploads--;}
  }
}
