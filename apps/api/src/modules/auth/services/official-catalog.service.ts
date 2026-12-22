import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,PayloadTooLargeException,ServiceUnavailableException,UnauthorizedException,UnsupportedMediaTypeException} from "@nestjs/common";
import {createHash} from "node:crypto";
import type {IncomingMessage} from "node:http";
import {DatabaseService} from "../../../database/database.service";
import {MAX_OFFICIAL_AUDIO,MIN_OFFICIAL_AUDIO,parseOfficialAction,parseOfficialResponse,officialId,type OfficialAction} from "./official-catalog-contract";
let uploads=0;
const unavailable=()=>new ServiceUnavailableException("Private official catalog unavailable");
function sessionHash(auth:string|undefined){
 if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")throw unavailable();
 const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
 if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Staff session required");
 return createHash("sha256").update(token).digest("hex");
}
async function bytes(request:IncomingMessage){
 const n=request.headers["content-length"];
 if(n!==undefined&&(!/^\d+$/.test(n)||!Number.isSafeInteger(Number(n))||Number(n)>MAX_OFFICIAL_AUDIO)){request.resume();throw new PayloadTooLargeException("Audio too large");}
 const chunks:Buffer[]=[];let total=0;
 try{for await(const piece of request.iterator({destroyOnReturn:false})){const b=Buffer.isBuffer(piece)?piece:Buffer.from(piece);total+=b.length;if(total>MAX_OFFICIAL_AUDIO)break;chunks.push(b);}}
 catch{throw new BadRequestException("Incomplete audio");}
 if(total>MAX_OFFICIAL_AUDIO){request.resume();throw new PayloadTooLargeException("Audio too large");}
 if(total<MIN_OFFICIAL_AUDIO||!request.complete||(n!==undefined&&total!==Number(n)))throw new BadRequestException("Incomplete audio");
 return Buffer.concat(chunks,total);
}
@Injectable()
export class OfficialCatalogService{
 constructor(private readonly db:DatabaseService){}
 private async sql(hash:string,input:OfficialAction,content:Buffer|null){
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_staff.official_catalog(${hash}::text,${JSON.stringify(input)}::jsonb,${content}::bytea)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  switch(row?.state){
   case "UNAUTHORIZED":throw new UnauthorizedException("Staff session required");
   case "FORBIDDEN":throw new ForbiddenException("Staff role denied");
   case "INVALID":throw new BadRequestException("Invalid official catalog action");
   case "NOT_FOUND":throw new NotFoundException("Track not found");
   case "CONFLICT":case "LIMIT":throw new ConflictException("Track state or storage limit");
   case "TOO_LARGE":throw new PayloadTooLargeException("Audio too large");
   case "UNSUPPORTED":throw new UnsupportedMediaTypeException("Invalid audio header");
   case "OK":{const parsed=parseOfficialResponse(input,row.payload);if(parsed)return parsed;}
  }
  throw unavailable();
 }
 async execute(auth:string|undefined,body:unknown){
  const hash=sessionHash(auth),input=parseOfficialAction(body);
  if(!input||input.action==="ATTACH")throw new BadRequestException("Invalid official catalog action");
  return this.sql(hash,input,null);
 }
 async upload(auth:string|undefined,query:unknown,request:IncomingMessage){
  const hash=sessionHash(auth);
  if(!query||typeof query!=="object"||Object.keys(query).length!==1||!("trackId" in query)||!officialId(query.trackId))throw new BadRequestException("Invalid track");
  if(request.headers["content-type"]!=="application/octet-stream")throw new UnsupportedMediaTypeException("Audio binary required");
  if(uploads>=2)throw unavailable();uploads++;
  try{
   await this.sql(hash,{action:"UPLOAD_CHECK",trackId:query.trackId},null);
   return await this.sql(hash,{action:"ATTACH",trackId:query.trackId},await bytes(request));
  }finally{uploads--;}
 }
}
