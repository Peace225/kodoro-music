/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/finance/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const backend=jest.fn(),native=globalThis.fetch;
const summary={currency:"XAF",simulation:{offersEnabled:"1",purchases:"2",activeRights:"1",simulatedGross:"1000",charged:"0"},ledger:{sales:"1",reversed:"0",gross:"500",fees:"10",taxes:"0",commission:"98",artistNet:"392",pending:"392",available:"0"},unverifiedBeneficiaries:"1",withdrawalThreshold:5000,paymentEnabled:false,payoutEnabled:false};
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const post=(body:object,over:Record<string,string>={})=>new NextRequest(origin+"/api/local-staff/finance",{method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token,"Content-Type":"application/json",...over},body:JSON.stringify(body)});
test("finance requires staff cookie and same-origin request; forbids mutations and actor claims",async()=>{
 expect((await POST(post({action:"READ"},{Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await POST(post({action:"READ"},{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(post({action:"PAYOUT"}))).status).toBe(400);
 expect((await POST(post({action:"READ",role:"SUPER_ADMIN"}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({...summary,phone:"private"})));
 const reply=await POST(post({action:"READ"}));expect(reply.status).toBe(200);
 expect(await reply.json()).toEqual(summary);
 expect(backend.mock.calls[0][1].headers.Authorization).toBe("Bearer "+token);
 expect(JSON.parse(backend.mock.calls[0][1].body)).toEqual({action:"READ"});
});
test("fails closed on backend denial, invalid arithmetic and nonzero real debit",async()=>{
 backend.mockResolvedValueOnce(new Response(null,{status:403}));
 expect((await POST(post({action:"READ"}))).status).toBe(403);
 backend.mockResolvedValueOnce(new Response(JSON.stringify({...summary,simulation:{...summary.simulation,charged:"1"}})));
 expect((await POST(post({action:"READ"}))).status).toBe(502);
});
