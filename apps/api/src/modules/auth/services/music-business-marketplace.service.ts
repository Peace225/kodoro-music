import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parsePublicRequest,parsePrivateRequest,parsePublicSnapshot,parsePrivateSnapshot} from "./music-business-marketplace-contract";
const unavailable=()=>new ServiceUnavailableException("Local marketplace unavailable");
type Row={state:string;payload:unknown};
@Injectable()
export class MusicBusinessMarketplaceService {
 constructor(private readonly db:DatabaseService,private readonly sms:SmsDeliveryService){}
 private enabled(){if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();}
 private checked(rows:Row[]){const row=rows.length===1?rows[0]:null;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Session required");
  if(row?.state==="FORBIDDEN")throw new ForbiddenException("Marketplace permission required");
  if(row?.state==="INVALID")throw new BadRequestException("Invalid marketplace request");
  if(row?.state==="CONFLICT")throw new ConflictException("Request already exists or capacity reached");
  if(row?.state==="NOT_FOUND")throw new NotFoundException("Offer or request unavailable");
  if(row?.state!=="OK")throw unavailable();return row.payload;
 }
 async publicList(body:unknown){
  this.enabled();const req=parsePublicRequest(body);if(!req)throw new BadRequestException("Invalid search");
  let rows:Row[];try{rows=await this.db.getClient().$queryRaw<Row[]>`SELECT * FROM kodoro_auth.marketplace_public(${JSON.stringify(req)}::jsonb)`;}catch{throw unavailable();}
  const result=parsePublicSnapshot(this.checked(rows));if(!result)throw unavailable();return result;
 }
 async privateAction(auth:string|undefined,body:unknown){
  this.enabled();const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Session required");
  const req=parsePrivateRequest(body);if(!req)throw new BadRequestException("Invalid marketplace request");
  let rows:Row[];try{rows=await this.db.getClient().$queryRaw<Row[]>`SELECT * FROM kodoro_auth.marketplace_private(${createHash("sha256").update(token).digest("hex")}::text,${JSON.stringify(req)}::jsonb)`;}catch{throw unavailable();}
  const result=parsePrivateSnapshot(this.checked(rows));if(!result)throw unavailable();return result;
 }
}
