/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/supervision/route";
import {parseSupervisionSummary} from "../staff-supervision-contract";
import {summary} from "./supervision-fixture";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url"),native=global.fetch,backend=jest.fn(),old={...process.env};
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});global.fetch=backend;backend.mockReset();});
afterEach(()=>{global.fetch=native;process.env=old;});
function post(body:object,cookie="kodoro_local_staff_session="+token,src=origin){return new NextRequest(origin+"/api/local-staff/supervision",{method:"POST",headers:{Origin:src,Host:"127.0.0.1:3001",Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify(body)});}
test("rejects mutations, staff injection, listener cookie and foreign origin",async()=>{
 expect((await POST(post({action:"WRITE"}))).status).toBe(400);
 expect((await POST(post({action:"READ",role:"SUPER_ADMIN"}))).status).toBe(400);
 expect((await POST(post({action:"READ"},"kodoro_local_listener_session="+token))).status).toBe(401);
 expect((await POST(post({action:"READ"},undefined,"http://other.example"))).status).toBe(403);
 expect(backend).not.toHaveBeenCalled();
});
test("binds staff session, strips unknown data and propagates forbidden",async()=>{
 backend.mockResolvedValueOnce(new Response(JSON.stringify({...summary,privateNotes:"secret",audit:[{...summary.audit[0],userId:"other"}]})));
 const response=await POST(post({action:"READ"}));expect(response.status).toBe(200);expect(await response.json()).toEqual(summary);
 expect(backend.mock.calls[0][1].headers.Authorization).toBe("Bearer "+token);
 backend.mockResolvedValueOnce(new Response(null,{status:403}));expect((await POST(post({action:"READ"}))).status).toBe(403);
});
test("requires coherent aggregate counts and zero real simulation charge",()=>{
 expect(parseSupervisionSummary(summary)).toEqual(summary);
 expect(parseSupervisionSummary({...summary,studio:{...summary.studio,passed:"5"}})).toBeNull();
 expect(parseSupervisionSummary({...summary,organization:{...summary.organization,total:"99"}})).toBeNull();
 expect(parseSupervisionSummary({...summary,paymentEnabled:true})).toBeNull();
 expect(parseSupervisionSummary({...summary,finance:{...summary.finance,charged:"1"}})).toBeNull();
 expect(parseSupervisionSummary({...summary,audit:[{...summary.audit[0],action:"unknown"}]})).toBeNull();
 expect(parseSupervisionSummary({...summary,finance:{state:"INTEGRITY"}})?.finance).toEqual({state:"INTEGRITY"});
});
