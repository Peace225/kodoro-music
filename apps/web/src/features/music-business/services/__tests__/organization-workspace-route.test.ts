/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST as listener} from "@/app/api/local-listener/organization-workspace/route";
import {POST as staff} from "@/app/api/local-staff/organization-workspace/route";
import {parseOrganizationRequest,parseOrganizationResponse,parseReviewRequest} from "../organization-workspace-contract";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url"),native=global.fetch;
const backend=jest.fn(),old={...process.env};
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});global.fetch=backend;backend.mockReset();});
afterEach(()=>{global.fetch=native;process.env=old;});
function post(body:object,kind:"listener"|"staff",cookieKind=kind,src=origin){return new NextRequest(origin+"/api/local-"+kind+"/organization-workspace",{method:"POST",headers:{Origin:src,Host:"127.0.0.1:3001",Cookie:"kodoro_local_"+cookieKind+"_session="+token,"Content-Type":"application/json"},body:JSON.stringify(body)});}
test("listener cannot self-approve or inject identity",async()=>{
 expect((await listener(post({action:"APPROVE"},"listener"))).status).toBe(400);
 expect((await listener(post({action:"READ",userId:"other"},"listener"))).status).toBe(400);
 expect((await listener(post({action:"READ"},"listener","staff"))).status).toBe(401);
 expect(backend).not.toHaveBeenCalled();backend.mockResolvedValue(new Response(JSON.stringify({application:null})));
 expect((await listener(post({action:"READ"},"listener"))).status).toBe(200);
 expect(backend.mock.calls[0][1].headers.Authorization).toBe("Bearer "+token);
});
test("staff requires independent session and origin; no spoofed staff identity",async()=>{
 const body={action:"LIST",query:"",offset:0};
 expect((await staff(post(body,"staff","listener"))).status).toBe(401);
 expect((await staff(post(body,"staff","staff","http://other.example"))).status).toBe(403);
 expect((await staff(post({...body,staffId:"admin"},"staff"))).status).toBe(400);
 backend.mockResolvedValue(new Response(JSON.stringify({items:[],offset:0,hasMore:false})));
 expect((await staff(post(body,"staff"))).status).toBe(200);
});
test("contract refuses inconsistent success and unknown roles",()=>{
 expect(parseOrganizationRequest({action:"SUBMIT",name:"Test",countryCode:"CI",category:"SUPER_ADMIN",biography:"",serviceSummary:""})).toBeNull();
 expect(parseOrganizationRequest({action:"SUBMIT",name:"Test",countryCode:"CI",category:"RECORD_LABEL",authorityConfirmed:false,biography:"",serviceSummary:""})).toBeNull();
 expect(parseOrganizationResponse({action:"PROFILE",biography:"",serviceSummary:""},{application:null})).toBeNull();
 expect(parseReviewRequest({action:"APPROVE",requestId:"00000000-0000-4000-8000-000000000001",reason:"OTHER_REVIEW"})).toBeNull();
});
