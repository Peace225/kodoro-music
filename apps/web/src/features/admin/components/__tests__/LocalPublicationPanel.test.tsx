import {render,screen,fireEvent} from "@testing-library/react";
import {LocalPublicationPanel} from "../LocalPublicationPanel";
const native=globalThis.fetch,backend=jest.fn(),id="00000000-0000-4000-8000-000000000001",revision="00000000-0000-4000-8000-000000000002",sourceHash="a".repeat(64);
const yes=jest.spyOn(window,"confirm"),response=(value:unknown)=>({ok:true,status:200,json:async()=>value});
beforeEach(()=>{backend.mockReset();yes.mockReturnValue(true);globalThis.fetch=backend as typeof fetch;});afterEach(()=>{globalThis.fetch=native;yes.mockReset();});afterAll(()=>yes.mockRestore());
test("a validated source can only be published locally with explicit confirmation",async()=>{
 const item={sourceKind:"OFFICIAL_TRACK",sourceId:id,title:"QA Title",artist:"QA Artist",publisher:"KÖDÖRÖ MUSIC OFFICIEL",revision,sourceHash,publicationId:null,releaseId:null,status:"READY"};
 const list={kind:"LIST",items:[item],offset:0,hasMore:false,localOnly:true,playbackEnabled:false,paymentEnabled:false};
 backend.mockResolvedValueOnce(response(list)).mockResolvedValueOnce(response({action:"PUBLISH_LOCAL",publicationId:id,done:true,localOnly:true})).mockResolvedValueOnce(response({...list,items:[{...item,publicationId:id,releaseId:revision,status:"ACTIVE"}]}));
 render(<LocalPublicationPanel/>);
 fireEvent.click(await screen.findByRole("button",{name:"Publier en local"}));
 expect(await screen.findByText("Visible en local")).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"PUBLISH_LOCAL",sourceKind:"OFFICIAL_TRACK",sourceId:id,revision,sourceHash,confirm:"PUBLIER-LOCAL"});
 expect(screen.queryByRole("button",{name:/payer|écouter/i})).not.toBeInTheDocument();
});
