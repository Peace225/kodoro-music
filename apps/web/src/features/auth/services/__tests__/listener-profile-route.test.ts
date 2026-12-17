/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET,PATCH } from "../../../../app/api/local-listener/profile/route";
import { GET as GET_AVATAR,POST as POST_AVATAR,DELETE as DELETE_AVATAR } from "../../../../app/api/local-listener/profile/avatar/route";

const base="http://127.0.0.1:3001",host="127.0.0.1:3001",url=base+"/api/local-listener/profile";
const token=Buffer.alloc(32,2).toString("base64url"),cookie="kodoro_local_listener_session="+token;
const profile={userId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",username:"fan_test",displayName:null,countryCode:null,
  biography:null,phoneE164:"+99900000000001",preferredLanguage:"fr",isPublic:false,hasAvatar:false};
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
function response(value:object,status=200){return new Response(JSON.stringify(value),{status});}
function patch(value:object,origin=base){
  return new NextRequest(url,{method:"PATCH",headers:{Host:host,Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify(value)});
}
test("profile cookie supplies bearer and response exposes no storage key or token",async()=>{
  mockFetch.mockResolvedValue(response({...profile,avatarKey:"private",sessionToken:"private"}));
  const result=await GET(new NextRequest(url,{headers:{Host:host,Cookie:cookie}}));
  expect(result.status).toBe(200);expect(await result.json()).toEqual(profile);
  const options=mockFetch.mock.calls[0]?.[1] as RequestInit;
  expect(new Headers(options.headers).get("authorization")).toBe("Bearer "+token);
});
test("profile mutation keeps strict origin, refuses injection, forwards valid fields",async()=>{
  const data={username:"fan_test",displayName:"Nom",countryCode:"CI",biography:null};
  expect((await PATCH(patch(data,"http://localhost:3001"))).status).toBe(403);
  expect((await PATCH(patch({...data,userId:profile.userId}))).status).toBe(400);
  expect(mockFetch).not.toHaveBeenCalled();
  mockFetch.mockResolvedValue(response({...profile,...data}));
  const result=await PATCH(patch(data));
  expect(result.status).toBe(200);
  expect((await result.json()).displayName).toBe("Nom");
});
test("multipart transfers a single validated photo to loopback API",async()=>{
  const form=new FormData();form.set("photo",new Blob([new Uint8Array([1,2,3])],{type:"image/png"}),"qa.png");
  mockFetch.mockResolvedValue(response({...profile,hasAvatar:true}));
  const result=await POST_AVATAR(new NextRequest(url+"/avatar",{method:"POST",headers:{Host:host,Origin:base,Cookie:cookie},body:form}));
  expect(result.status).toBe(200);
  expect((await result.json()).hasAvatar).toBe(true);
  const options=mockFetch.mock.calls[0]?.[1] as RequestInit;
  expect(options.body).toBeInstanceOf(FormData);
  expect((options.body as FormData).get("photo")).toBeTruthy();
  expect(new Headers(options.headers).get("authorization")).toBe("Bearer "+token);
});
test("avatar rejects unsupported formats and requires session",async()=>{
  const form=new FormData();form.set("photo",new Blob(["<svg/>"],{type:"image/svg+xml"}),"qa.svg");
  const invalid=await POST_AVATAR(new NextRequest(url+"/avatar",{method:"POST",headers:{Host:host,Origin:base,Cookie:cookie},body:form}));
  expect(invalid.status).toBe(400);
  const unauth=await GET_AVATAR(new NextRequest(url+"/avatar",{headers:{Host:host}}));
  expect(unauth.status).toBe(401);expect(mockFetch).not.toHaveBeenCalled();
});
test("avatar image has private no-store WebP response and delete requires same origin",async()=>{
  mockFetch.mockResolvedValueOnce(new Response(new Uint8Array([1,2,3]),{headers:{"Content-Type":"image/webp"}}))
    .mockResolvedValueOnce(response(profile));
  const image=await GET_AVATAR(new NextRequest(url+"/avatar",{headers:{Host:host,Cookie:cookie}}));
  expect(image.status).toBe(200);expect(image.headers.get("content-type")).toBe("image/webp");
  expect(image.headers.get("cache-control")).toBe("no-store");
  const deleted=await DELETE_AVATAR(new NextRequest(url+"/avatar",{method:"DELETE",headers:{Host:host,Origin:base,Cookie:cookie}}));
  expect(deleted.status).toBe(200);
  expect(mockFetch.mock.calls[1]?.[0]).toBe("http://127.0.0.1:4000/api/v1/auth/profile/avatar");
});
test("no production profile access",async()=>{
  Object.assign(process.env,{NODE_ENV:"production"});
  expect((await GET(new NextRequest(url,{headers:{Host:host,Cookie:cookie}}))).status).toBe(404);
  expect(mockFetch).not.toHaveBeenCalled();
});
