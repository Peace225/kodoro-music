import {NextRequest} from "next/server";
import {getLocalCatalogBase} from "../_gateway";
import {parsePublicOfferQuery,parsePublicLocalOffer} from "../../../../features/library/services/local-test-purchase-contract";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
const failure=(status:number)=>Response.json({error:"Offer unavailable"},{status,headers});
async function readOffer(response:Response):Promise<unknown>{
 if(response.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json"||!response.body)throw Error();
 const reader=response.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
 let size=0,body="";
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();throw Error();}body+=decoder.decode(value,{stream:true});}
  return JSON.parse(body+decoder.decode()) as unknown;
 }finally{reader.releaseLock();}
}
export async function GET(request:NextRequest){
 const base=getLocalCatalogBase(process.env);
 if(!base)return failure(404);
 const u=request.nextUrl,port=Number(u.port),host=request.headers.get("host"),origin=request.headers.get("origin");
 if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname)||!Number.isInteger(port)||port<1024||port>65535||
    ![`127.0.0.1:${port}`,`localhost:${port}`].includes(host??"")||(origin!==null&&origin!=="http://"+host))return failure(403);
 const site=request.headers.get("sec-fetch-site");if(site!==null&&site!=="same-origin")return failure(403);
 const entries=[...u.searchParams.entries()];
 if(entries.length!==1)return failure(400);
 const query=parsePublicOfferQuery(Object.fromEntries(entries));if(!query)return failure(400);
 try{
  const upstream=await fetch(new URL("../auth/local-test-purchase/offer?"+new URLSearchParams(query),base),{
    method:"GET",headers:{Accept:"application/json"},credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)
  });
  if(!upstream.ok){await upstream.body?.cancel().catch(()=>undefined);return failure([400,404,429,503].includes(upstream.status)?upstream.status:502);}
  const offer=parsePublicLocalOffer(await readOffer(upstream),query.releaseId);
  return offer?Response.json(offer,{headers}):failure(502);
 }catch{return failure(503);}
}
