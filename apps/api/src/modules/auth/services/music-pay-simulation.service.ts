import {BadRequestException,ForbiddenException,Injectable,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parsePayRequest,parsePaySnapshot} from "./music-pay-simulation-contract";
const unavailable=()=>new ServiceUnavailableException("Music Pay simulation unavailable");
@Injectable()
export class MusicPaySimulationService{
 constructor(private readonly db:DatabaseService,private readonly sms:SmsDeliveryService){}
 async execute(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();
  const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Session required");
  const req=parsePayRequest(body);if(!req)throw new BadRequestException("Invalid simulation request");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_auth.music_pay_simulation(${createHash("sha256").update(token).digest("hex")}::text,${JSON.stringify(req)}::jsonb)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Session required");
  if(row?.state==="FORBIDDEN")throw new ForbiddenException("Approved artist required");
  if(row?.state==="INVALID")throw new BadRequestException("Invalid simulation request");
  const result=row?.state==="OK"?parsePaySnapshot(req,row.payload):null;if(!result)throw unavailable();return result;
 }
}
