/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/local-listener/artist-access/route";
const site="http://127.0.0.1:3001", token=Buffer.alloc(32,4).toString("base64url");
const old = { NODE_ENV:process.env.NODE_ENV, KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION, KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT };
const previousFetch=globalThis.fetch, api=jest.fn();
beforeEach(()=>{
  Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});
  api.mockReset();globalThis.fetch=api as typeof fetch;
});
afterEach(()=>{
  globalThis.fetch=previousFetch;
  for(const [key,value] of Object.entries(old)) {if(value===undefined) delete process.env[key]; else process.env[key]=value;}
});
const request=(body:object,headers:Record<string,string>={})=>new NextRequest(site+"/api/local-listener/artist-access",{
  method:"POST",
  headers:{Host:"127.0.0.1:3001",Origin:site,Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},
  body:JSON.stringify(body),
});
test("forwards authenticated requests only to the fixed artist-access backend",async()=>{
  const application={stageName:"Artiste QA",countryCode:"CF",status:"PENDING",submittedAt:"2026-12-21T22:00:00Z"};
  api.mockResolvedValue(new Response(JSON.stringify({application:{...application,userId:"private",role:"ARTIST"}})));
  const response=await POST(request({action:"SUBMIT",stageName:" Artiste QA ",countryCode:"cf"}));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({application});
  expect(api.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/artist-access");
  const config=api.mock.calls[0]?.[1] as RequestInit;
  expect(JSON.parse(config.body as string)).toEqual({action:"SUBMIT",stageName:"Artiste QA",countryCode:"CF"});
  expect(new Headers(config.headers).get("authorization")).toBe("Bearer "+token);
});
test("refuses an injected privilege, an external Origin and a missing cookie",async()=>{
  expect((await POST(request({action:"SUBMIT",stageName:"Artiste",countryCode:"CF",role:"ADMIN"}))).status).toBe(400);
  expect((await POST(request({action:"READ"},{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
  expect((await POST(request({action:"READ"},{Cookie:""}))).status).toBe(401);
  expect(api).not.toHaveBeenCalled();
});
