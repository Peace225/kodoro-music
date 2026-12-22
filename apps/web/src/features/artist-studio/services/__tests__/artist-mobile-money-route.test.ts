/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/artist-mobile-money/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,4).toString("base64url");
const input={action:"SAVE",provider:"ORANGE_MONEY_RCA",phoneE164:"+23600001234",ownerAttested:true,expectedVersion:null};
const saved={status:"UNVERIFIED",version:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",provider:"ORANGE_MONEY_RCA",maskedPhone:"+236****1234",currency:"XAF",verificationEnabled:false,payoutEnabled:false};
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const request=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/artist-mobile-money",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},body:JSON.stringify(body),
});
test("rejects foreign origins, missing session, extra fields and verification actions",async()=>{
 expect((await POST(request(input,{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(request(input,{Cookie:""}))).status).toBe(401);
 expect((await POST(request({...input,userId:saved.version}))).status).toBe(400);
 expect((await POST(request({action:"VERIFY"}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("returns only masked details and never a verified response",async()=>{
 backend.mockResolvedValueOnce(new Response(JSON.stringify({...saved,phoneE164:input.phoneE164,owner:saved.version})))
  .mockResolvedValueOnce(new Response(JSON.stringify({...saved,payoutEnabled:true})));
 const res=await POST(request(input));
 expect(res.status).toBe(200);
 expect(res.headers.get("cache-control")).toBe("no-store");
 expect(await res.json()).toEqual(saved);
 expect((await POST(request(input))).status).toBe(502);
});
