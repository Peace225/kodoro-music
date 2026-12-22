import {BadRequestException,Injectable,NotFoundException,ServiceUnavailableException} from "@nestjs/common";
import {DatabaseService} from "../../../database/database.service";
import {parsePreviewRange} from "./purchased-audio.service";
import {previewId} from "./public-preview-contract";
type PreviewRow={state:string;format:string|null;total:number|null;start_at:number|null;end_at:number|null;content:Uint8Array|null};
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const unavailable=()=>new ServiceUnavailableException("Public excerpt unavailable");
@Injectable()
export class LocalPublicPreviewService{
 constructor(private readonly database:DatabaseService){}
 async read(query:unknown,rangeHeader:string|undefined,head:boolean){
  if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1")throw unavailable();
  if(!query||typeof query!=="object"||Array.isArray(query)||Object.keys(query).length!==1||!Object.hasOwn(query,"recordingId"))throw new BadRequestException("Invalid recording");
  const {recordingId}=query as Record<string,unknown>;
  if(!previewId(recordingId))throw new BadRequestException("Invalid recording");
  const range=parsePreviewRange(rangeHeader,head);if(!range)throw new BadRequestException("Invalid range");
  let rows:PreviewRow[];
  try{rows=await this.database.getClient().$queryRaw<PreviewRow[]>`SELECT * FROM kodoro_staff.read_local_public_preview(${recordingId}::uuid,${range.mode}::text,${range.start}::integer,${range.end}::integer)`;}catch{throw unavailable();}
  const row=Array.isArray(rows)&&rows.length===1?rows[0]:undefined;if(!row)throw unavailable();
  if(row.state==="NOT_FOUND")throw new NotFoundException("Excerpt unavailable");
  if(row.state==="INVALID")throw new BadRequestException("Invalid range");
  if(!int(row.total,256,500000))throw unavailable();
  if(row.state==="RANGE_INVALID")return {kind:"range" as const,total:row.total};
  if(row.state!=="OK"||row.format!=="MP3"||!int(row.start_at,0,row.total-1)||!int(row.end_at,row.start_at,row.total-1))throw unavailable();
  const length=row.end_at-row.start_at+1;
  if(head?row.content!==null:!(row.content instanceof Uint8Array)||row.content.byteLength!==length)throw unavailable();
  return {kind:"audio" as const,total:row.total,start:row.start_at,end:row.end_at,length,partial:range.mode==="SLICE"||range.mode==="SUFFIX",type:"audio/mpeg",data:row.content};
 }
}
