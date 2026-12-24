/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/local-cart/route";
const token=Buffer.alloc(32,5).toString("base64url"),id="11111111-1111-4111-8111-111111111111";
const origin="http://127.0.0.1:3001";
const action={items:[{releaseId:id,expectedAmount:500}],expectedTotal:500,confirm:"PANIER-SIMULE"};
const receipt={items:[{releaseId:id,purchaseId:id,amount:500}],total:500,currency:"XAF",chargedAmount:0,simulation:true};
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const native=global.fetch,backend=jest.fn();
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});backend.mockReset();global.fetch=backend as typeof fetch;});
afterEach(()=>{global.fetch=native;for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else Object.assign(process.env,{[k]:v});}});
function req(body:unknown=action,headers:Record<string,string>={}){return new NextRequest(origin+"/api/local-listener/local-cart",{method:"POST",headers:{host:"127.0.0.1:3001",origin,"Content-Type":"application/json",cookie:"kodoro_local_listener_session="+token,...headers},body:JSON.stringify(body)});}
test("requires listener session, valid total and same origin, sends only the typed cart",async()=>{
 expect((await POST(req(action,{cookie:""}))).status).toBe(401);
 expect((await POST(req(action,{origin:"https://example.org"}))).status).toBe(403);
 expect((await POST(req({...action,expectedTotal:1}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
 backend.mockResolvedValueOnce(Response.json(receipt));
 const response=await POST(req());expect(await response.json()).toEqual(receipt);
 expect(backend).toHaveBeenCalledWith("http://127.0.0.1:4000/api/v1/auth/local-test-purchase/cart",expect.objectContaining({body:JSON.stringify(action),headers:expect.objectContaining({Authorization:"Bearer "+token})}));
});
test("rejects false charged amount and unknown receipt details",async()=>{
 backend.mockResolvedValueOnce(Response.json({...receipt,chargedAmount:500}));
 expect((await POST(req())).status).toBe(502);
 backend.mockResolvedValueOnce(Response.json({...receipt,customer:id}));
 expect((await POST(req())).status).toBe(502);
});
