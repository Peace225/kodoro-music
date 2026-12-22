import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,ServiceUnavailableException,UnauthorizedException} from "@nestjs/common";
import {createHash} from "node:crypto";
import {DatabaseService} from "../../../database/database.service";
import {parseLocalPublicationAction,parseLocalPublicationResponse} from "./local-publication-contract";
const unavailable=()=>new ServiceUnavailableException("Local local test publication unavailable");
@Injectable()
export class LocalPublicationService{
 constructor(private readonly db:DatabaseService){}
 async execute(auth:string|undefined,body:unknown){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")throw unavailable();
  const token=typeof auth==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(auth)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Staff session required");
  const input=parseLocalPublicationAction(body);if(!input)throw new BadRequestException("Invalid staff operation");
  const hash=createHash("sha256").update(token).digest("hex");
  let rows:{state:string;payload:unknown}[];
  try{rows=await this.db.getClient().$queryRaw<{state:string;payload:unknown}[]>`SELECT * FROM kodoro_staff.local_publication(${hash}::text,${JSON.stringify(input)}::jsonb)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;
  switch(row?.state){
   case "UNAUTHORIZED":throw new UnauthorizedException("Staff session required");
   case "FORBIDDEN":throw new ForbiddenException("Role denied");
   case "INVALID":throw new BadRequestException("Invalid staff operation");
   case "NOT_FOUND":throw new NotFoundException("Project outside scope or missing");
   case "CONFLICT":throw new ConflictException("Promotion state changed");
   case "OK":{const clean=parseLocalPublicationResponse(input,row.payload);if(clean)return clean;}
  }
  throw unavailable();
 }
}
