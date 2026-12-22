import {BadRequestException,ConflictException,ForbiddenException,Injectable,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash,randomBytes} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {staffKey,staffLabel,parseStaffLogin,parseStaffDashboard,parseStaffAction,parseStaffMember,parseTariffAction,parseStaffTariff} from "./local-staff-contract";
const unavailable=()=>new ServiceUnavailableException("Local staff access unavailable");
const hash=(v:string)=>createHash("sha256").update(v,"utf8").digest("hex");
const canonical=(v:unknown):v is string=>staffKey(v)&&Buffer.from(v,"base64url").toString("base64url")===v;
function localOnly(){if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")throw unavailable();}
function token(authorization:string|undefined){
 const value=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
 if(!canonical(value))throw new UnauthorizedException("Invalid staff session");
 return value;
}
type Row={state:string;payload:unknown};
@Injectable()
export class LocalStaffService{
 constructor(private readonly db:DatabaseService){}
 async login(body:unknown){
  localOnly();
  const action=parseStaffLogin(body);
  if(!action||!canonical(action.accessKey))throw new BadRequestException("Invalid staff access key");
  const secret=randomBytes(32).toString("base64url"),accessHash=hash(action.accessKey),sessionHash=hash(secret);
  let rows:Row[];
  try{rows=await this.db.getClient().$queryRaw<Row[]>`
    SELECT * FROM kodoro_staff.sign_in(${accessHash}::text,${sessionHash}::text)
   `;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid staff access key");
  const p=row?.payload;
  if(row?.state!=="OK"||!p||typeof p!=="object"||!("label" in p)||!staffLabel(p.label))throw unavailable();
  return {label:p.label,sessionToken:secret};
 }
 async dashboard(authorization:string|undefined){
  localOnly();const sessionHash=hash(token(authorization));
  let rows:Row[];
  try{rows=await this.db.getClient().$queryRaw<Row[]>`
   SELECT * FROM kodoro_staff.dashboard(${sessionHash}::text)
  `;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid staff session");
  const snapshot=row?.state==="OK"?parseStaffDashboard(row.payload):null;
  if(!snapshot)throw unavailable();
  return snapshot;
 }
 async manage(authorization:string|undefined,body:unknown){
  localOnly();const sessionHash=hash(token(authorization)),action=parseStaffAction(body);
  if(!action)throw new BadRequestException("Invalid staff operation");
  const secret=action.action==="CREATE"||action.action==="ROTATE"?randomBytes(32).toString("base64url"):null;
  let rows:Row[];
  try{rows=await this.db.getClient().$queryRaw<Row[]>`
    SELECT * FROM kodoro_staff.manage(${sessionHash}::text,${action.action}::text,${action.label}::text,${"role" in action?action.role:null}::text,${secret?hash(secret):null}::text)
  `;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid staff session");
  if(row?.state==="FORBIDDEN")throw new ForbiddenException("Staff role denied");
  if(row?.state==="INVALID")throw new BadRequestException("Invalid staff operation");
  if(row?.state==="CONFLICT")throw new ConflictException("Staff already exists or limit reached");
  const result=row?.state==="OK"?parseStaffMember(row.payload):null;
  if(!result||result.label!==action.label||result.role==="SUPER_ADMIN"||("role" in action&&result.role!==action.role)||(action.action==="DISABLE"&&result.enabled)||(secret&&!result.enabled))throw unavailable();
  return {member:result,...(secret?{accessKey:secret}:{})};
 }
 async updateTariff(authorization:string|undefined,body:unknown){
  localOnly();const sessionHash=hash(token(authorization)),action=parseTariffAction(body);
  if(!action)throw new BadRequestException("Invalid tariff operation");
  let rows:Row[];
  try{rows=await this.db.getClient().$queryRaw<Row[]>`SELECT * FROM kodoro_staff.update_service_tariff(${sessionHash}::text,${action.service}::text,${action.amount}::integer,${action.expectedRevision}::uuid)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  if(row?.state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid staff session");
  if(row?.state==="FORBIDDEN")throw new ForbiddenException("Staff role denied");
  if(row?.state==="INVALID")throw new BadRequestException("Invalid tariff operation");
  if(row?.state==="CONFLICT")throw new ConflictException("Tariff already changed");
  const tariff=row?.state==="OK"?parseStaffTariff(row.payload):null;
  if(!tariff||tariff.service!==action.service||tariff.amount!==action.amount)throw unavailable();
  return tariff;
 }
 async logout(authorization:string|undefined){
  localOnly();const sessionHash=hash(token(authorization));
  let rows:Array<{done:boolean}>;
  try{rows=await this.db.getClient().$queryRaw<Array<{done:boolean}>>`
   SELECT kodoro_staff.sign_out(${sessionHash}::text) AS done
  `;}catch{throw unavailable();}
  if(!Array.isArray(rows)||rows.length!==1||rows[0]?.done!==true)throw unavailable();
  return {done:true};
 }
}
