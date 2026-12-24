/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/commission/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const backend=jest.fn(),native=globalThis.fetch;
const first={version:1,platformPercent:20,artistPercent:80,withdrawalThreshold:5000,recordedAt:"2026-12-24T14:35:00.000Z",recordedBy:"Initialisation"};
const summary={currency:"XAF",mode:"LOCAL_PLANNING",paymentEnabled:false,payoutEnabled:false,history:[first]};
const action={action:"SAVE",expectedVersion:1,platformPercent:25,withdrawalThreshold:6000,confirmed:true};
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const post=(body:object,over:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff/commission",{method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token,"Content-Type":"application/json",...over},body:JSON.stringify(body)});
test("commission adapter enforces same origin and staff cookie",async()=>{
 expect((await POST(post(action,{Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await POST(post(action,{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(post({...action,actor:"admin"}))).status).toBe(400);
 expect((await POST(post({...action,confirmed:false}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify(summary)));
 expect((await POST(post({action:"READ"}))).status).toBe(200);
 backend.mockResolvedValueOnce(new Response(null,{status:403}));
 expect((await POST(post(action))).status).toBe(403);
 backend.mockResolvedValueOnce(new Response(null,{status:409}));
 expect((await POST(post(action))).status).toBe(409);
 backend.mockResolvedValueOnce(new Response(JSON.stringify(summary)));
 expect((await POST(post(action))).status).toBe(502);
});
