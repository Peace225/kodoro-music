/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/artist-account/route";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,2).toString("base64url");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_PHONE_REGISTRATION:process.env.KODORO_LOCAL_PHONE_REGISTRATION,KODORO_LOCAL_SMS_PORT:process.env.KODORO_LOCAL_SMS_PORT};
const original=globalThis.fetch,backend=jest.fn();
beforeEach(()=>{
 Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});
 backend.mockReset();globalThis.fetch=backend as typeof fetch;
});
afterEach(()=>{
 globalThis.fetch=original;
 for(const[key,value]of Object.entries(old)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
});
const post=(action:object,headers:Record<string,string>={})=>new NextRequest(origin+"/api/local-listener/artist-account",{
 method:"POST",headers:{Origin:origin,Host:"127.0.0.1:3001",Cookie:"kodoro_local_listener_session="+token,"Content-Type":"application/json",...headers},body:JSON.stringify(action),
});
test("only relays same-origin requests and excludes arbitrary roles or publishing",async()=>{
 expect((await POST(post({action:"READ"},{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
 expect((await POST(post({action:"READ"},{Cookie:""}))).status).toBe(401);
 expect((await POST(post({action:"READ",role:"ARTIST"}))).status).toBe(400);
 expect((await POST(post({action:"PUBLISH"}))).status).toBe(400);
 expect(backend).not.toHaveBeenCalled();
});
test("forwards the confirmed local session and returns a private, sanitized account snapshot",async()=>{
 const state={stageName:"Artiste QA",countryCode:"CF",biography:"",drafts:[],releases:[]};
 backend.mockResolvedValue(new Response(JSON.stringify({...state,userId:"private",phone:"private"})));
 const response=await POST(post({action:"READ"}));
 expect(response.status).toBe(200);
 expect(response.headers.get("cache-control")).toBe("no-store");
 expect(await response.json()).toEqual(state);
 const [path,config]=backend.mock.calls[0]!;
 expect(path).toBe("http://127.0.0.1:4000/api/v1/auth/artist-account");
 expect(new Headers(config.headers).get("authorization")).toBe("Bearer "+token);
});
