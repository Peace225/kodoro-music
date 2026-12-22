/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/accounts/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url"),id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const backend=jest.fn(),native=globalThis.fetch;
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const post=(body:object,over:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff/accounts",{method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token,"Content-Type":"application/json",...over},body:JSON.stringify(body)});
test("staff-only origin/token; no deletion or supplied staff identity",async()=>{
 const input={action:"LIST_ARTISTS",query:"",offset:0};
 expect((await POST(post(input,{Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await POST(post(input,{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(post({action:"DELETE_USER",userId:id,reason:"OTHER_REVIEW"}))).status).toBe(400);
 expect((await POST(post({...input,staffId:id}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({kind:"LIST_ARTISTS",offset:0,hasMore:false,items:[]})));
 expect((await POST(post(input))).status).toBe(200);
 expect(backend.mock.calls[0][1].headers.Authorization).toBe("Bearer "+token);
});
