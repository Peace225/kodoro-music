/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/release-review/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,4).toString("base64url");
const releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const original=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=original;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const post=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/release-review",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},body:JSON.stringify(body),
});
test("does not forward cross-origin requests or an attempt to self-approve",async()=>{
 expect((await POST(post({action:"READ",releaseId},{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
 expect((await POST(post({action:"APPROVE",releaseId}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("returns only this release metadata and strips extras",async()=>{
 const state={releaseId,title:"Projet privé",kind:"SINGLE",status:"DRAFT",note:null,tracks:[]};
 backend.mockResolvedValue(new Response(JSON.stringify({...state,owner:"private",published:true})));
 const response=await POST(post({action:"READ",releaseId}));
 expect(response.status).toBe(200);
 expect(await response.json()).toEqual(state);
 expect(backend.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/release-review");
});
