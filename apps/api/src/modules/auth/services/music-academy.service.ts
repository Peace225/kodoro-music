import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parsePublicRequest,parseLearnerRequest,parseStaffRequest,parsePublicSnapshot,parseLearnerSnapshot,parseStaffSnapshot} from "./music-academy-contract";
const unavailable=()=>new ServiceUnavailableException("Local Academy unavailable");
type Row={state:string;payload:unknown};
function sessionHash(auth?:string){
 const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
 if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Session required");
 return createHash("sha256").update(token).digest("hex");
}
@Injectable()
export class MusicAcademyService{
 constructor(private readonly db:DatabaseService,private readonly sms:SmsDeliveryService){}
 private local(staff=false){if(process.env.NODE_ENV!=="development"||(staff?process.env.KODORO_LOCAL_STAFF!=="1":process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured()))throw unavailable();}
 private checked(rows:Row[]){
  const r=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(r?.state==="UNAUTHORIZED")throw new UnauthorizedException("Session required");
  if(r?.state==="FORBIDDEN")throw new ForbiddenException("Academy access denied");
  if(r?.state==="INVALID")throw new BadRequestException("Invalid Academy request");
  if(r?.state==="NOT_FOUND")throw new NotFoundException("Course unavailable");
  if(r?.state==="CONFLICT")throw new ConflictException("Course or progress changed");
  if(r?.state!=="OK")throw unavailable();return r.payload;
 }
 async publicList(input:unknown){
  this.local();const p=parsePublicRequest(input);if(!p)throw new BadRequestException("Invalid catalog");
  let rows:Row[];try{rows=await this.db.getClient().$queryRaw<Row[]>`SELECT * FROM kodoro_auth.academy_public(${JSON.stringify(p)}::jsonb)`;}catch{throw unavailable();}
  const val=parsePublicSnapshot(this.checked(rows));if(!val)throw unavailable();return val;
 }
 async learner(auth:string|undefined,input:unknown){
  this.local();const hash=sessionHash(auth),p=parseLearnerRequest(input);if(!p)throw new BadRequestException("Invalid Academy request");
  let rows:Row[];try{rows=await this.db.getClient().$queryRaw<Row[]>`SELECT * FROM kodoro_auth.academy_learner(${hash}::text,${JSON.stringify(p)}::jsonb)`;}catch{throw unavailable();}
  const val=parseLearnerSnapshot(p,this.checked(rows));if(!val)throw unavailable();return val;
 }
 async staff(auth:string|undefined,input:unknown){
  this.local(true);const hash=sessionHash(auth),p=parseStaffRequest(input);if(!p)throw new BadRequestException("Invalid Academy request");
  let rows:Row[];try{rows=await this.db.getClient().$queryRaw<Row[]>`SELECT * FROM kodoro_staff.academy_manage(${hash}::text,${JSON.stringify(p)}::jsonb)`;}catch{throw unavailable();}
  const val=parseStaffSnapshot(p,this.checked(rows));if(!val)throw unavailable();return val;
 }
}
