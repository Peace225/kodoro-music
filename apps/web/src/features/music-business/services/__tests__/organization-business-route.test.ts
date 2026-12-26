/** @jest-environment node */
import {NextRequest} from "next/server";
import {POST} from "@/app/api/local-listener/organization-business/route";
import {parseOrganizationBusinessRequest,parseOrganizationBusinessSnapshot} from "../organization-business-contract";
const origin="http://127.0.0.1:3001",token=Buffer.alloc(32,3).toString("base64url"),native=global.fetch,backend=jest.fn(),old={...process.env};
beforeEach(()=>{Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_PHONE_REGISTRATION:"1",KODORO_LOCAL_SMS_PORT:"4000"});global.fetch=backend;backend.mockReset();});
afterEach(()=>{global.fetch=native;process.env=old;});
function post(body:object,cookie="kodoro_local_listener_session="+token,src=origin){return new NextRequest(origin+"/api/local-listener/organization-business",{method:"POST",headers:{Origin:src,Host:"127.0.0.1:3001",Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify(body)});}
const read={action:"READ"} as const,base={countryCode:"CI",entries:[],changedId:null,publicationEnabled:false,paymentsEnabled:false};
test("local listener only; reject owner injection and staff cookie",async()=>{
 expect((await POST(post({...read,userId:"other"}))).status).toBe(400);
 expect((await POST(post(read,"kodoro_local_staff_session="+token))).status).toBe(401);
 expect((await POST(post(read,undefined,"http://other.example"))).status).toBe(403);
 expect(backend).not.toHaveBeenCalled();backend.mockResolvedValue(new Response(JSON.stringify(base)));
 expect((await POST(post(read))).status).toBe(200);expect(backend.mock.calls[0][0]).toContain("/auth/organization-business");
});
test("reject publication, payment activation and wrong currency",()=>{
 expect(parseOrganizationBusinessRequest({action:"PUBLISH"})).toBeNull();expect(parseOrganizationBusinessSnapshot(read,{...base,paymentsEnabled:true})).toBeNull();
 const row={id:"00000000-0000-4000-8000-000000000001",version:"00000000-0000-4000-8000-000000000002",kind:"SERVICE",title:"Mixage",description:"",status:"DRAFT",priceMode:"FIXED",amount:1500,currency:"XAF",updatedAt:"2026-12-26T00:00:00Z"};
 expect(parseOrganizationBusinessSnapshot(read,{...base,entries:[row]})).toBeNull();
 expect(parseOrganizationBusinessSnapshot(read,{...base,entries:[{...row,currency:"XOF"}]})).not.toBeNull();
 expect(parseOrganizationBusinessRequest({action:"DELETE",id:row.id,version:row.version,confirm:false})).toBeNull();
});
