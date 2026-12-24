/** @jest-environment node */
import {NextRequest} from "next/server";
import {GET} from "@/app/api/local-catalog/offer/route";
const id="11111111-1111-4111-8111-111111111111";
const endpoint="http://127.0.0.1:3001/api/local-catalog/offer";
const offer={releaseId:id,available:true,amount:500,currency:"XAF",chargedAmount:0,simulation:true};
const saved={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_CATALOG:process.env.KODORO_LOCAL_CATALOG,KODORO_LOCAL_CATALOG_PORT:process.env.KODORO_LOCAL_CATALOG_PORT};
const savedFetch=global.fetch;
function req(q:string,headers:Record<string,string>={}){return new NextRequest(endpoint+"?"+q,{headers:{host:"127.0.0.1:3001",...headers}});}
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_CATALOG:"1",KODORO_LOCAL_CATALOG_PORT:"4000"});global.fetch=jest.fn().mockResolvedValue(Response.json(offer));});
afterEach(()=>{for(const[k,v]of Object.entries(saved)){if(v===undefined)delete process.env[k];else Object.assign(process.env,{[k]:v});}global.fetch=savedFetch;});
test("public local offer forwards no cookie or identity and only exact safe fields",async()=>{
 const result=await GET(req("releaseId="+id,{cookie:"session=private",authorization:"Bearer private"}));
 expect(await result.json()).toEqual(offer);
 expect(global.fetch).toHaveBeenCalledWith(new URL("http://127.0.0.1:4000/api/v1/auth/local-test-purchase/offer?releaseId="+id),expect.objectContaining({method:"GET",headers:{Accept:"application/json"},credentials:"omit"}));
});
test("rejects extra fields, duplicate ID and cross-origin before API",async()=>{
 expect((await GET(req("releaseId="+id+"&action=ACQUIRE"))).status).toBe(400);
 expect((await GET(req("releaseId="+id+"&releaseId="+id))).status).toBe(400);
 expect((await GET(req("releaseId="+id,{origin:"https://example.org"}))).status).toBe(403);
 expect(global.fetch).not.toHaveBeenCalled();
});
test("refuses malformed and nonzero-debit quote, and is disabled outside local mode",async()=>{
 jest.mocked(global.fetch).mockResolvedValueOnce(Response.json({...offer,productId:id}));
 expect((await GET(req("releaseId="+id))).status).toBe(502);
 jest.mocked(global.fetch).mockResolvedValueOnce(Response.json({...offer,chargedAmount:1}));
 expect((await GET(req("releaseId="+id))).status).toBe(502);
 Object.assign(process.env,{NODE_ENV:"production"});
 expect((await GET(req("releaseId="+id))).status).toBe(404);
});
