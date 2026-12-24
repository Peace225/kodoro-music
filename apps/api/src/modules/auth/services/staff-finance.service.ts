import {BadRequestException,ForbiddenException,Injectable,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {financeRead,parseFinanceSummary} from "./staff-finance-contract";
const unavailable=()=>new ServiceUnavailableException("Local finance unavailable");
@Injectable()
export class StaffFinanceService{
 constructor(private readonly db:DatabaseService){}
 async execute(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")throw unavailable();
  const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Staff session required");
  if(!financeRead(body))throw new BadRequestException("Read only");
  const hash=createHash("sha256").update(token).digest("hex");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_staff.finance_summary(${hash}::text)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Staff session required");
  if(row?.state==="FORBIDDEN")throw new ForbiddenException("Finance role required");
  const clean=row?.state==="OK"?parseFinanceSummary(row.payload):null;
  if(!clean)throw unavailable();
  return clean;
 }
}
