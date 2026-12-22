/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/purchases/route";
const origin="http://127.0.0.1:3001";
const token=Buffer.alloc(32,4).toString("base64url");
const native=globalThis.fetch, backend=jest.fn();
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,
  KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
beforeEach(()=>{
  Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});
  backend.mockReset();globalThis.fetch=backend as typeof fetch;
});
afterEach(()=>{
  globalThis.fetch=native;
  for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
});
const request=(body:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/purchases",{
  method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,
    "Content-Type":"application/json",...headers},body:JSON.stringify(body),
});

test("refuse un appel externe, anonyme ou à identité fournie",async()=>{
  expect((await POST(request({before:null},{Origin:"http://localhost:3030"}))).status).toBe(403);
  expect((await POST(request({before:null},{Cookie:""}))).status).toBe(401);
  expect((await POST(request({before:null,userId:"foreign"}))).status).toBe(400);
  expect((await POST(request({before:"x".repeat(600)}))).status).toBe(413);
  expect(backend).not.toHaveBeenCalled();
});
test("retire les champs privés, interdit le cache et refuse un lecteur activé",async()=>{
  const item={id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",title:"EP privé",releaseType:"EP",acquiredAt:"2026-12-22T00:00:00.000Z",simulation:false,simulatedAmount:null};
  const page={items:[item],nextCursor:null,playbackEnabled:false};
  backend.mockResolvedValueOnce(new Response(JSON.stringify({...page,items:[{...item,downloadUrl:"private",userId:"secret"}]})))
    .mockResolvedValueOnce(new Response(JSON.stringify({...page,playbackEnabled:true})));
  const result=await POST(request({before:null}));
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(await result.json()).toEqual(page);
  expect(backend.mock.calls[0][1].headers).toEqual({Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"});
  expect((await POST(request({before:null}))).status).toBe(502);
});
