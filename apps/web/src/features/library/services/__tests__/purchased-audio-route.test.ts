/** @jest-environment node */
import {NextRequest} from "next/server";
import {GET,HEAD} from "@/app/api/local-listener/purchased-audio/route";
import {GET as tracks} from "@/app/api/local-listener/purchased-tracks/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,5).toString("base64url"),id="11111111-1111-4111-8111-111111111111",rec="22222222-2222-4222-8222-222222222222";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const req=(over:Record<string,string>={},list=false)=>new NextRequest(origin+"/api/local-listener/"+(list?"purchased-tracks?purchaseId="+id:"purchased-audio?purchaseId="+id+"&recordingId="+rec),{headers:{Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"sec-fetch-site":"same-origin",...over}});
test("only listener cookie, same origin and single ranges are accepted",async()=>{
 expect((await GET(req({Cookie:"kodoro_local_staff_session="+token}))).status).toBe(401);
 expect((await GET(req({"sec-fetch-site":"cross-site"}))).status).toBe(403);
 expect((await GET(req({Range:"bytes=0-1,3-4"}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("streams exact bytes with private no-store headers, forwards no browser cookie",async()=>{
 backend.mockResolvedValueOnce(new Response(new Uint8Array(4),{status:206,headers:{"Content-Type":"audio/wav","Content-Length":"4","Content-Range":"bytes 0-3/256"}}));
 const result=await GET(req({Range:"bytes=0-3"}));expect(result.status).toBe(206);expect(result.headers.get("cache-control")).toBe("private, no-store");
 expect(backend.mock.calls[0][1].headers.get("Authorization")).toEqual("Bearer "+token);
 expect(backend.mock.calls[0][1].headers.get("Cookie")).toBeNull();
 expect((await result.arrayBuffer()).byteLength).toBe(4);
 backend.mockResolvedValueOnce(new Response(null,{status:200,headers:{"Content-Type":"audio/wav","Content-Length":"256"}}));
 expect((await HEAD(req())).status).toBe(200);
});
test("track list validates purchase identity and strips raw fields",async()=>{
 backend.mockResolvedValueOnce(Response.json({purchaseId:id,simulation:true,items:[{recordingId:rec,title:"Test",trackNumber:1,durationSeconds:3,source:"secret"}]}));
 const result=await tracks(req({},true));expect(result.status).toBe(200);expect((await result.json()).items[0].source).toBeUndefined();
 backend.mockResolvedValueOnce(Response.json({purchaseId:rec,simulation:true,items:[]}));
 expect((await tracks(req({},true))).status).toBe(502);
});
