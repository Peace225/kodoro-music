/** @jest-environment node */
import {NextRequest} from "next/server";
import {GET,POST} from "@/app/api/local-staff/route";
const origin="http://127.0.0.1:3001",key=Buffer.alloc(32,2).toString("base64url"),token=Buffer.alloc(32,3).toString("base64url");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const post=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001","Content-Type":"application/json",...headers},body:JSON.stringify(body),
});
const get=(cookie:string)=>new NextRequest(origin+"/api/local-staff",{headers:{Host:"127.0.0.1:3001",Cookie:cookie}});
test("rejects listener cookie and cross-origin login; does not expose a session token",async()=>{
 expect((await GET(get("kodoro_local_listener_session="+token))).status).toBe(401);
 expect((await POST(post({action:"LOGIN",accessKey:key},{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({label:"qa-staff",sessionToken:token})));
 const response=await POST(post({action:"LOGIN",accessKey:key}));expect(response.status).toBe(200);
 expect(await response.json()).toEqual({label:"qa-staff"});
 expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
 expect(response.headers.get("set-cookie")).toMatch(/SameSite=strict/i);
 expect(response.cookies.get("kodoro_local_staff_session")?.value).toBe(token);
 expect(response.headers.get("cache-control")).toBe("no-store");
});
test("logout uses separate cookie, and staff flags are required",async()=>{
 backend.mockResolvedValueOnce(new Response(JSON.stringify({done:true})));
 const res=await POST(post({action:"LOGOUT"},{Cookie:"kodoro_local_staff_session="+token}));
 expect(res.status).toBe(200);expect(res.cookies.get("kodoro_local_staff_session")?.value).toBe("");
 Object.assign(process.env,{KODORO_LOCAL_STAFF:"0"});
 expect((await GET(get("kodoro_local_staff_session="+token))).status).toBe(404);
});
test("management keeps the staff token server side and rejects forged roles",async()=>{
 expect((await POST(post({action:"CREATE",label:"studio-audio",role:"SUPER_ADMIN"},{Cookie:"kodoro_local_staff_session="+token}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({member:{label:"studio-audio",role:"AUDIO_MANAGER",enabled:true},accessKey:key})));
 const res=await POST(post({action:"CREATE",label:"studio-audio",role:"AUDIO_MANAGER"},{Cookie:"kodoro_local_staff_session="+token}));
 expect(res.status).toBe(200);
 expect(backend.mock.calls[0][1].headers.Authorization).toBe("Bearer "+token);
 expect(await res.json()).toEqual({member:{label:"studio-audio",role:"AUDIO_MANAGER",enabled:true},accessKey:key});
 expect(res.headers.get("cache-control")).toBe("no-store");
});
test("tariff updates carry the staff cookie and no invented authority",async()=>{
 const update={action:"UPDATE_TARIFF",service:"BOOST_7D",amount:1200,expectedRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"};
 expect((await POST(post({...update,role:"SUPER_ADMIN"},{Cookie:"kodoro_local_staff_session="+token}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({service:"BOOST_7D",amount:1200,days:7,revision:"dddddddd-dddd-4ddd-8ddd-dddddddddddd"})));
 const result=await POST(post(update,{Cookie:"kodoro_local_staff_session="+token}));
 expect(result.status).toBe(200);expect(backend.mock.calls[0][1].headers.Authorization).toEqual("Bearer "+token);
});
