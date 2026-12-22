/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/artist-promotion/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,4).toString("base64url"),releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const request=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/artist-promotion",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},body:JSON.stringify(body),
});
test("blocks cross-origin and fabricated requests",async()=>{
 expect((await POST(request({action:"READ",releaseId},{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(request({action:"READ",releaseId},{Cookie:""}))).status).toBe(401);
 expect((await POST(request({action:"REQUEST",releaseId,service:"SPONSORED"}))).status).toBe(400);
 expect((await POST(request({action:"REQUEST",releaseId,service:"BOOST_7D",amount:1}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("no payment, activation or publication authority is forwarded",async()=>{
 const report={releaseId,title:"Sortie privée",currency:"XAF",items:[
  {service:"ASSISTED_PUBLICATION",amount:500,currentAmount:500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:null,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null},
  {service:"BOOST_7D",amount:1500,currentAmount:1500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:7,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null},
  {service:"CAMPAIGN_30D",amount:2500,currentAmount:2500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:30,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null}
 ],sponsorship:"NONE",officialPublication:"NONE",publisherLabel:null,paymentEnabled:false,activationEnabled:false,officialPublishingEnabled:false};
 backend.mockResolvedValueOnce(new Response(JSON.stringify({...report,userId:"private"})))
  .mockResolvedValueOnce(new Response(JSON.stringify({...report,officialPublishingEnabled:true})));
 const res=await POST(request({action:"READ",releaseId}));expect(res.status).toBe(200);
 expect(res.headers.get("cache-control")).toBe("no-store");expect(await res.json()).toEqual(report);
 expect((await POST(request({action:"READ",releaseId}))).status).toBe(502);
});
