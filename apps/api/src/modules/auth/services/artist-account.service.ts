import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {SmsDeliveryService} from "./sms-delivery.service";
import {parseArtistAccountRequest,parseArtistWorkspace} from "./artist-account-contract";

const offline=()=>new ServiceUnavailableException("Artist workspace unavailable");

@Injectable()
export class ArtistAccountService{
 constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService){}
 async execute(authorization:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())throw offline();
  const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
  const action=parseArtistAccountRequest(body);
  if(!action)throw new BadRequestException("Invalid workspace request");
  const hash=createHash("sha256").update(token,"utf8").digest("hex"),input=JSON.stringify(action);
  let rows:Array<{state:string;payload:unknown}>;
  try{
   rows=await this.database.getClient().$queryRaw<Array<{state:string;payload:unknown}>>`
      SELECT * FROM kodoro_auth.artist_account_workspace(${hash}::text,${input}::jsonb)
   `;
  }catch{throw offline();}
  if(!Array.isArray(rows)||rows.length!==1||!rows[0])throw offline();
  const [row]=rows;
  switch(row.state){
   case "UNAUTHORIZED":throw new UnauthorizedException("Invalid session");
   case "FORBIDDEN":throw new ForbiddenException("Artist approval required");
   case "INVALID":throw new BadRequestException("Invalid artist workspace request");
   case "NOT_FOUND":throw new NotFoundException("Release plan not found");
   case "LIMIT":throw new ConflictException("Release plan limit");
   case "OK":{const result=parseArtistWorkspace(row.payload);if(result)return result;throw offline();}
   default:throw offline();
  }
 }
}
