import {act,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {RightSidebar} from "../RightSidebar";
import {catalogApi,CatalogApiError} from "@/features/catalog/services/catalog-api";
import type {CatalogRelease,CatalogReleaseDetail} from "@/features/catalog/services/catalog-contract";
jest.mock("@/features/catalog/services/catalog-api",()=>({
 catalogApi:{releases:jest.fn(),release:jest.fn()},
 CatalogApiError:class extends Error {constructor(public status:number){super("Catalog error");}}
}));
const list=catalogApi.releases as jest.MockedFunction<typeof catalogApi.releases>;
const detail=catalogApi.release as jest.MockedFunction<typeof catalogApi.release>;
const release:CatalogRelease={id:"11111111-1111-4111-8111-111111111111",slug:"local-qa",title:"Morceau QA",description:null,type:"SINGLE",release_date:null,published_at:"2026-12-22T10:00:00Z",track_count:1};
const pagination={page:1,limit:5,hasMore:false};
const data:CatalogReleaseDetail={release,artists:{items:[{artist_id:"22222222-2222-4222-8222-222222222222",slug:"artiste-qa",stage_name:"Artiste QA",role:"PRIMARY",position:0}],pagination},tracks:{items:[],pagination}};
beforeEach(()=>{list.mockReset();detail.mockReset();});
test("restores the original discovery layout with live release and artist credits",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 render(<RightSidebar/>);
 const discovery=screen.getByRole("region",{name:"À découvrir"});
 expect(await within(discovery).findByRole("heading",{name:release.title})).toBeInTheDocument();
 expect(within(discovery).getByText("Artiste QA")).toBeInTheDocument();
 expect(within(discovery).getByRole("link",{name:/Morceau QA/})).toHaveAttribute("href","/catalog/releases/local-qa");
 const selection=screen.getByRole("region",{name:"Sélection musicale"});
 expect(within(selection).getByRole("link",{name:/Morceau QA/})).toHaveAttribute("href","/catalog/releases/local-qa");
 expect(screen.getByRole("link",{name:/Music Live/})).toHaveAttribute("href","/live");
 expect(screen.getByRole("link",{name:/Music Heritage/})).toHaveAttribute("href","/heritage");
 expect(screen.queryByText(/Ködörö All-Stars|Bangui la Coquette|Sélection démo/)).not.toBeInTheDocument();
});
test("withdrawn titles are removed on focus and never replaced by fictional tracks",async()=>{
 list.mockResolvedValueOnce({items:[release],pagination}).mockResolvedValueOnce({items:[release],pagination});
 detail.mockResolvedValueOnce(data).mockRejectedValueOnce(new CatalogApiError(404));
 render(<RightSidebar/>);
 await within(screen.getByRole("region",{name:"À découvrir"})).findByRole("heading",{name:release.title});
 await act(async()=>{window.dispatchEvent(new Event("focus"));});
 await waitFor(()=>expect(screen.queryByText(release.title)).not.toBeInTheDocument());
 expect(screen.getByText("Les prochaines sorties publiées seront affichées ici.")).toBeInTheDocument();
});

test("only authorized real excerpts have listening controls in the featured and selection cards",async()=>{
 const native=global.fetch,recordingId="33333333-3333-4333-8333-333333333333";
 global.fetch=jest.fn().mockResolvedValue({ok:true,headers:new Headers({"content-type":"audio/mpeg"})});
 try{
  list.mockResolvedValue({items:[release],pagination});
  detail.mockResolvedValue({...data,tracks:{items:[{release_id:release.id,recording_id:recordingId,title:release.title,duration_seconds:66,disc_number:1,track_number:1,genre_slug:null,genre_name:null}],pagination}});
  render(<RightSidebar/>);
  const discovery=screen.getByRole("region",{name:"À découvrir"});
  fireEvent.click(await within(discovery).findByRole("button",{name:"Écouter l’extrait gratuit"}));
  expect(within(discovery).getByLabelText("Extrait gratuit")).toHaveAttribute("src","/api/local-catalog/preview?recordingId="+recordingId);
 }finally{global.fetch=native;}
});
