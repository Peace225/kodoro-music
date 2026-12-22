/** @jest-environment node */
import {NextRequest} from "next/server";
import {GET,HEAD} from "@/app/api/local-staff/official-preview/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,5).toString("base64url"),id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const req=(over:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff/official-preview?trackId="+id,{headers:{Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token,"sec-fetch-site":"same-origin",...over}});
test("private cookie and same-origin only, rejects multipart ranges",async()=>{
 expect((await GET(req({Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await GET(req({"sec-fetch-site":"cross-site"}))).status).toBe(403);
 expect((await GET(req({Range:"bytes=0-1,3-4"}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("streams a valid single range with no-store headers",async()=>{
 backend.mockResolvedValueOnce(new Response(new Uint8Array(4),{status:206,headers:{"Content-Type":"audio/wav","Content-Length":"4","Content-Range":"bytes 0-3/256"}}));
 const result=await GET(req({Range:"bytes=0-3"}));expect(result.status).toBe(206);expect(result.headers.get("cache-control")).toBe("private, no-store");
 expect(backend.mock.calls[0][1].headers.get("Authorization")).toEqual("Bearer "+token);
 expect((await result.arrayBuffer()).byteLength).toBe(4);
});
