/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/artist-revenue/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,4).toString("base64url");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const request=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/artist-revenue",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},body:JSON.stringify(body),
});
test("only a local signed-in session may request a read",async()=>{
 expect((await POST(request({before:null},{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(request({before:null},{Cookie:""}))).status).toBe(401);
 expect((await POST(request({before:null,userId:"foreign"}))).status).toBe(400);
 expect((await POST(request({action:"PAYOUT",amount:5000}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("private statement is never cached and payout capability is rejected",async()=>{
 const report={currency:"XAF",pending:"0",available:"0",reversed:"0",threshold:5000,thresholdReached:false,payoutEnabled:false,items:[],nextCursor:null};
 backend.mockResolvedValueOnce(new Response(JSON.stringify({...report,providerAccount:"private"})))
  .mockResolvedValueOnce(new Response(JSON.stringify({...report,payoutEnabled:true})));
 const res=await POST(request({before:null}));expect(res.status).toBe(200);
 expect(res.headers.get("cache-control")).toBe("no-store");expect(await res.json()).toEqual(report);
 expect((await POST(request({before:null}))).status).toBe(502);
});
