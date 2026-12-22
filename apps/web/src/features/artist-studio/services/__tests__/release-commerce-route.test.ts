/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/release-commerce/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,4).toString("base64url"),releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,testBackend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});testBackend.mockReset();globalThis.fetch=testBackend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const request=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/release-commerce",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},body:JSON.stringify(body),
});
test("rejects cross-origin and any client request to activate sales",async()=>{
 expect((await POST(request({action:"READ",releaseId},{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
 expect((await POST(request({action:"SAVE",releaseId,mode:"PAID",amount:1500,salesEnabled:true}))).status).toBe(400);
 expect((await POST(request({action:"PAY",releaseId}))).status).toBe(400);
 expect(testBackend).not.toHaveBeenCalled();
});
test("sanitizes the plan and refuses backend responses that enable sales",async()=>{
 const state={releaseId,title:"EP privé",trackCount:0,mode:"NONE",amount:null,currency:"XAF",releaseType:"EP",recommendedAmount:1000,priceNeedsConfirmation:false,
  metadataReviewed:false,saleRightsDeclared:false,audioDeposited:false,audioChecked:false,salesEnabled:false};
 testBackend.mockResolvedValueOnce(new Response(JSON.stringify({...state,bank:"must not be sent"})))
  .mockResolvedValueOnce(new Response(JSON.stringify({...state,salesEnabled:true})));
 const response=await POST(request({action:"READ",releaseId}));
 expect(response.status).toBe(200);
 expect(await response.json()).toEqual(state);
 expect((await POST(request({action:"READ",releaseId}))).status).toBe(502);
});
