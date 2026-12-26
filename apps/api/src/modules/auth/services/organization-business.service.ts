import {BadRequestException,ConflictException,ForbiddenException,Injectable,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parseOrganizationBusinessRequest,parseOrganizationBusinessSnapshot} from "./organization-business-contract";
const unavailable=()=>new ServiceUnavailableException("Organization business unavailable");
@Injectable()
export class OrganizationBusinessService{
 constructor(private readonly db:DatabaseService,private readonly sms:SmsDeliveryService){}
 async execute(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw unavailable();
  const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Session required");
  const req=parseOrganizationBusinessRequest(body);if(!req)throw new BadRequestException("Invalid business request");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_auth.organization_business(${createHash("sha256").update(token).digest("hex")}::text,${JSON.stringify(req)}::jsonb)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  switch(row?.state){
   case "UNAUTHORIZED":throw new UnauthorizedException("Session required");
   case "FORBIDDEN":throw new ForbiddenException("Organization access must be approved");
   case "INVALID":throw new BadRequestException("Invalid business request");
   case "CONFLICT":throw new ConflictException("Private entry changed or capacity reached");
   case "OK":{const result=parseOrganizationBusinessSnapshot(req,row.payload);if(result)return result;}
  }
  throw unavailable();
 }
}
