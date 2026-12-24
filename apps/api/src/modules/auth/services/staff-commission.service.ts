import {BadRequestException,ConflictException,ForbiddenException,Injectable,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {parsePolicyAction,parseCommissionPolicy,confirmsSave} from "./staff-commission-contract";
const unavailable=()=>new ServiceUnavailableException("Local commission policy unavailable");
@Injectable()
export class StaffCommissionService{
 constructor(private readonly db:DatabaseService){}
 async execute(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")throw unavailable();
  const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Staff session required");
  const action=parsePolicyAction(body);
  if(!action)throw new BadRequestException("Invalid commission policy");
  const expected=action.action==="SAVE"?action.expectedVersion:null;
  const percent=action.action==="SAVE"?action.platformPercent:null;
  const threshold=action.action==="SAVE"?action.withdrawalThreshold:null;
  const hash=createHash("sha256").update(token).digest("hex");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_staff.commission_policy(${hash}::text,${action.action}::text,${expected}::integer,${percent}::integer,${threshold}::integer)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Staff session required");
  if(row?.state==="FORBIDDEN")throw new ForbiddenException("Super-admin required");
  if(row?.state==="CONFLICT")throw new ConflictException("Policy changed; refresh");
  if(row?.state==="INVALID")throw new BadRequestException("Invalid policy");
  const clean=row?.state==="OK"?parseCommissionPolicy(row.payload):null;
  if(!clean||!confirmsSave(clean,action))throw unavailable();
  return clean;
 }
}
