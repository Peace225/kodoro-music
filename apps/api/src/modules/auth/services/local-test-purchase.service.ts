import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parseLocalPurchaseAction,parseLocalPurchaseQuote,parsePublicOfferQuery,parsePublicLocalOffer} from "./local-test-purchase-contract";
const offline=()=>new ServiceUnavailableException("Private artist promotion unavailable");
@Injectable()
export class LocalTestPurchaseService{
 constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService){}
 async publicOffer(query:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw offline();
  const input=parsePublicOfferQuery(query);
  if(!input)throw new BadRequestException("Invalid public offer query");
  let rows:Array<{payload:unknown}>;
  try{
   rows=await this.database.getClient().$queryRaw<Array<{payload:unknown}>>`
    SELECT kodoro_staff.public_simulated_offer(${input.releaseId}::uuid) AS payload
   `;
  }catch{throw offline();}
  const value=Array.isArray(rows)&&rows.length===1?parsePublicLocalOffer(rows[0]?.payload,input.releaseId):null;
  if(!value)throw offline();
  return value;
 }
 async execute(authorization:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw offline();
  const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
  const action=parseLocalPurchaseAction(body);
  if(!action)throw new BadRequestException("Invalid promotion request");
  const hash=createHash("sha256").update(token,"utf8").digest("hex"),input=JSON.stringify(action);
  let rows:Array<{state:string;payload:unknown}>;
  try{
   rows=await this.database.getClient().$queryRaw<Array<{state:string;payload:unknown}>>`
    SELECT * FROM kodoro_auth.local_simulated_purchase(${hash}::text,${input}::jsonb)
   `;
  }catch{throw offline();}
  if(!Array.isArray(rows)||rows.length!==1||!rows[0])throw offline();
  const [row]=rows;
  switch(row.state){
   case "UNAUTHORIZED":throw new UnauthorizedException("Invalid session");
   case "FORBIDDEN":throw new ForbiddenException("Artist approval required");
   case "INVALID":throw new BadRequestException("Invalid promotion request");
   case "NOT_FOUND":throw new NotFoundException("Promotion project not found");
   case "CONFLICT":throw new ConflictException("Service tariff changed; refresh required");
   case "LIMIT":throw new ConflictException("Local promotion request limit reached");
   case "OK":{
    const value=parseLocalPurchaseQuote(row.payload,action);
    if(value)return value;
    throw offline();
   }
   default:throw offline();
  }
 }
}
