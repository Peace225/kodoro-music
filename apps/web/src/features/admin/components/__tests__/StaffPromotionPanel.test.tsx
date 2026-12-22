import {render,screen,fireEvent} from "@testing-library/react";
import {StaffPromotionPanel} from "../StaffPromotionPanel";
const native=globalThis.fetch,backend=jest.fn(),id="00000000-0000-4000-8000-000000000001",when="2026-12-22T00:00:00Z";
const flags={paymentEnabled:false,activationEnabled:false},response=(value:unknown)=>({ok:true,status:200,json:async()=>value});
const yes=jest.spyOn(window,"confirm");
beforeEach(()=>{backend.mockReset();yes.mockReturnValue(true);globalThis.fetch=backend as typeof fetch;});afterEach(()=>{globalThis.fetch=native;yes.mockReset();});afterAll(()=>yes.mockRestore());
test("marketing can accept a pending quote without activating or charging",async()=>{
 const item={requestId:id,releaseId:id,service:"BOOST_7D",amount:1500,artist:"QA Artist",title:"QA Title",decision:"PENDING",note:null,requestedAt:when,decidedAt:null};
 const list={kind:"LIST_REQUESTS",scope:"MARKETING",offset:0,hasMore:false,items:[item],...flags};
 backend.mockResolvedValueOnce(response(list)).mockResolvedValueOnce(response({action:"DECIDE",id,done:true,...flags})).mockResolvedValueOnce(response({...list,items:[{...item,decision:"ACCEPTED",decidedAt:when}]}));
 render(<StaffPromotionPanel scope="MARKETING"/>);
 fireEvent.click(await screen.findByRole("button",{name:"Retenir la demande"}));
 expect(await screen.findByText("Retenue")).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"DECIDE",requestId:id,decision:"ACCEPTED",note:null});
});
test("sponsorship selection is free and requires reference",async()=>{
 const empty={kind:"LIST_REQUESTS",scope:"MARKETING",offset:0,hasMore:false,items:[],...flags};
 const project={releaseId:id,title:"QA Project",artist:"QA Artist",sponsor:"NONE"};
 const list={kind:"LIST_PROJECTS",scope:null,offset:0,hasMore:false,items:[project],...flags};
 backend.mockResolvedValueOnce(response(empty)).mockResolvedValueOnce(response(list)).mockResolvedValueOnce(response({action:"SPONSOR_PREPARE",id,done:true,...flags})).mockResolvedValueOnce(response({...list,items:[{...project,sponsor:"PREPARED"}]}));
 render(<StaffPromotionPanel scope="MARKETING"/>);
 await screen.findByText("Aucun résultat.");
 fireEvent.click(screen.getByRole("button",{name:"Projets à sponsoriser"}));
 const btn=await screen.findByRole("button",{name:"Sélectionner pour sponsoring"});expect(btn).toBeDisabled();
 fireEvent.change(screen.getByLabelText("Référence sponsoring QA Project"),{target:{value:"QA accord"}});
 fireEvent.click(btn);expect(await screen.findByText("Sponsoring préparé")).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[2][1].body)).toEqual({action:"SPONSOR_PREPARE",releaseId:id,reference:"QA accord"});
});
