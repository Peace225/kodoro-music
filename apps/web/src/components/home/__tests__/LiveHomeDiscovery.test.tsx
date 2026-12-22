import {act,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {LiveHomeDiscovery} from "../LiveHomeDiscovery";
import {HomePage} from "../HomePage";
import {catalogApi,CatalogApiError} from "@/features/catalog/services/catalog-api";
import type {CatalogRelease,CatalogReleaseDetail} from "@/features/catalog/services/catalog-contract";
jest.mock("@/features/catalog/services/catalog-api",()=>({
 catalogApi:{releases:jest.fn(),release:jest.fn()},
 CatalogApiError:class extends Error {constructor(public status:number){super("Catalog error");}}
}));
// JSDOM has no IntersectionObserver; the real homepage has motion whileInView.
beforeAll(()=>{
 if(!globalThis.IntersectionObserver)Object.defineProperty(globalThis,"IntersectionObserver",{configurable:true,value:class {observe(){} unobserve(){} disconnect(){}}});
});
const list=catalogApi.releases as jest.MockedFunction<typeof catalogApi.releases>;
const detail=catalogApi.release as jest.MockedFunction<typeof catalogApi.release>;
const release:CatalogRelease={id:"11111111-1111-4111-8111-111111111111",slug:"qa-chanson",title:"Nouvelle chanson QA",description:"Publié par KÖDÖRÖ MUSIC OFFICIEL · Catalogue de test local",type:"SINGLE",release_date:null,published_at:"2026-12-22T10:00:00.000Z",track_count:1};
const pagination={page:1,limit:8,hasMore:false};
const data:CatalogReleaseDetail={release,artists:{items:[{artist_id:"22222222-2222-4222-8222-222222222222",slug:"artiste-qa",stage_name:"Artiste QA",role:"PRIMARY",position:0}],pagination},tracks:{items:[],pagination}};
beforeEach(()=>{list.mockReset();detail.mockReset();});
test("real latest release is linked and credited, without public audio or demos",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 const {container}=render(<LiveHomeDiscovery/>);
 expect(await screen.findByRole("heading",{name:release.title,level:1})).toBeInTheDocument();
 expect(screen.getAllByText("Artiste QA").length).toBeGreaterThan(0);
 const card=screen.getByRole("link",{name:/Nouvelle chanson QA/});
 expect(card).toHaveAttribute("href","/catalog/releases/qa-chanson");
 expect(container.querySelector("audio")).toBeNull();
 expect(screen.queryByRole("button",{name:/écouter/i})).toBeNull();
 expect(list).toHaveBeenCalledWith({page:1,limit:8},expect.any(AbortSignal));
});
test("returning to home refreshes newly published releases and removes withdrawn ones",async()=>{
 list.mockResolvedValueOnce({items:[],pagination}).mockResolvedValueOnce({items:[release],pagination}).mockResolvedValueOnce({items:[],pagination});
 detail.mockResolvedValue(data);render(<LiveHomeDiscovery/>);
 await screen.findByText("Aucune sortie disponible pour le moment.");
 await act(async()=>{window.dispatchEvent(new Event("focus"));});
 await screen.findByRole("heading",{name:release.title,level:1});
 await act(async()=>{window.dispatchEvent(new Event("focus"));});
 await waitFor(()=>expect(screen.queryByRole("heading",{name:release.title,level:1})).not.toBeInTheDocument());
});
test("a withdrawal between list and detail is not displayed",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockRejectedValue(new CatalogApiError(404));
 render(<LiveHomeDiscovery/>);
 expect(await screen.findByText("Aucune sortie disponible pour le moment.")).toBeInTheDocument();
 expect(screen.queryByText(release.title)).not.toBeInTheDocument();
});
test("filters live results and a server failure does not restore fake tracks",async()=>{
 list.mockResolvedValueOnce({items:[],pagination}).mockRejectedValueOnce(new CatalogApiError(503));
 render(<LiveHomeDiscovery/>);
 await screen.findByText("Aucune sortie disponible pour le moment.");
 fireEvent.click(screen.getByRole("button",{name:"Albums"}));
 expect(await screen.findByRole("alert")).toBeInTheDocument();
 expect(list).toHaveBeenLastCalledWith({page:1,limit:8,type:"ALBUM"},expect.any(AbortSignal));
 expect(screen.queryByText(release.title)).not.toBeInTheDocument();
});

test("the actual homepage entry mounts the live catalog and preserves the ecosystem",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 render(<HomePage/>);
 expect(await screen.findByRole("heading",{name:release.title,level:1})).toBeInTheDocument();
 expect(screen.getByRole("heading",{name:"Sept pôles. Une ambition."})).toBeInTheDocument();
 expect(screen.queryByText("Titres et illustrations de démonstration.")).not.toBeInTheDocument();
});
