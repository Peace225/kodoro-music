/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET,POST } from "../../../../app/api/local-listener/route";

const base="http://127.0.0.1:3001";
const url=base+"/api/local-listener";
const originalFetch=globalThis.fetch;
const originalEnvironment={...process.env};
const mockedFetch=jest.fn();
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const token=Buffer.alloc(32,1).toString("base64url");
const user={userId:id,username:"fan_test",accountType:"FAN",expiresAt:new Date(Date.now()+3600000).toISOString()};
const complete={action:"complete",challengeId:id,code:"000001",termsDocumentId:"eeeeeeee-eeee-4eee-8eee-eeeeeeee0101",
  privacyDocumentId:"eeeeeeee-eeee-4eee-8eee-eeeeeeee0102",acceptedTerms:true,acceptedPrivacy:true};
const cookie="kodoro_local_listener_session="+token;
beforeEach(()=>{
  Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000",KODORO_LOCAL_SMS_PHONE:"+99900000000001"});
  mockedFetch.mockReset();
  globalThis.fetch=mockedFetch as unknown as typeof fetch;
});
afterEach(()=>{
  globalThis.fetch=originalFetch;
  for(const key of ["NODE_ENV","KODORO_LOCAL_PHONE_REGISTRATION","KODORO_LOCAL_SMS_PORT","KODORO_LOCAL_SMS_PHONE"]){
    const prior=originalEnvironment[key];
    if(prior===undefined)delete process.env[key];else Object.assign(process.env,{[key]:prior});
  }
});
function post(body:object,origin=base,sessionCookie?:string){
  return new NextRequest(url,{method:"POST",headers:{"Content-Type":"application/json",Host:"127.0.0.1:3001",Origin:origin,
    ...(sessionCookie?{Cookie:sessionCookie}:{})},body:JSON.stringify(body)});
}
function backend(body:object,status=200){return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});}
test("local OTP route forwards only configured test phone; never returns code",async()=>{
  mockedFetch.mockResolvedValue(backend({challengeId:id,expiresInSeconds:299,resendAfterSeconds:59,code:"secret"},202));
  const result=await POST(post({action:"request",phoneE164:"+99900000000001"}));
  expect(result.status).toBe(202);
  expect(await result.json()).toEqual({challengeId:id,expiresInSeconds:299,resendAfterSeconds:59});
  expect(mockedFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/registration/otp/request");
});
test("bearer cookie is HttpOnly, same-site, no-store; JSON never exposes token",async()=>{
  mockedFetch.mockResolvedValue(backend({...user,sessionToken:token,created:true,registrationGrant:"private"}));
  const result=await POST(post(complete));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({...user,created:true});
  expect(result.headers.get("cache-control")).toBe("no-store");
  const setCookie=result.headers.get("set-cookie")??"";
  expect(setCookie).toContain(cookie);
  expect(setCookie.toLowerCase()).toContain("httponly");
  expect(setCookie.toLowerCase()).toContain("samesite=strict");
  const sent=mockedFetch.mock.calls[0]?.[1] as RequestInit;
  expect(sent.headers).not.toHaveProperty("Origin");
});
test("rejects cross-origin and injected role before forwarding",async()=>{
  expect((await POST(post(complete,"http://example.test"))).status).toBe(403);
  expect((await POST(post({...complete,role:"ADMIN"}))).status).toBe(400);
  expect((await POST(post({...complete,acceptedPrivacy:false}))).status).toBe(400);
  expect(mockedFetch).not.toHaveBeenCalled();
});
test("rejects different loopback authority, port and missing Host",async()=>{
  expect((await POST(post(complete,"http://localhost:3001"))).status).toBe(403);
  expect((await POST(post(complete,"http://127.0.0.1:3000"))).status).toBe(403);
  const noHost=new NextRequest(url,{method:"POST",headers:{"Content-Type":"application/json",Origin:base},
    body:JSON.stringify(complete)});
  expect((await POST(noHost)).status).toBe(403);
  expect(mockedFetch).not.toHaveBeenCalled();
});
test("server session reads HttpOnly cookie and does not forward it verbatim",async()=>{
  mockedFetch.mockResolvedValue(backend({...user,sessionToken:"must-not-leak"}));
  const result=await GET(new NextRequest(url,{headers:{Host:"127.0.0.1:3001",Cookie:cookie}}));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual(user);
  const init=mockedFetch.mock.calls[0]?.[1] as RequestInit;
  expect(init.headers).toEqual({Authorization:"Bearer "+token,Accept:"application/json"});
});
test("logout revokes session and clears local cookie",async()=>{
  mockedFetch.mockResolvedValue(new Response(null,{status:204}));
  const result=await POST(post({action:"logout"},base,cookie));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({loggedOut:true});
  expect(result.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(mockedFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/session/logout");
});
test("production mode and missing flag stay closed",async()=>{
  Object.assign(process.env,{NODE_ENV:"production"});
  expect((await POST(post(complete))).status).toBe(404);
  Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"0"});
  expect((await GET(new NextRequest(url))).status).toBe(404);
  expect(mockedFetch).not.toHaveBeenCalled();
});
test("malformed success response never sets a cookie",async()=>{
  mockedFetch.mockResolvedValue(backend({...user,sessionToken:"not-a-token",created:true}));
  const result=await POST(post(complete));
  expect(result.status).toBe(502);
  expect(result.headers.get("set-cookie")).toBeNull();
});
