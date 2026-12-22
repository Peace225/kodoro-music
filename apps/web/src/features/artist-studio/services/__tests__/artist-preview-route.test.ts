/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET,HEAD } from "@/app/api/local-listener/draft-preview/route";
const site="http://127.0.0.1:3001",token=Buffer.alloc(32,9).toString("base64url"),draftId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,remote=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});remote.mockReset();globalThis.fetch=remote as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const [k,v] of Object.entries(old))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const rq=(more:Record<string,string>={},method="GET")=>new NextRequest(site+"/api/local-listener/draft-preview?draftId="+draftId,{
  method,headers:{Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Sec-Fetch-Site":"same-origin",...more},
});
test("streams a byte range with private headers and no storage path",async()=>{
  remote.mockResolvedValue(new Response(new Uint8Array([1,2,3]),{status:206,headers:{"Content-Type":"audio/wav","Content-Length":"3","Content-Range":"bytes 2-4/512","X-Storage-Path":"/secret"}}));
  const response=await GET(rq({Range:"bytes=2-4"}));
  expect(response.status).toBe(206);
  expect(response.headers.get("Content-Range")).toBe("bytes 2-4/512");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("X-Storage-Path")).toBeNull();
  expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([1,2,3]);
  const [url,init]=remote.mock.calls[0]!;
  expect(url).toBe("http://127.0.0.1:4000/api/v1/auth/draft-preview?draftId="+draftId);
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer "+token);
  expect(new Headers(init.headers).get("range")).toBe("bytes=2-4");
});
test("blocks foreign embeddings, missing session and invalid multi-range",async()=>{
  expect((await GET(rq({"Sec-Fetch-Site":"same-site"}))).status).toBe(403);
  expect((await GET(rq({Cookie:""}))).status).toBe(401);
  expect((await GET(rq({Range:"bytes=0-1,4-9"}))).status).toBe(400);
  expect(remote).not.toHaveBeenCalled();
});
test("supports HEAD without bytes and forwards range unsatisfied safely",async()=>{
  remote.mockResolvedValueOnce(new Response(null,{headers:{"Content-Type":"audio/wav","Content-Length":"512"}}))
    .mockResolvedValueOnce(new Response(null,{status:416,headers:{"Content-Range":"bytes */512"}}));
  const head=await HEAD(rq({},"HEAD"));
  expect(head.status).toBe(200);
  expect(head.headers.get("Content-Length")).toBe("512");
  expect(await head.arrayBuffer()).toHaveProperty("byteLength",0);
  const unsatisfied=await GET(rq({Range:"bytes=600-900"}));
  expect(unsatisfied.status).toBe(416);
  expect(unsatisfied.headers.get("Content-Range")).toBe("bytes */512");
});
