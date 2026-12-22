/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-staff/local-publication/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const backend=jest.fn(),native=globalThis.fetch;
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function post(body:object,over:Record<string,string>={}){return new NextRequest(origin+"/api/local-staff/local-publication",{method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_staff_session="+token,"Content-Type":"application/json",...over},body:JSON.stringify(body)});}
test("local staff-only, forbids public payment capability",async()=>{
 const a={action:"LIST",query:"",offset:0};
 expect((await POST(post(a,{Cookie:"kodoro_local_listener_session="+token}))).status).toBe(401);
 expect((await POST(post(a,{Origin:"http://localhost:3000"}))).status).toBe(403);
 expect((await POST(post({...a,production:true}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(new Response(JSON.stringify({kind:"LIST",items:[],offset:0,hasMore:false,localOnly:true,playbackEnabled:false,paymentEnabled:true})));
 expect((await POST(post(a))).status).toBe(502);
});
