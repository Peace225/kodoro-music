import {NextRequest} from "next/server";
import {BodyTooLarge,boundedBody,mappedStatus,profileContext,profileFailure,profileJson} from "../profile/_shared";
import {parsePurchasesRequest,parsePurchasesPage} from "../../../../features/library/services/listener-purchases-contract";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
  const ctx=profileContext(request,true);
  if(!ctx.ok) return ctx.response;
  if(request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/json") return profileFailure(400);
  let body:unknown;
  try { body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,512))); }
  catch(error){ return profileFailure(error instanceof BodyTooLarge?413:400); }
  const query=parsePurchasesRequest(body);
  if(!query) return profileFailure(400);
  let res:Response;
  try {
    res=await fetch(ctx.base+"/auth/purchases",{
      method:"POST",headers:{Authorization:ctx.authorization,Accept:"application/json","Content-Type":"application/json"},
      body:JSON.stringify(query),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000),
    });
  } catch { return profileFailure(503); }
  if(!res.ok) return profileFailure(mappedStatus(res.status));
  try{
    const page=parsePurchasesPage(await res.json());
    return page && (!query.before || !page.items.some(v=>v.id===query.before))?profileJson(page):profileFailure(502);
  } catch { return profileFailure(502); }
}
