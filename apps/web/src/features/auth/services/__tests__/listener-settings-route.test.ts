/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "../../../../app/api/local-listener/settings/route";

const base="http://127.0.0.1:3001",host="127.0.0.1:3001",url=base+"/api/local-listener/settings";
const token=Buffer.alloc(32,2).toString("base64url"),cookie="kodoro_local_listener_session="+token;
const challengeId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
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
function backend(value:object,status=200){return new Response(JSON.stringify(value),{status});}
function post(value:object,headers:Record<string,string>={}){
  return new NextRequest(url,{method:"POST",headers:{Host:host,Origin:base,Cookie:cookie,
    "Content-Type":"application/json",...headers},body:JSON.stringify(value)});
}
const requestBody={action:"requestDeletion",confirmed:true},confirmBody={action:"confirmDeletion",confirmed:true,challengeId,code:"123456"};
test("settings forwards language only and does not expose injected upstream fields",async()=>{
  mockFetch.mockResolvedValue(backend({preferredLanguage:"en",token:"private",userId:"private"}));
  const result=await POST(post({action:"language",preferredLanguage:"en"}));
  expect(result.status).toBe(200);expect(await result.json()).toEqual({preferredLanguage:"en"});
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(mockFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/settings/language");
  const options=mockFetch.mock.calls[0]?.[1] as RequestInit;
  expect(options.method).toBe("PATCH");expect(JSON.parse(options.body as string)).toEqual({preferredLanguage:"en"});
  const headers=new Headers(options.headers);
  expect(headers.get("authorization")).toBe("Bearer "+token);expect(headers.get("origin")).toBeNull();expect(headers.get("cookie")).toBeNull();
});
test("strict loopback origin and cookie checks, no network for invalid access",async()=>{
  const badHeaders:Record<string,string>[]=[{Origin:"http://localhost:3001"},{Origin:"http://127.0.0.1:3000"},{Origin:""},{Host:"example.com"}];
  for(const headers of badHeaders){
    expect((await POST(post(requestBody,headers))).status).toBe(403);
  }
  expect((await POST(post(requestBody,{Cookie:""}))).status).toBe(401);
  expect(mockFetch).not.toHaveBeenCalled();
});
test("reject unknown targets, unexpected keys, invalid OTP and absent confirmation",async()=>{
  for(const body of [{...requestBody,phoneE164:"+99900000000001"},{...requestBody,confirmed:false},{...requestBody,userId:challengeId},
    {...confirmBody,confirmed:false},{...confirmBody,code:"12345"},{...confirmBody,challengeId:"bad"},
    {action:"revokeOthers",userId:challengeId},{action:"language",preferredLanguage:"xx"},{action:"url",url:"https://example.com"}]){
    expect((await POST(post(body))).status).toBe(400);
  }
  expect((await POST(post({...requestBody,padding:"x".repeat(3000)}))).status).toBe(413);
  expect(mockFetch).not.toHaveBeenCalled();
});
test("other sessions revoke only via the fixed endpoint",async()=>{
  mockFetch.mockResolvedValue(backend({revoked:2,sessionToken:"private"}));
  const result=await POST(post({action:"revokeOthers"}));
  expect(await result.json()).toEqual({revoked:2});
  expect(mockFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/settings/sessions/revoke-others");
  expect(JSON.parse(mockFetch.mock.calls[0]?.[1].body)).toEqual({});
  expect(result.headers.get("set-cookie")).toBeNull();
});
test("request deletion forwards only confirmation and returns no phone or OTP",async()=>{
  mockFetch.mockResolvedValue(backend({challengeId,expiresInSeconds:299,resendAfterSeconds:59,phoneE164:"private",code:"123456"},202));
  const result=await POST(post(requestBody));
  expect(result.status).toBe(202);expect(await result.json()).toEqual({challengeId,expiresInSeconds:299,resendAfterSeconds:59});
  expect(mockFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/settings/deletion/request");
  expect(JSON.parse(mockFetch.mock.calls[0]?.[1].body)).toEqual({confirmed:true});
  expect(result.headers.get("set-cookie")).toBeNull();
});
test("confirmed deletion clears exact cookie path and never returns avatar paths or tokens",async()=>{
  for(const pending of [false,true]){
    mockFetch.mockResolvedValueOnce(backend({deleted:true,avatarCleanupPending:pending,userId:"private",oldAvatarKey:"private"}));
    const result=await POST(post(confirmBody));
    expect(result.status).toBe(200);expect(await result.json()).toEqual({deleted:true,avatarCleanupPending:pending});
    const cleared=result.headers.get("set-cookie")??"";
    expect(cleared).toContain("kodoro_local_listener_session=");
    expect(cleared).toContain("Path=/api/local-listener");expect(cleared).toContain("Max-Age=0");
    expect(cleared).toContain("HttpOnly");expect(cleared).toMatch(/SameSite=strict/i);
  }
  expect(mockFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/settings/deletion/confirm");
});
test("wrong code, expired code, protected account, throttling or upstream failure do not clear the cookie",async()=>{
  for(const status of [400,409,429,503]){
    mockFetch.mockResolvedValueOnce(backend({error:"secret"},status));
    const result=await POST(post(confirmBody));
    expect(result.status).toBe(status);expect(result.headers.get("set-cookie")).toBeNull();
  }
  mockFetch.mockResolvedValueOnce(backend({deleted:false,avatarCleanupPending:false}));
  const invalid=await POST(post(confirmBody));
  expect(invalid.status).toBe(502);expect(invalid.headers.get("set-cookie")).toBeNull();
});
test("expired session clears stale cookie; production gate never forwards",async()=>{
  mockFetch.mockResolvedValueOnce(backend({error:"expired"},401));
  expect((await POST(post(requestBody))).headers.get("set-cookie")).toContain("Max-Age=0");
  mockFetch.mockClear();
  Object.assign(process.env,{NODE_ENV:"production"});
  expect((await POST(post(requestBody))).status).toBe(404);
  expect(mockFetch).not.toHaveBeenCalled();
});
