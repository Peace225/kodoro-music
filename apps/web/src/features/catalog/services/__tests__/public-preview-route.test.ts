/** @jest-environment node */
import {NextRequest} from "next/server";
import {GET,HEAD} from "@/app/api/local-catalog/preview/route";
const id="11111111-1111-4111-8111-111111111111",origin="http://127.0.0.1:3001";
const native=globalThis.fetch,backend=jest.fn();
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_CATALOG:process.env.KODORO_LOCAL_CATALOG};
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_CATALOG:"1"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const req=(over:Record<string,string>={})=>new NextRequest(origin+"/api/local-catalog/preview?recordingId="+id,{headers:{Host:"127.0.0.1:3001","sec-fetch-site":"same-origin",...over}});
test("anonymous same-origin excerpt requests forward no credentials",async()=>{
 backend.mockResolvedValueOnce(new Response(new Uint8Array(3),{status:206,headers:{"Content-Type":"audio/mpeg","Content-Length":"3","Content-Range":"bytes 0-2/256"}}));
 const res=await GET(req({Cookie:"secret",Range:"bytes=0-2"}));expect(res.status).toBe(206);
 expect(String(backend.mock.calls[0][0])).toContain("/api/v1/auth/local-public-preview?recordingId=");
 expect(backend.mock.calls[0][1].headers.get("Cookie")).toBeNull();
 expect(backend.mock.calls[0][1].headers.get("Authorization")).toBeNull();
 expect((await res.arrayBuffer()).byteLength).toBe(3);
});
test("cross origin and multipart denied; full audio format refused",async()=>{
 expect((await GET(req({"sec-fetch-site":"cross-site"}))).status).toBe(403);
 expect((await GET(req({Range:"bytes=0-2,5-7"}))).status).toBe(400);
 backend.mockResolvedValueOnce(new Response(null,{status:200,headers:{"Content-Type":"audio/wav","Content-Length":"256"}}));
 expect((await HEAD(req())).status).toBe(502);
});
