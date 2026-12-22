import {render,screen,fireEvent} from "@testing-library/react";
import {StaffAccountsPanel} from "../StaffAccountsPanel";
const backend=jest.fn(),native=globalThis.fetch,id="00000000-0000-4000-8000-000000000001",when="2026-12-22T00:00:00Z";
const response=(value:unknown)=>({ok:true,status:200,json:async()=>value});
const yes=jest.spyOn(window,"confirm");
beforeEach(()=>{backend.mockReset();yes.mockReturnValue(true);globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;yes.mockReset();});
afterAll(()=>yes.mockRestore());
test("staff approves only a pending artist and refreshes the list",async()=>{
 const item={requestId:id,stageName:"Artiste QA",countryCode:"CF",status:"PENDING",submittedAt:when,reviewedAt:null,accountStatus:"ACTIVE"};
 const list={kind:"LIST_ARTISTS",offset:0,hasMore:false,items:[item]};
 backend.mockResolvedValueOnce(response(list)).mockResolvedValueOnce(response({action:"APPROVE_ARTIST",id,done:true})).mockResolvedValueOnce(response({...list,items:[{...item,status:"APPROVED",reviewedAt:when}]}));
 render(<StaffAccountsPanel kind="LIST_ARTISTS"/>);
 fireEvent.click(await screen.findByRole("button",{name:"Approuver le studio"}));
 expect(await screen.findByText("Accès studio approuvé")).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"APPROVE_ARTIST",requestId:id,reason:"APPLICATION_ACCEPTED"});
 expect(screen.queryByRole("button",{name:/publier|supprimer/i})).not.toBeInTheDocument();
});
test("super-admin account suspend is reversible with explicit confirmation",async()=>{
 const item={userId:id,username:"fan_qa",displayName:null,countryCode:null,status:"ACTIVE",createdAt:when,suspensionReason:null};
 const list={kind:"LIST_USERS",offset:0,hasMore:false,items:[item]};
 backend.mockResolvedValueOnce(response(list)).mockResolvedValueOnce(response({action:"SUSPEND_USER",id,done:true})).mockResolvedValueOnce(response({...list,items:[{...item,status:"SUSPENDED",suspensionReason:"SECURITY_CONCERN"}]}));
 render(<StaffAccountsPanel kind="LIST_USERS"/>);
 fireEvent.click(await screen.findByRole("button",{name:"Suspendre"}));
 expect(await screen.findByRole("button",{name:"Réactiver"})).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"SUSPEND_USER",userId:id,reason:"SECURITY_CONCERN"});
});
