import { NextRequest,NextResponse } from "next/server";
import { MAX_AVATAR_BYTES,allowedAvatarMime } from "../../../../../features/auth/services/listener-profile-contract";
import { BodyTooLarge,boundedBody,mappedStatus,profileBackend,profileContext,profileFailure,sanitizedProfile } from "../_shared";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:NextRequest){
  const ctx=profileContext(request,false);
  if(!ctx.ok)return ctx.response;
  try{
    const response=await profileBackend(ctx,"/avatar",{method:"GET"});
    if(!response.ok)return profileFailure(mappedStatus(response.status));
    if(!response.headers.get("content-type")?.toLowerCase().startsWith("image/webp"))return profileFailure(502);
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength===0||bytes.byteLength>1024*1024)return profileFailure(502);
    return new NextResponse(bytes,{headers:{"Content-Type":"image/webp","Cache-Control":"no-store",
      "X-Content-Type-Options":"nosniff"}});
  }catch{return profileFailure(503);}
}
export async function POST(request:NextRequest){
  const ctx=profileContext(request,true);
  if(!ctx.ok)return ctx.response;
  let outbound:FormData;
  try{
    const type=request.headers.get("content-type");
    if(!type?.toLowerCase().startsWith("multipart/form-data;"))return profileFailure(400);
    const bytes=await boundedBody(request,MAX_AVATAR_BYTES+65536);
    const form=await new Request("http://127.0.0.1",{method:"POST",headers:{"Content-Type":type},body:bytes}).formData();
    const entries=Array.from(form.entries());
    if(entries.length!==1||entries[0]?.[0]!=="photo")return profileFailure(400);
    const file=form.get("photo");
    if(!file||typeof file==="string"||file.size===0||file.size>MAX_AVATAR_BYTES||!allowedAvatarMime(file.type))
      return profileFailure(file&&typeof file!=="string"&&file.size>MAX_AVATAR_BYTES?413:400);
    outbound=new FormData();
    outbound.set("photo",file,"avatar");
  }catch(error){return profileFailure(error instanceof BodyTooLarge?413:400);}
  try{
    return await sanitizedProfile(await profileBackend(ctx,"/avatar",{method:"POST",body:outbound}));
  }catch{return profileFailure(503);}
}
export async function DELETE(request:NextRequest){
  const ctx=profileContext(request,true);
  if(!ctx.ok)return ctx.response;
  try{return await sanitizedProfile(await profileBackend(ctx,"/avatar",{method:"DELETE"}));}
  catch{return profileFailure(503);}
}
