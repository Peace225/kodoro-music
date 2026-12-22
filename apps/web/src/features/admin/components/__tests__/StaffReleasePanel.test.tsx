import {render,screen,fireEvent} from "@testing-library/react";
import {StaffReleasePanel} from "../StaffReleasePanel";
const native=globalThis.fetch,backend=jest.fn(),id="00000000-0000-4000-8000-000000000001",revision="a".repeat(64);
const response=(value:unknown)=>({ok:true,status:200,json:async()=>value});
const yes=jest.spyOn(window,"confirm");
beforeEach(()=>{backend.mockReset();yes.mockReturnValue(true);globalThis.fetch=backend as typeof fetch;});afterEach(()=>{globalThis.fetch=native;yes.mockReset();});afterAll(()=>yes.mockRestore());
test("staff examines audio and declared rights, then validates exact submission",async()=>{
 const list={kind:"LIST",offset:0,hasMore:false,publicationEnabled:false,items:[{submissionId:id,releaseId:id,title:"QA release",artist:"QA Artist",kind:"SINGLE",status:"PENDING"}]};
 const detail={kind:"DETAIL",submissionId:id,releaseId:id,revision,title:"QA release",releaseKind:"SINGLE",status:"PENDING",tracks:[{id,title:"QA Track",rights:{basis:"ORIGINAL",streaming:true,sale:true,reference:""},audioStatus:"TECHNICAL_PASSED",previewAvailable:true}],ready:true,staffApproved:false,official:"NONE",note:null,publicationEnabled:false};
 backend.mockResolvedValueOnce(response(list)).mockResolvedValueOnce(response(detail)).mockResolvedValueOnce(response({action:"DECIDE",submissionId:id,done:true,publicationEnabled:false})).mockResolvedValueOnce(response({...detail,status:"APPROVED_METADATA",staffApproved:true}));
 render(<StaffReleasePanel/>);
 fireEvent.click(await screen.findByRole("button",{name:"Examiner le dossier"}));
 expect(await screen.findByLabelText("Écoute privée QA Track")).toHaveAttribute("src",expect.stringContaining("/api/local-staff/artist-preview?"));
 expect(screen.getByRole("button",{name:"Valider le dossier"})).toBeDisabled();
 fireEvent.click(screen.getByLabelText(/J’ai écouté toutes les pistes/));fireEvent.click(screen.getByLabelText(/J’ai vérifié les droits/));
 fireEvent.click(screen.getByRole("button",{name:"Valider le dossier"}));
 expect(await screen.findByRole("button",{name:"Préparer l’attribution officielle"})).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[2][1].body)).toEqual({action:"DECIDE",submissionId:id,revision,decision:"APPROVED_METADATA",note:null,listened:true,rightsVerified:true});
});
