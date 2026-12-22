/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/local-listener/artist-drafts/route";
const site="http://127.0.0.1:3001", token=Buffer.alloc(32,7).toString("base64url");
const original={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const previous=globalThis.fetch,mock=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});mock.mockReset();globalThis.fetch=mock as typeof fetch;});
afterEach(()=>{
  globalThis.fetch=previous;
  for(const [k,v] of Object.entries(original))if(v===undefined)delete process.env[k];else process.env[k]=v;
});
const request=(value:object,extra:Record<string,string>={})=>new NextRequest(site+"/api/local-listener/artist-drafts",{
  method:"POST",headers:{Host:"127.0.0.1:3001",Origin:site,Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...extra},body:JSON.stringify(value),
});
test("approval is checked by the backend, with no private ID from the browser",async()=>{
  mock.mockResolvedValue(new Response("{}",{status:403}));
  expect((await POST(request({action:"LIST"}))).status).toBe(403);
  const [url,init]=mock.mock.calls[0]!;
  expect(url).toBe("http://127.0.0.1:4000/api/v1/auth/artist-drafts");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer "+token);
});
test("blocks self-approval and foreign origin before the backend",async()=>{
  expect((await POST(request({action:"APPROVE"}))).status).toBe(400);
  expect((await POST(request({action:"LIST"},{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
  expect(mock).not.toHaveBeenCalled();
});
