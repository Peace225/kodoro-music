import {act,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {LiveHomeDiscovery} from "../LiveHomeDiscovery";
import {HomePage} from "../HomePage";
import {catalogApi,CatalogApiError} from "@/features/catalog/services/catalog-api";
import type {CatalogRelease,CatalogReleaseDetail} from "@/features/catalog/services/catalog-contract";
jest.mock("@/features/catalog/services/catalog-api",()=>({
 catalogApi:{releases:jest.fn(),release:jest.fn(),genres:jest.fn()},
 CatalogApiError:class extends Error {constructor(public status:number){super("Catalog error");}}
}));
// JSDOM has no IntersectionObserver; the real homepage has motion whileInView.
beforeAll(()=>{
 if(!globalThis.IntersectionObserver)Object.defineProperty(globalThis,"IntersectionObserver",{configurable:true,value:class {observe(){} unobserve(){} disconnect(){}}});
});
const list=catalogApi.releases as jest.MockedFunction<typeof catalogApi.releases>;
const detail=catalogApi.release as jest.MockedFunction<typeof catalogApi.release>;
const release:CatalogRelease={id:"11111111-1111-4111-8111-111111111111",slug:"local-qa-chanson",title:"Nouvelle chanson QA",description:"Publié par KÖDÖRÖ MUSIC OFFICIEL · Catalogue de test local",type:"SINGLE",release_date:null,published_at:"2026-12-22T10:00:00.000Z",track_count:1};
const pagination={page:1,limit:8,hasMore:false};
const data:CatalogReleaseDetail={release,artists:{items:[{artist_id:"22222222-2222-4222-8222-222222222222",slug:"artiste-qa",stage_name:"Artiste QA",role:"PRIMARY",position:0}],pagination},tracks:{items:[],pagination}};
beforeEach(()=>{list.mockReset();detail.mockReset();(catalogApi.genres as jest.Mock).mockReset().mockResolvedValue({items:[],pagination});});
test("real latest release is linked and credited, without public audio or demos",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 const {container}=render(<LiveHomeDiscovery/>);
 expect(await screen.findByRole("heading",{name:release.title,level:1})).toBeInTheDocument();
 expect(screen.getAllByText(/Artiste QA/).length).toBeGreaterThan(0);
 const card=screen.getByRole("link",{name:/Nouvelle chanson QA/});
 expect(screen.getAllByText("KÖDÖRÖ MUSIC OFFICIEL").length).toBe(2);
 expect(card).toHaveAttribute("href","/catalog/releases/local-qa-chanson");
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

test("new release exposes real preview in spotlight and card, only after public HEAD",async()=>{
 const recordingId="33333333-3333-4333-8333-333333333333";
 const savedFetch=global.fetch;
 global.fetch=jest.fn().mockResolvedValue({ok:true,headers:new Headers({"content-type":"audio/mpeg"})});
 try{
  list.mockResolvedValue({items:[release],pagination});
  detail.mockResolvedValue({...data,tracks:{items:[{release_id:release.id,recording_id:recordingId,title:"QA",duration_seconds:120,track_number:1,disc_number:1,genre_slug:null,genre_name:null}],pagination}});
  render(<LiveHomeDiscovery/>);
  await screen.findByRole("heading",{name:release.title,level:1},{timeout:8000});
  await waitFor(()=>expect(screen.getAllByRole("button",{name:"Écouter l’extrait gratuit"})).toHaveLength(2),{timeout:8000});
  const buttons=screen.getAllByRole("button",{name:"Écouter l’extrait gratuit"});
  expect(buttons).toHaveLength(2);
  expect(screen.getAllByText("KÖDÖRÖ MUSIC OFFICIEL")).toHaveLength(2);
  fireEvent.click(buttons[0]!);
  expect(screen.getByLabelText("Extrait gratuit")).toHaveAttribute("src","/api/local-catalog/preview?recordingId="+recordingId);
 }finally{global.fetch=savedFetch;}
},20000);
test("free descriptions are never presented as a verified publisher",async()=>{
 const other={...release,slug:"artist-release",description:"Un autre label"};
 list.mockResolvedValue({items:[other],pagination});detail.mockResolvedValue({...data,release:other});
 render(<LiveHomeDiscovery/>);
 await screen.findByRole("heading",{level:1,name:other.title});
 expect(screen.queryByText(/Publié par/)).not.toBeInTheDocument();
});

test("discovery uses real catalogue artist credits and never invents listening rankings",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 render(<LiveHomeDiscovery/>);
 expect(await within(screen.getByRole("region",{name:"Artistes à découvrir"})).findByRole("link",{name:/Artiste QA.*Voir ses titres/})).toHaveAttribute("href","/catalog/artists/artiste-qa");
 expect(screen.getByRole("heading",{name:"Nouveaux sons"})).toBeInTheDocument();
 expect(screen.getByRole("heading",{name:"Artistes en tendance"})).toBeInTheDocument();
 expect(screen.getByRole("heading",{name:"Artistes les plus écoutés"})).toBeInTheDocument();
 expect(screen.getByText(/Pas encore de données d’écoute agrégées/)).toBeInTheDocument();
 expect(screen.queryByText(/Ködörö All-Stars|Bangui la Coquette/)).not.toBeInTheDocument();
});

test("genre buttons filter live releases and commercial charts remain truthful",async()=>{
 (catalogApi.genres as jest.Mock).mockResolvedValue({items:[{id:"44444444-4444-4444-8444-444444444444",slug:"reggae",name:"Reggae"}],pagination});
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 render(<LiveHomeDiscovery/>);
 fireEvent.click(await screen.findByRole("button",{name:"Reggae"}));
 await waitFor(()=>expect(list).toHaveBeenLastCalledWith({page:1,limit:8,genre:"reggae"},expect.any(AbortSignal)));
 expect(screen.getByRole("heading",{name:"Artistes les plus vendus"})).toBeInTheDocument();
 expect(screen.getByRole("heading",{name:"Artistes rémunérés"})).toBeInTheDocument();
});


test("the homepage puts releases and artist discovery before the four truthful charts",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 render(<HomePage/>);
 await screen.findByRole("heading",{name:release.title,level:1});
 const charts=screen.getByRole("region",{name:"Les classements musicaux"});
 const hero=screen.getByRole("region",{name:"À la une"});
 const genres=screen.getByRole("region",{name:"Explorer les genres"});
 const newest=screen.getByRole("region",{name:"Nouvelles sorties"});
 expect(hero.compareDocumentPosition(charts)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(charts.compareDocumentPosition(genres)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 const artists=screen.getByRole("region",{name:"Artistes à découvrir"});
 expect(hero.compareDocumentPosition(artists)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(artists.compareDocumentPosition(newest)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(newest.compareDocumentPosition(charts)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(screen.getByRole("region",{name:"Scènes musicales par pays"})).toHaveAttribute("data-compact","true");
 expect(charts).toHaveTextContent("Artistes en tendance");
 expect(charts).toHaveTextContent("Artistes les plus écoutés");
 expect(charts).toHaveTextContent("Artistes les plus vendus");
 expect(charts).toHaveTextContent("Artistes rémunérés");
 expect(await within(screen.getByRole("region",{name:"Artistes en tendance"})).findByRole("link",{name:/Artiste QA.*Voir ses titres/})).toHaveAttribute("href","/catalog/artists/artiste-qa");
 expect(within(screen.getByRole("region",{name:"Artistes les plus écoutés"})).getByRole("link",{name:/Artiste QA.*Voir ses titres/})).toHaveAttribute("href","/catalog/artists/artiste-qa");
 expect(charts).toHaveTextContent("Sélection découverte · non classée");
 expect(charts).toHaveTextContent("Classements à venir");
 expect(within(charts).getByRole("region",{name:"Artistes les plus vendus"})).not.toHaveTextContent("Artiste QA");
 expect(within(charts).getByRole("region",{name:"Artistes rémunérés"})).not.toHaveTextContent("Artiste QA");
 expect(charts).toHaveTextContent("sans les achats simulés");
 expect(charts).toHaveTextContent("Aucun montant privé affiché.");
});


test("financial charts use separate artist shelves, while placeholders are never presented as real ranked artists",async()=>{
 list.mockResolvedValue({items:[release],pagination});detail.mockResolvedValue(data);
 render(<HomePage/>);
 await screen.findByRole("heading",{name:release.title,level:1});
 const sold=screen.getByRole("region",{name:"Artistes les plus vendus"});
 const paid=screen.getByRole("region",{name:"Artistes rémunérés"});
 expect(sold).toHaveTextContent("en attente de ventes réelles confirmées");
 expect(paid).toHaveTextContent("En attente de versements réels");
 expect(sold.querySelectorAll('[aria-hidden="true"] [data-chart-placeholder="true"]')).toHaveLength(4);
 expect(paid.querySelectorAll('[aria-hidden="true"] [data-chart-placeholder="true"]')).toHaveLength(4);
 expect(within(sold).queryByRole("listitem")).toBeNull();
 expect(within(paid).queryByRole("listitem")).toBeNull();
 expect(within(sold).queryByRole("link",{name:/Artiste QA/})).toBeNull();
 expect(within(paid).queryByRole("link",{name:/Artiste QA/})).toBeNull();
});

test("Côte d’Ivoire and Centrafrique are independently queried scenes",async()=>{
 list.mockResolvedValue({items:[],pagination});render(<LiveHomeDiscovery/>);
 await screen.findByText("Aucune sortie disponible pour le moment.");
 fireEvent.click(screen.getByRole("button",{name:/Côte d’Ivoire/}));
 await waitFor(()=>expect(list).toHaveBeenLastCalledWith({page:1,limit:8,country:"CI"},expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole("button",{name:/Centrafrique/}));
 await waitFor(()=>expect(list).toHaveBeenLastCalledWith({page:1,limit:8,country:"CF"},expect.any(AbortSignal)));
 fireEvent.click(screen.getByRole("button",{name:/Toutes les scènes/}));
 await waitFor(()=>expect(list).toHaveBeenLastCalledWith({page:1,limit:8},expect.any(AbortSignal)));
});
