import {render,screen,fireEvent,within,waitFor} from "@testing-library/react";
import {ArtistPublishedTracks} from "../ArtistPublishedTracks";
import {catalogApi,CatalogApiError} from "../../services/catalog-api";
import type {CatalogRelease,CatalogReleaseDetail,CatalogRecordingDetail} from "../../services/catalog-contract";

jest.mock("../../services/catalog-api",()=>({
 catalogApi:{release:jest.fn(),recording:jest.fn()},
 CatalogApiError:class extends Error {constructor(public status:number){super("Catalogue error");}}
}));
const id="11111111-1111-4111-8111-111111111111";
const rid="22222222-2222-4222-8222-222222222222";
const artistId="33333333-3333-4333-8333-333333333333";
const slug="artiste-qa";
const release:CatalogRelease={id,slug:"sortie-qa",title:"Sortie QA",description:null,type:"SINGLE",release_date:null,published_at:"2026-12-22T10:00:00Z",track_count:1};
const pagination={page:1,limit:12,hasMore:false};
const credit={artist_id:artistId,slug,stage_name:"Artiste QA",role:"PRIMARY",position:0};
const track={release_id:id,recording_id:rid,title:"Titre QA",disc_number:1,track_number:1,duration_seconds:90,genre_slug:null,genre_name:null};
const details:CatalogReleaseDetail={release,tracks:{items:[track],pagination},artists:{items:[credit],pagination}};
const recording:CatalogRecordingDetail={recording:{id:rid,title:track.title,duration_seconds:90,genre_slug:null,genre_name:null},artists:{items:[credit],pagination}};
const native=global.fetch;
beforeEach(()=>{
 jest.mocked(catalogApi.release).mockReset().mockResolvedValue(details);
 jest.mocked(catalogApi.recording).mockReset().mockResolvedValue(recording);
 global.fetch=jest.fn().mockResolvedValue({ok:true,headers:new Headers({"content-type":"audio/mpeg"})});
});
afterEach(()=>{global.fetch=native;});
test("shows a published and credited track on the artist page and plays only the authorised excerpt",async()=>{
 render(<ArtistPublishedTracks artistId={artistId} artistSlug={slug} releases={[release]}/>);
 const section=screen.getByRole("region",{name:"Titres de l’artiste"});
 expect(await within(section).findByRole("link",{name:"Titre QA"})).toHaveAttribute("href","/catalog/recordings/"+rid);
 expect(within(section).getByRole("link",{name:"Sortie QA"})).toHaveAttribute("href","/catalog/releases/"+release.slug);
 expect(catalogApi.recording).toHaveBeenCalledWith(rid,{page:1,limit:20},expect.any(AbortSignal));
 fireEvent.click(await within(section).findByRole("button",{name:"Écouter l’extrait gratuit"}));
 expect(within(section).getByLabelText("Extrait gratuit")).toHaveAttribute("src","/api/local-catalog/preview?recordingId="+rid);
});
test("does not attribute an unrelated compilation recording to this artist",async()=>{
 jest.mocked(catalogApi.recording).mockResolvedValue({...recording,artists:{items:[{...credit,artist_id:"44444444-4444-4444-8444-444444444444"}],pagination}});
 render(<ArtistPublishedTracks artistId={artistId} artistSlug={slug} releases={[release]}/>);
 expect(await screen.findByText(/Aucun titre public/)).toBeInTheDocument();
 expect(screen.queryByText("Titre QA")).not.toBeInTheDocument();
 expect(global.fetch).not.toHaveBeenCalled();
});
test("withdrawn releases do not appear in the artist list",async()=>{
 jest.mocked(catalogApi.release).mockRejectedValue(new CatalogApiError(404));
 render(<ArtistPublishedTracks artistId={artistId} artistSlug={slug} releases={[release]}/>);
 expect(await screen.findByText(/Aucun titre public/)).toBeInTheDocument();
 expect(catalogApi.recording).not.toHaveBeenCalled();
});
test("a temporary read failure is explicit and does not display old audio",async()=>{
 jest.mocked(catalogApi.recording).mockRejectedValue(new CatalogApiError(503));
 render(<ArtistPublishedTracks artistId={artistId} artistSlug={slug} releases={[release]}/>);
 expect(await screen.findByText(/Certains titres sont temporairement indisponibles/)).toBeInTheDocument();
 expect(screen.queryByText("Titre QA")).not.toBeInTheDocument();
});
test("a denied preview never exposes the audio element",async()=>{
 global.fetch=jest.fn().mockResolvedValue({ok:false});
 const view=render(<ArtistPublishedTracks artistId={artistId} artistSlug={slug} releases={[release]}/>);
 await screen.findByRole("link",{name:"Titre QA"});
 await waitFor(()=>expect(global.fetch).toHaveBeenCalled());
 expect(screen.queryByRole("button",{name:"Écouter l’extrait gratuit"})).not.toBeInTheDocument();
 expect(view.container.querySelector("audio")).toBeNull();
});
