/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "../../../../app/api/local-listener/favorites/route";
const base="http://127.0.0.1:3001",url=base+"/api/local-listener/favorites",token=Buffer.alloc(32,2).toString("base64url");
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",cookie="kodoro_local_listener_session="+token,date="2026-12-21T12:00:00Z";
const previous={...process.env},originalFetch=globalThis.fetch,mockFetch=jest.fn();
beforeEach(()=>{
 Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000",KODORO_LOCAL_SMS_PHONE:"+99900000000001"});
 mockFetch.mockReset();globalThis.fetch=mockFetch as unknown as typeof fetch;
});
afterEach(()=>{
 globalThis.fetch=originalFetch;
 for(const k of ["NODE_ENV","KODORO_LOCAL_PHONE_REGISTRATION","KODORO_LOCAL_SMS_PORT","KODORO_LOCAL_SMS_PHONE"]){
  const v=previous[k];if(v===undefined)delete process.env[k];else Object.assign(process.env,{[k]:v});
 }
});
function post(body:object,headers:Record<string,string>={}){
 return new NextRequest(url,{method:"POST",headers:{Host:"127.0.0.1:3001",Origin:base,Cookie:cookie,"Content-Type":"application/json",...headers},body:JSON.stringify(body)});
}
const body={action:"set",kind:"RECORDING",targetId:id,enabled:true};
function backend(value:object,status=200){return new Response(JSON.stringify(value),{status});}
test("forwards only fixed PUT endpoint and HttpOnly cookie; returns only state",async()=>{
 mockFetch.mockResolvedValue(backend({isFavorite:true,userId:"private",token:"private"}));
 const res=await POST(post(body));expect(res.status).toBe(200);expect(await res.json()).toEqual({isFavorite:true});
 expect(res.headers.get("cache-control")).toBe("no-store");
 expect(mockFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/favorites");
 const init=mockFetch.mock.calls[0]?.[1] as RequestInit;
 expect(init.method).toBe("PUT");expect(JSON.parse(init.body as string)).toEqual({kind:"RECORDING",targetId:id,enabled:true});
 const headers=new Headers(init.headers);expect(headers.get("authorization")).toBe("Bearer "+token);expect(headers.get("origin")).toBeNull();expect(headers.get("cookie")).toBeNull();
});
test("lists album metadata only",async()=>{
 mockFetch.mockResolvedValue(backend({kind:"RELEASE",items:[{id,title:"Album QA",slug:"album-qa",type:"ALBUM",favoritedAt:date,sessionToken:"private"}],hasMore:false}));
 const res=await POST(post({action:"list",kind:"RELEASE",page:1,limit:20}));
 expect(res.status).toBe(200);expect(await res.json()).toEqual({kind:"RELEASE",items:[{id,title:"Album QA",slug:"album-qa",type:"ALBUM",favoritedAt:date}],hasMore:false});
 expect(mockFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/favorites?kind=RELEASE&page=1&limit=20");
});
test("rejects origin mismatch, missing cookie, injection and invalid identifiers before fetch",async()=>{
 expect((await POST(post(body,{Origin:"http://127.0.0.1:3000"}))).status).toBe(403);
 expect((await POST(post(body,{Cookie:""}))).status).toBe(401);
 for(const x of [{...body,userId:id},{...body,enabled:"true"},{...body,targetId:"demo-1"},{action:"list",kind:"RECORDING",page:1,limit:51}])
  expect((await POST(post(x))).status).toBe(400);
 expect(mockFetch).not.toHaveBeenCalled();
});
test("malformed response or state mismatch cannot report success",async()=>{
 mockFetch.mockResolvedValueOnce(backend({isFavorite:false}));
 expect((await POST(post(body))).status).toBe(502);
 mockFetch.mockResolvedValueOnce(backend({error:"private"},404));
 expect((await POST(post(body))).status).toBe(404);
 Object.assign(process.env,{NODE_ENV:"production"});mockFetch.mockClear();
 expect((await POST(post(body))).status).toBe(404);expect(mockFetch).not.toHaveBeenCalled();
});
