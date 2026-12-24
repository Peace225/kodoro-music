import {BadRequestException,ConflictException,ForbiddenException,HttpException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parseLocalPurchaseAction,parseLocalPurchaseQuote,parsePublicOfferQuery,parsePublicLocalOffer} from "./local-test-purchase-contract";
import {parseCartRequest,parseCartReceipt,type CartReceipt} from "./local-cart-contract";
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
 async cart(authorization:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw offline();
  const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
  const input=parseCartRequest(body);if(!input)throw new BadRequestException("Invalid cart");
  const hash=createHash("sha256").update(token,"utf8").digest("hex");
  try{
   // One transaction. The existing purchase function locks the listener and offer,
   // checks rights, validates price, and never charges real money.
   return await this.database.getClient().$transaction(async tx=>{
    async function quote(action:import("./local-test-purchase-contract").LocalPurchaseAction){
     const rows=await tx.$queryRaw<Array<{state:string;payload:unknown}>>`
      SELECT * FROM kodoro_auth.local_simulated_purchase(${hash}::text,${JSON.stringify(action)}::jsonb)
     `;
     const row=Array.isArray(rows)&&rows.length===1?rows[0]:null;
     if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid session");
     if(row?.state!=="OK")throw new ConflictException("Cart changed; refresh required");
     const value=parseLocalPurchaseQuote(row.payload,action);
     if(!value)throw offline();
     return value;
    }
    // Sorted UUIDs stabilize lock ordering. Confirm every offer before any write.
    for(const item of input.items){
     const value=await quote({action:"READ",releaseId:item.releaseId});
     if(!value.available||value.acquired||value.amount!==item.expectedAmount)throw new ConflictException("Cart changed; refresh required");
    }
    const items:CartReceipt["items"]=[];
    for(const item of input.items){
     const value=await quote({action:"ACQUIRE",releaseId:item.releaseId,expectedAmount:item.expectedAmount,confirm:"ACHAT-SIMULE"});
     if(!value.acquired||!value.purchaseId||value.amount!==item.expectedAmount)throw offline();
     items.push({releaseId:item.releaseId,purchaseId:value.purchaseId,amount:item.expectedAmount});
    }
    const receipt=parseCartReceipt({items,total:input.expectedTotal,currency:"XAF",chargedAmount:0,simulation:true},input);
    if(!receipt)throw offline();
    return receipt;
   },{maxWait:5000,timeout:15000});
  }catch(error){if(error instanceof HttpException)throw error;throw offline();}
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
