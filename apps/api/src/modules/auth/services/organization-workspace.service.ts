import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parseOrganizationRequest,parseOrganizationResponse,parseReviewRequest,parseReviewResponse} from "./organization-workspace-contract";
const unavailable=()=>new ServiceUnavailableException("OrganizationCategoryal workspace unavailable");
function hash(auth:string|undefined){
 const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
 if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Session required");
 return createHash("sha256").update(token).digest("hex");
}
function payload(rows:{state:string;payload:unknown}[]){
 const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
 switch(row?.state){
  case "UNAUTHORIZED":throw new UnauthorizedException("Session required");
  case "FORBIDDEN":throw new ForbiddenException("Access denied");
  case "INVALID":throw new BadRequestException("Invalid operation");
  case "CONFLICT":throw new ConflictException("Request state changed");
  case "NOT_FOUND":throw new NotFoundException("Request not found");
  case "OK":return row.payload;
  default:throw unavailable();
 }
}
@Injectable()
export class OrganizationWorkspaceService{
 constructor(private readonly db:DatabaseService,private readonly sms:SmsDeliveryService){}
 async listener(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();
  const tokenHash=hash(auth),input=parseOrganizationRequest(body);if(!input)throw new BadRequestException("Invalid request");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_auth.organization_workspace(${tokenHash}::text,${JSON.stringify(input)}::jsonb)`;}catch{throw unavailable();}
  const clean=parseOrganizationResponse(input,payload(rows));if(!clean)throw unavailable();return clean;
 }
 async staff(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")throw unavailable();
  const tokenHash=hash(auth),input=parseReviewRequest(body);if(!input)throw new BadRequestException("Invalid review");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_staff.organization_workspace(${tokenHash}::text,${JSON.stringify(input)}::jsonb)`;}catch{throw unavailable();}
  const clean=parseReviewResponse(input,payload(rows));if(!clean)throw unavailable();return clean;
 }
}
