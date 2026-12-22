import { NextRequest,NextResponse } from "next/server";
const MAX_OFFICIAL_AUDIO=500000;
import {mappedStatus} from "../../local-listener/profile/_shared";
import {getLocalCatalogBase} from "../_gateway";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const TYPES=new Set(["audio/mpeg"]);

function profileFailure(status:number){return NextResponse.json({error:"Public excerpt unavailable"},{status,headers:{"Cache-Control":"no-store","Cross-Origin-Resource-Policy":"same-origin","X-Content-Type-Options":"nosniff"}});}
async function serve(request:NextRequest,head:boolean){
  const base=getLocalCatalogBase({NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_CATALOG:process.env.KODORO_LOCAL_CATALOG,KODORO_LOCAL_CATALOG_PORT:process.env.KODORO_LOCAL_CATALOG_PORT});
  if(!base)return profileFailure(404);
  const u=request.nextUrl,port=Number(u.port),host=request.headers.get("host"),origin=request.headers.get("origin");
  if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||!Number.isInteger(port)||port<1024||port>65535||
    ![`127.0.0.1:${port}`,`localhost:${port}`].includes(host??"")||(origin!==null&&origin!=="http://"+host))return profileFailure(403);
  const site=request.headers.get("sec-fetch-site");
  if(site!==null&&site!=="same-origin")return profileFailure(403);
  const entries=[...request.nextUrl.searchParams.entries()],recordingId=request.nextUrl.searchParams.get("recordingId");
  const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
  if(entries.length!==1||!id(recordingId))return profileFailure(400);
  const range=request.headers.get("range");
  if(!head&&range!==null&&!/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/.test(range))return profileFailure(400);
  const headers=new Headers();
  if(!head&&range!==null)headers.set("Range",range);
  let upstream:Response;
  try{
    upstream=await fetch(new URL("../auth/local-public-preview?"+new URLSearchParams({recordingId}).toString(),base),{
      method:head?"HEAD":"GET",headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000),
    });
  }catch{return profileFailure(503);}
  const outbound=new Headers({
    "Cache-Control":"private, no-store","Cross-Origin-Resource-Policy":"same-origin",
    "X-Content-Type-Options":"nosniff","Accept-Ranges":"bytes",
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
