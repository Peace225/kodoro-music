/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/promotion/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url"),id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const backend=jest.fn(),native=globalThis.fetch;
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const post=(body:object,over:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff/promotion",{method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token,"Content-Type":"application/json",...over},body:JSON.stringify(body)});
test("staff-only sponsorship request rejects supplied price and caller identity",async()=>{
 const action={action:"SPONSOR_PREPARE",releaseId:id,reference:"QA reference"};
 expect((await POST(post(action,{Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await POST(post(action,{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(post({...action,amount:0}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({action:"SPONSOR_PREPARE",id,done:true,paymentEnabled:false,activationEnabled:false})));
 expect((await POST(post(action))).status).toBe(200);
 expect(backend.mock.calls[0][1].headers.Authorization).toBe("Bearer "+token);
});
