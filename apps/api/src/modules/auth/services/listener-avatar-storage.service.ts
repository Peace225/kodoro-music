import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { isAbsolute,join } from "node:path";
import { lstat,mkdir,readFile,readdir,rmdir,unlink,writeFile } from "node:fs/promises";
import sharp = require("sharp");

export const MAX_AVATAR_BYTES=3*1024*1024;
const maxStoredBytes=1024*1024;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const objectKey=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;
export interface AvatarUpload { buffer?:Buffer; size?:number; mimetype?:string }

@Injectable()
export class ListenerAvatarStorageService {
  private root():string {
    const root=process.env.KODORO_LOCAL_AVATAR_DIR??join(homedir(),".kodoro-local-avatars");
    if (!isAbsolute(root)) throw new ServiceUnavailableException("Avatar storage unavailable");
    return root;
  }
  private async directory(userId:string):Promise<string>{
    if(!uuid.test(userId))throw new ServiceUnavailableException("Avatar storage unavailable");
    const root=this.root();
    await mkdir(root,{recursive:true,mode:0o700});
    const rootStat=await lstat(root);
    if(!rootStat.isDirectory()||rootStat.isSymbolicLink()||(rootStat.mode&0o077)!==0)throw new Error("Unsafe avatar root");
    const dir=join(root,userId);
    await mkdir(dir,{recursive:true,mode:0o700});
    const stat=await lstat(dir);
    if(!stat.isDirectory()||stat.isSymbolicLink()||(stat.mode&0o077)!==0)throw new Error("Unsafe avatar directory");
    return dir;
  }
  isOwnedKey(userId:string,key:string):boolean{
    return objectKey.test(key)&&key.startsWith(userId+"/");
  }
  async normalize(file:AvatarUpload|undefined):Promise<Buffer>{
    if(!file||!Buffer.isBuffer(file.buffer)||file.buffer.length===0||file.buffer.length>MAX_AVATAR_BYTES
      ||file.size!==file.buffer.length||!["image/jpeg","image/png","image/webp"].includes(file.mimetype??"")){
      throw new BadRequestException("Invalid avatar: JPEG, PNG or WebP, maximum 3 MB");
    }
    try{
      const image=sharp(file.buffer,{failOn:"error",limitInputPixels:16_000_000,animated:false});
      const meta=await image.metadata();
      const expected:Record<string,string>={"image/jpeg":"jpeg","image/png":"png","image/webp":"webp"};
      if(!meta.format||meta.format!==expected[file.mimetype??""]||!meta.width||!meta.height
        ||meta.width*meta.height>16_000_000||(meta.pages??1)>1)throw new Error("Invalid image");
      // Decode pixels, apply EXIF orientation, crop and re-encode. No original
      // filename, metadata, SVG, animation or arbitrary payload is stored.
      const result=await image.rotate().resize(512,512,{fit:"cover",position:"centre"})
        .webp({quality:82}).toBuffer();
      if(result.length===0||result.length>maxStoredBytes)throw new Error("Image output invalid");
      return result;
    }catch{
      throw new BadRequestException("Invalid or unsupported avatar image");
    }
  }
  async save(userId:string,bytes:Buffer):Promise<string>{
    try{
      const dir=await this.directory(userId);
      const name=randomUUID()+".webp";
      await writeFile(join(dir,name),bytes,{flag:"wx",mode:0o600});
      return userId+"/"+name;
    }catch{throw new ServiceUnavailableException("Avatar storage unavailable");}
  }
  async read(userId:string,key:string):Promise<Buffer>{
    if(!this.isOwnedKey(userId,key))throw new NotFoundException("Avatar unavailable");
    try{
      const dir=await this.directory(userId);
      const path=join(dir,key.split("/")[1]!);
      const stat=await lstat(path);
      if(!stat.isFile()||stat.isSymbolicLink()||stat.size>maxStoredBytes)throw new Error("Unsafe avatar");
      return await readFile(path);
    }catch{throw new NotFoundException("Avatar unavailable");}
  }
  // Called only after the database confirms deletion. Clean current and
  // orphaned managed images for this exact UUID. Never recurse through
  // unmanaged files or follow symlinks. Report incomplete cleanup explicitly.
  async purgeDeletedAccount(userId:string,oldKey:string|null):Promise<boolean>{
    if(!uuid.test(userId)||(oldKey!==null&&!this.isOwnedKey(userId,oldKey)))return false;
    const missing=(e:unknown)=>typeof e==="object"&&e!==null&&(e as NodeJS.ErrnoException).code==="ENOENT";
    const safeDirectory=async(p:string)=>{
      const st=await lstat(p);
      if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)throw new Error("Unsafe avatar directory");
    };
    let root:string;
    try{root=this.root();}catch{return false;}
    const dir=join(root,userId);
    try{await safeDirectory(root);await safeDirectory(dir);}
    catch(e){return missing(e);}
    let names:string[];
    try{names=await readdir(dir);}catch(e){return missing(e);}
    let complete=true;
    for(const name of names){
      if(!this.isOwnedKey(userId,userId+"/"+name)){complete=false;continue;}
      const p=join(dir,name);
      try{
        const st=await lstat(p);
        if(!st.isFile()||st.isSymbolicLink()){complete=false;continue;}
        await unlink(p);
      }catch(e){if(!missing(e))complete=false;}
    }
    // rmdir is deliberately non-recursive: a concurrent/unmanaged file is
    // never deleted blindly, and the caller sees that cleanup is pending.
    try{await rmdir(dir);}catch(e){if(!missing(e))complete=false;}
    return complete;
  }
  async remove(userId:string,key:string|null):Promise<void>{
    if(!key||!this.isOwnedKey(userId,key))return;
    try{
      const dir=await this.directory(userId);
      const path=join(dir,key.split("/")[1]!);
      const stat=await lstat(path);
      if(stat.isFile()&&!stat.isSymbolicLink())await unlink(path);
    }catch{
      // A failed cleanup is non-fatal; never delete another account's object.
    }
  }
}
