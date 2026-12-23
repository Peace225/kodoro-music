/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/official/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url"),id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const report={publisher:"KÖDÖRÖ MUSIC OFFICIEL",publicationEnabled:false,tracks:[]};
const headers={Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token};
const json=(body:object,over:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff/official",{method:"POST",headers:{...headers,"Content-Type":"application/json",...over},body:JSON.stringify(body)});
test("rejects listener and foreign origin, forged publisher and publish action",async()=>{
 expect((await POST(json({action:"LIST"},{Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await POST(json({action:"LIST"},{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(json({action:"LIST",publisher:"fake"}))).status).toBe(400);
 expect((await POST(json({action:"PUBLISH",trackId:id}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify(report)));
 expect(await (await POST(json({action:"LIST"}))).json()).toEqual(report);
});
test("preflight rejects disallowed audio without forwarding bytes",async()=>{
 backend.mockResolvedValueOnce(new Response("denied",{status:403}));
 const req=new NextRequest(origin+"/api/local-staff/official?trackId="+id,{method:"POST",headers:{...headers,"Content-Type":"application/octet-stream"},body:new Uint8Array(256)});
 expect((await POST(req)).status).toBe(403);
 expect(backend).toHaveBeenCalledTimes(1);
 expect(JSON.parse(backend.mock.calls[0][1].body)).toEqual({action:"UPLOAD_CHECK",trackId:id});
});
test("discard requires confirmation and only accepts the catalogue with the draft removed",async()=>{
 expect((await POST(json({action:"DISCARD",trackId:id}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 const action={action:"DISCARD",trackId:id,confirm:"SUPPRIMER-BROUILLON"};
 backend.mockResolvedValueOnce(new Response(JSON.stringify(report)));
 expect((await POST(json(action))).status).toBe(200);
 expect(JSON.parse(backend.mock.calls[0][1].body)).toEqual(action);
});
