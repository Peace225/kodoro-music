/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/local-listener/history/route";

const origin = "http://127.0.0.1:3001";
const token = Buffer.alloc(32, 1).toString("base64url");
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const oldEnv = Object.fromEntries(["NODE_ENV","KODORO_LOCAL_PHONE_REGISTRATION","KODORO_LOCAL_SMS_PORT"].map(key => [key, process.env[key]]));
const oldFetch = globalThis.fetch;
const fake = jest.fn();
beforeEach(() => {
  Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});
  fake.mockReset();
  globalThis.fetch=fake as typeof fetch;
});
afterEach(() => {
  globalThis.fetch=oldFetch;
  for(const [key,value] of Object.entries(oldEnv)) { if(value===undefined) delete process.env[key]; else process.env[key]=value; }
});
const next = (value: object, headers?: Record<string,string>) => new NextRequest(origin+"/api/local-listener/history", {
  method:"POST", headers:{Host:"127.0.0.1:3001",Origin:origin,Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},
  body:JSON.stringify(value),
});
test("allows account history control without forwarding arbitrary identity",async()=>{
  fake.mockResolvedValue(new Response(JSON.stringify({enabled:false,revision:null,items:[],userId:"private"})));
  const response=await POST(next({action:"PREFERENCE",enabled:false}));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({enabled:false,revision:null,items:[]});
  const [url,request]=fake.mock.calls[0]!;
  expect(url).toBe("http://127.0.0.1:4000/api/v1/auth/history");
  expect(new Headers(request.headers).get("authorization")).toBe("Bearer "+token);
  expect(new Headers(request.headers).has("cookie")).toBe(false);
});
test("keeps playback writes closed, rejects cross-origin and requires the listener cookie",async()=>{
  expect((await POST(next({action:"RECORD",recordingId:id,revision:id}))).status).toBe(403);
  expect((await POST(next({action:"READ"},{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
  expect((await POST(next({action:"READ"},{Cookie:""}))).status).toBe(401);
  expect((await POST(next({action:"CLEAR",userId:id}))).status).toBe(400);
  expect(fake).not.toHaveBeenCalled();
});
