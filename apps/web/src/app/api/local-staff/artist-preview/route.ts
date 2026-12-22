import { NextRequest,NextResponse } from "next/server";
import { MAX_OFFICIAL_AUDIO } from "../../../../features/admin/services/official-catalog-contract";
import { mappedStatus } from "../../local-listener/profile/_shared";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const TYPES=new Set(["audio/wav","audio/flac","audio/mpeg"]);

function profileFailure(status:number){return NextResponse.json({error:"Private official preview unavailable"},{status,headers:{"Cache-Control":"no-store","Cross-Origin-Resource-Policy":"same-origin","X-Content-Type-Options":"nosniff"}});}
function profileContext(request:NextRequest,_mutation:boolean){
 if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")return {ok:false as const,response:profileFailure(404)};
 const u=request.nextUrl,port=Number(u.port),host=request.headers.get("host"),origin=request.headers.get("origin");
 if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||!Number.isInteger(port)||port<1024||port>65535||
  ![`127.0.0.1:${port}`,`localhost:${port}`].includes(host??"")||(origin!==null&&origin!=="http://"+host))return {ok:false as const,response:profileFailure(403)};
 const token=request.cookies.get("kodoro_local_staff_session")?.value;
 if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token)||Buffer.from(token,"base64url").toString("base64url")!==token)return {ok:false as const,response:profileFailure(401)};
 const apiPort=Number(process.env.KODORO_LOCAL_SMS_PORT??"4000");
 if(!Number.isInteger(apiPort)||apiPort<1024||apiPort>65535)return {ok:false as const,response:profileFailure(503)};
 return {ok:true as const,base:`http://127.0.0.1:${apiPort}/api/v1/auth/local-staff`,authorization:"Bearer "+token};
}
async function serve(request:NextRequest,head:boolean){
  const ctx=profileContext(request,false);
  if(!ctx.ok)return ctx.response;
  const site=request.headers.get("sec-fetch-site");
  if(site!==null&&site!=="same-origin")return profileFailure(403);
  const entries=[...request.nextUrl.searchParams.entries()],submissionId=request.nextUrl.searchParams.get("submissionId"),draftId=request.nextUrl.searchParams.get("draftId");
  const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
  if(entries.length!==2||!id(submissionId)||!id(draftId))return profileFailure(400);
  const range=request.headers.get("range");
  if(!head&&range!==null&&!/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/.test(range))return profileFailure(400);
  const headers=new Headers({Authorization:ctx.authorization});
  if(!head&&range!==null)headers.set("Range",range);
  let upstream:Response;
  try{
    upstream=await fetch(ctx.base+"/artist-preview?"+new URLSearchParams({submissionId,draftId}).toString(),{
      method:head?"HEAD":"GET",headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000),
    });
  }catch{return profileFailure(503);}
  const outbound=new Headers({
    "Cache-Control":"private, no-store","Cross-Origin-Resource-Policy":"same-origin",
    "X-Content-Type-Options":"nosniff","Vary":"Cookie","Accept-Ranges":"bytes",
  });
  const remoteRange=upstream.headers.get("content-range");
  if(upstream.status===416&&remoteRange&&/^bytes \*\/\d{1,8}$/.test(remoteRange)){
    outbound.set("Content-Range",remoteRange);
    return new NextResponse(null,{status:416,headers:outbound});
  }
  if(!upstream.ok)return profileFailure(mappedStatus(upstream.status));
  const type=upstream.headers.get("content-type"),rawLength=upstream.headers.get("content-length");
  const length=Number(rawLength);
  if(!type||!TYPES.has(type)||!rawLength||!/^\d{1,8}$/.test(rawLength)||length<1||length>MAX_OFFICIAL_AUDIO
      ||![200,206].includes(upstream.status)||(!head&&!upstream.body)){
    await upstream.body?.cancel().catch(()=>undefined);
    return profileFailure(502);
  }
  if(upstream.status===206){
    const match=remoteRange&&/^bytes (\d{1,8})-(\d{1,8})\/(\d{1,8})$/.exec(remoteRange);
    if(!match||Number(match[2])-Number(match[1])+1!==length||Number(match[2])>=Number(match[3])||Number(match[3])>MAX_OFFICIAL_AUDIO){
      await upstream.body?.cancel().catch(()=>undefined);
      return profileFailure(502);
    }
    outbound.set("Content-Range",remoteRange!);
  }
  outbound.set("Content-Type",type);
  outbound.set("Content-Length",rawLength);
  return new NextResponse(head?null:upstream.body,{status:upstream.status,headers:outbound});
}
export function GET(request:NextRequest){return serve(request,false);}
export function HEAD(request:NextRequest){return serve(request,true);}
