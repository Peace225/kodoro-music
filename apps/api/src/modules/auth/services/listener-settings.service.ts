import { BadRequestException,ConflictException,HttpException,HttpStatus,Injectable,
  ServiceUnavailableException,UnauthorizedException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../database/database.service";
import { ListenerLanguageDto,ListenerDeletionRequestDto,ListenerDeletionConfirmDto } from "../dto/listener-settings.dto";
import { parseAuthDto } from "../dto/parse-auth-dto";
import { OtpCryptoService } from "./otp-crypto.service";
import { SmsDeliveryService } from "./sms-delivery.service";
import { ListenerAvatarStorageService } from "./listener-avatar-storage.service";

type DeletionRequestRow={result:string;phone_e164:string|null};
type DeletionResultRow={result:string;deleted_user_id:string|null;old_avatar_key:string|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

@Injectable()
export class ListenerSettingsService{
  constructor(private readonly database:DatabaseService,private readonly crypto:OtpCryptoService,
    private readonly sms:SmsDeliveryService,private readonly avatars:ListenerAvatarStorageService){}

  private hash(authorization:string|undefined):string{
    if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_EXPRESS_AUTH!=="1"||!this.sms.isConfigured())
      throw new ServiceUnavailableException("Listener settings unavailable");
    const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization)?.[1]:undefined;
    if(!token||Buffer.from(token,"base64url").toString("base64url")!==token)
      throw new UnauthorizedException("Invalid session");
    return createHash("sha256").update(token,"utf8").digest("hex");
  }

  private async one<T>(operation:()=>Promise<T[]>):Promise<T>{
    try{
      const rows=await operation(),row=rows[0];
      if(rows.length!==1||row===undefined||row===null)throw new Error("Unexpected database result");
      return row;
    }catch{throw new ServiceUnavailableException("Listener settings unavailable");}
  }

  private rejectState(state:unknown):never{
    if(state==="UNAUTHORIZED")throw new UnauthorizedException("Invalid session");
    if(state==="PROTECTED")throw new ConflictException("Account deletion unavailable for this account");
    if(state==="THROTTLED"||state==="LOCKED")
      throw new HttpException("Too many deletion verification attempts",HttpStatus.TOO_MANY_REQUESTS);
    if(state==="INVALID"||state==="EXPIRED")throw new BadRequestException("Invalid or expired deletion code");
    throw new ServiceUnavailableException("Listener settings unavailable");
  }

  async language(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization);
    const dto=await parseAuthDto(ListenerLanguageDto,input,["preferredLanguage"]);
    const row=await this.one(()=>this.database.getClient().$queryRaw<Array<{updated:boolean}>>`
      SELECT kodoro_auth.update_listener_language(${hash}::text,${dto.preferredLanguage}::text) AS updated
    `);
    if(row.updated===false)throw new UnauthorizedException("Invalid session");
    if(row.updated!==true)throw new ServiceUnavailableException("Listener settings unavailable");
    return {preferredLanguage:dto.preferredLanguage};
  }

  async revokeOthers(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization);
    if(typeof input!=="object"||input===null||Array.isArray(input)||Object.keys(input).length!==0)
      throw new BadRequestException("Unexpected session request");
    const row=await this.one(()=>this.database.getClient().$queryRaw<Array<{revoked:number|null}>>`
      SELECT kodoro_auth.revoke_other_listener_sessions(${hash}::text) AS revoked
    `);
    if(row.revoked===null)throw new UnauthorizedException("Invalid session");
    if(!Number.isSafeInteger(row.revoked)||row.revoked<0)throw new ServiceUnavailableException("Listener settings unavailable");
    return {revoked:row.revoked};
  }

  private async markDelivery(hash:string,challengeId:string,delivered:boolean):Promise<string>{
    const row=await this.one(()=>this.database.getClient().$queryRaw<Array<{state:string}>>`
      SELECT kodoro_auth.mark_listener_deletion_delivery(${hash}::text,${challengeId}::uuid,${delivered}::boolean) AS state
    `);
    if(typeof row.state!=="string")throw new ServiceUnavailableException("Listener settings unavailable");
    return row.state;
  }

  async requestDeletion(authorization:string|undefined,input:unknown,ip:string){
    const hash=this.hash(authorization);
    await parseAuthDto(ListenerDeletionRequestDto,input,["confirmed"]);
    const challenge=this.crypto.createDeletionChallenge(),ipHash=this.crypto.hashIp(ip),startedAt=Date.now();
    const row=await this.one(()=>this.database.getClient().$queryRaw<DeletionRequestRow[]>`
      SELECT * FROM kodoro_auth.request_listener_deletion(${hash}::text,${challenge.challengeId}::uuid,
        ${challenge.codeHash}::text,${challenge.keyVersion}::integer,${ipHash}::text)
    `);
    if(row.result!=="PENDING")this.rejectState(row.result);
    // SQL derives the phone from the session. No destination is accepted
    // from the caller. This version permits fictional local QA numbers only.
    const phone=row.phone_e164;
    let delivered=false;
    try{
      if(typeof phone!=="string"||!/^\+999[0-9]{1,12}$/.test(phone))throw new Error("Unexpected phone");
      const remaining=Math.max(0,300-Math.ceil(Math.max(0,Date.now()-startedAt)/1000));
      if(remaining===0)throw new Error("Delivery window elapsed");
      await this.sms.sendDeletionCode({phoneE164:phone,code:challenge.code,expiresInSeconds:remaining});
      delivered=true;
    }catch{/* A failed delivery is recorded below; no raw code is returned. */}
    const state=await this.markDelivery(hash,challenge.challengeId,delivered);
    if(!delivered)throw new ServiceUnavailableException("Deletion code delivery unavailable");
    if(state!=="SENT")this.rejectState(state);
    const elapsed=Math.ceil(Math.max(0,Date.now()-startedAt)/1000);
    return {challengeId:challenge.challengeId,expiresInSeconds:Math.max(0,300-elapsed),
      resendAfterSeconds:Math.max(0,60-elapsed)};
  }

  async confirmDeletion(authorization:string|undefined,input:unknown){
    const hash=this.hash(authorization);
    const dto=await parseAuthDto(ListenerDeletionConfirmDto,input,["confirmed","challengeId","code"]);
    const candidate=this.crypto.hashDeletionCode(dto.challengeId,dto.code);
    const row=await this.one(()=>this.database.getClient().$queryRaw<DeletionResultRow[]>`
      SELECT * FROM kodoro_auth.confirm_listener_deletion(${hash}::text,${dto.challengeId}::uuid,
        ${candidate.codeHash}::text,${candidate.keyVersion}::integer)
    `);
    if(row.result!=="DELETED")this.rejectState(row.result);
    // The database transaction has succeeded. Avatar deletion is a separate
    // filesystem operation. Never report that it succeeded if it did not.
    let cleanupComplete=false;
    if(typeof row.deleted_user_id==="string"&&uuid.test(row.deleted_user_id)
      &&(row.old_avatar_key===null||typeof row.old_avatar_key==="string")){
      try{cleanupComplete=await this.avatars.purgeDeletedAccount(row.deleted_user_id,row.old_avatar_key);}
      catch{/* No filesystem path, account identifiers or exception details in HTTP. */}
    }
    return {deleted:true as const,avatarCleanupPending:!cleanupComplete};
  }
}
