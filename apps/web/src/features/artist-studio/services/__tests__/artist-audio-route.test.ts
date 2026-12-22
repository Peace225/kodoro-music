/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/local-listener/draft-audio/route";
const site="http://127.0.0.1:3001",token=Buffer.alloc(32,7).toString("base64url");
const draftId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,upstream=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});upstream.mockReset();globalThis.fetch=upstream as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const [k,v] of Object.entries(old))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const wrapped=(query:string,body?:ArrayBuffer,headers:Record<string,string>={})=>new NextRequest(site+"/api/local-listener/draft-audio?draftId="+draftId+"&"+query,{
  method:"POST",headers:{Host:"127.0.0.1:3001",Origin:site,Cookie:"kodoro_local_listener_session="+token,...(body?{"Content-Type":"application/octet-stream"}:{}),...headers},
  body,
});
test("forwards bounded binary bytes and returns only draft metadata",async()=>{
  const stamp="2026-12-21T22:00:00Z",audio={format:"FLAC",sizeBytes:256,uploadedAt:stamp,rightsAttestedAt:stamp};
  upstream.mockResolvedValue(new Response(JSON.stringify({draftId,audio:{...audio,content:"private",sha256:"private"}})));
  const bytes=new Uint8Array(256).fill(7).buffer;
  const response=await POST(wrapped("action=ATTACH&rights=1",bytes));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({draftId,audio});
  const [url,init]=upstream.mock.calls[0]!;
  expect(url).toBe("http://127.0.0.1:4000/api/v1/auth/draft-audio?action=ATTACH&draftId="+draftId+"&rights=1");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer "+token);
  expect(new Uint8Array(init.body)).toEqual(new Uint8Array(bytes));
});
test("rejects no consent, wrong origin and oversize before relaying audio",async()=>{
  const bytes=new Uint8Array(256).buffer;
  expect((await POST(wrapped("action=ATTACH",bytes))).status).toBe(400);
  expect((await POST(wrapped("action=ATTACH&rights=1",bytes,{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
  expect((await POST(wrapped("action=ATTACH&rights=1",bytes,{"Content-Length":"25165825"}))).status).toBe(413);
  expect(upstream).not.toHaveBeenCalled();
});
