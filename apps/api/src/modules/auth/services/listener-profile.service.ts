import {
  BadRequestException,ConflictException,Injectable,NotFoundException,
  ServiceUnavailableException,UnauthorizedException
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { isUniqueViolation } from "../../../database/utils/postgres-error";
import { UpdateListenerProfileDto } from "../dto/listener-profile.dto";
import { parseAuthDto } from "../dto/parse-auth-dto";
import { SmsDeliveryService } from "./sms-delivery.service";
import { ListenerAvatarStorageService,type AvatarUpload } from "./listener-avatar-storage.service";

type ProfileRow={user_id:string;username:string;display_name:string|null;country_code:string|null;
  biography:string|null;avatar_key:string|null;phone_e164:string;preferred_language:string;is_public:boolean};
type AvatarChange={old_avatar_key:string|null;new_avatar_key:string|null};

function hashBearer(authorization:string|undefined):string{
  const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
  if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)throw new UnauthorizedException("Invalid session");
  return createHash("sha256").update(token,"utf8").digest("hex");
}
function invalidParameter(error:unknown):boolean{
  const pending:unknown[]=[error],seen=new Set<object>(),states=new Set<string>();
  let inspected=0;
  while(pending.length&&inspected++<24){
    const value=pending.pop();
    if(typeof value!=="object"||value===null||seen.has(value))continue;
    seen.add(value);
    const object=value as Record<string,unknown>;
    for(const k of ["code","originalCode","sqlState","sqlstate"]){
      const field=object[k];
      if(typeof field==="string"&&/^[A-Z0-9]{5}$/.test(field)&&field!=="P2010"&&field!=="P2002")states.add(field);
    }
    for(const k of ["meta","cause","driverAdapterError","originalError","error"])pending.push(object[k]);
  }
  return states.size===1&&states.has("22023");
}

@Injectable()
export class ListenerProfileService{
  constructor(private readonly database:DatabaseService,private readonly sms:SmsDeliveryService,
    private readonly avatars:ListenerAvatarStorageService){}

  private assertLocal(){
    if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())
      throw new ServiceUnavailableException("Listener profile unavailable");
  }
  private hash(authorization:string|undefined):string{
    this.assertLocal();return hashBearer(authorization);
  }
  private async row(hash:string):Promise<ProfileRow>{
    let rows:ProfileRow[];
    try{
      rows=await this.database.getClient().$queryRaw<ProfileRow[]>`
        SELECT * FROM kodoro_auth.read_listener_self_profile(${hash}::text)
      `;
    }catch{throw new ServiceUnavailableException("Listener profile unavailable");}
    if(rows.length===0)throw new UnauthorizedException("Invalid session");
    const row=rows[0];
    if(rows.length!==1||!row||typeof row.user_id!=="string"||typeof row.username!=="string"
      ||typeof row.phone_e164!=="string"||typeof row.is_public!=="boolean"
      ||typeof row.preferred_language!=="string"
      ||[row.display_name,row.country_code,row.biography,row.avatar_key].some(v=>v!==null&&typeof v!=="string"))
      throw new ServiceUnavailableException("Listener profile unavailable");
    return row;
  }
  private publicProfile(row:ProfileRow){
    return {userId:row.user_id,username:row.username,displayName:row.display_name,countryCode:row.country_code,
      biography:row.biography,phoneE164:row.phone_e164,preferredLanguage:row.preferred_language,isPublic:row.is_public,
      hasAvatar:typeof row.avatar_key==="string"&&this.avatars.isOwnedKey(row.user_id,row.avatar_key)};
  }
  async read(authorization:string|undefined){
    return this.publicProfile(await this.row(this.hash(authorization)));
  }
  async update(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization);
    const dto=await parseAuthDto(UpdateListenerProfileDto,input,["username","displayName","countryCode","biography"]);
    let rows:Array<{updated:boolean}>;
    try{
      rows=await this.database.getClient().$queryRaw<Array<{updated:boolean}>>`
        SELECT kodoro_auth.update_listener_self_profile(${hash}::text,${dto.username}::text,
          ${dto.displayName}::text,${dto.countryCode}::text,${dto.biography}::text) AS updated
      `;
    }catch(error:unknown){
      if(isUniqueViolation(error))throw new ConflictException("Username unavailable");
      if(invalidParameter(error))throw new BadRequestException("Invalid profile data");
      throw new ServiceUnavailableException("Listener profile unavailable");
    }
    if(rows.length!==1||typeof rows[0]?.updated!=="boolean")throw new ServiceUnavailableException("Listener profile unavailable");
    if(!rows[0].updated)throw new UnauthorizedException("Invalid session");
    return this.publicProfile(await this.row(hash));
  }
  private async setAvatar(hash:string,key:string|null):Promise<AvatarChange|undefined>{
    try{
      const rows=await this.database.getClient().$queryRaw<AvatarChange[]>`
        SELECT * FROM kodoro_auth.set_listener_self_avatar(${hash}::text,${key}::text)
      `;
      if(rows.length===0)return undefined;
      if(rows.length!==1||!rows[0]||rows[0].new_avatar_key!==key)throw new Error("Unexpected avatar result");
      return rows[0];
    }catch{
      // An infrastructure failure can be ambiguous after commit. Keep a newly
      // written object rather than risk deleting one now referenced by the DB.
      throw new ServiceUnavailableException("Avatar update unavailable");
    }
  }
  async upload(authorization:string|undefined,file:AvatarUpload|undefined){
    const hash=this.hash(authorization);
    const row=await this.row(hash);
    const bytes=await this.avatars.normalize(file);
    const key=await this.avatars.save(row.user_id,bytes);
    const change=await this.setAvatar(hash,key);
    if(!change){
      await this.avatars.remove(row.user_id,key);
      throw new UnauthorizedException("Invalid session");
    }
    if(change.old_avatar_key!==key)await this.avatars.remove(row.user_id,change.old_avatar_key);
    return this.publicProfile(await this.row(hash));
  }
  async remove(authorization:string|undefined){
    const hash=this.hash(authorization);
    const row=await this.row(hash);
    const change=await this.setAvatar(hash,null);
    if(!change)throw new UnauthorizedException("Invalid session");
    await this.avatars.remove(row.user_id,change.old_avatar_key);
    return this.publicProfile(await this.row(hash));
  }
  async avatar(authorization:string|undefined):Promise<Buffer>{
    const row=await this.row(this.hash(authorization));
    if(!row.avatar_key)throw new NotFoundException("Avatar unavailable");
    return this.avatars.read(row.user_id,row.avatar_key);
  }
}
