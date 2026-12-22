import {act,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ArtistPromotionPage} from "../ArtistPromotionPage";
import {artistPromotion} from "../../services/artist-promotion-api";
import type {PromotionSnapshot} from "../../services/artist-promotion-contract";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/artist-promotion-api",()=>({...jest.requireActual("../../services/artist-promotion-api"),artistPromotion:jest.fn()}));
const account=useListenerAccount as jest.Mock,api=jest.mocked(artistPromotion);
const releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",requestId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const report:PromotionSnapshot={releaseId,title:"Sortie privée",currency:"XAF",items:[
 {service:"ASSISTED_PUBLICATION",amount:500,currentAmount:500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:null,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null},
 {service:"BOOST_7D",amount:1500,currentAmount:1500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:7,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null},
 {service:"CAMPAIGN_30D",amount:2500,currentAmount:2500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:30,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null}
],sponsorship:"NONE",officialPublication:"NONE",publisherLabel:null,paymentEnabled:false,activationEnabled:false,officialPublishingEnabled:false};
const requested:PromotionSnapshot={...report,items:report.items.map(v=>v.service==="BOOST_7D"?{...v,requestId,requestTariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",reviewState:"PENDING"}:v)};
beforeEach(()=>{account.mockReset().mockReturnValue({status:"authenticated",profile:{userId:"qa-a"}});api.mockReset();});
test("shows the requested prices and requests a service without paying",async()=>{
 api.mockResolvedValueOnce(report).mockResolvedValueOnce(requested);
 render(<ArtistPromotionPage releaseId={releaseId}/>);
 fireEvent.click(await screen.findByRole("button",{name:"Demander Boost de visibilité"}));
 expect(api).toHaveBeenLastCalledWith({action:"REQUEST",releaseId,service:"BOOST_7D",tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"},expect.anything());
 expect(await screen.findByText("Demande enregistrée en privé. Aucun débit.")).toBeInTheDocument();
 expect(screen.getByText("500 FCFA")).toBeInTheDocument();
 expect(screen.getByText(/1\s500 FCFA/)).toBeInTheDocument();
 expect(screen.getByText(/2\s500 FCFA/)).toBeInTheDocument();
 expect(screen.getByText(/Sponsoring officiel/)).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/payer|publier|activer/i})).not.toBeInTheDocument();
});
test("cancellation asks for confirmation",async()=>{
 api.mockResolvedValueOnce(requested).mockResolvedValueOnce(report);
 render(<ArtistPromotionPage releaseId={releaseId}/>);
 fireEvent.click(await screen.findByRole("button",{name:"Annuler Boost de visibilité"}));
 expect(api).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole("button",{name:"Confirmer l’annulation"}));
 expect(api).toHaveBeenLastCalledWith({action:"CANCEL",releaseId,requestId},expect.anything());
 expect(await screen.findByText("Demande annulée. Aucun débit n’a été effectué.")).toBeInTheDocument();
});
test("cannot retain the previous account’s project after a switch",async()=>{
 let finish!:(v:PromotionSnapshot)=>void;
 api.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce({...report,title:"Autre compte"});
 const view=render(<ArtistPromotionPage releaseId={releaseId}/>);
 await waitFor(()=>expect(api).toHaveBeenCalledTimes(1));const signal=api.mock.calls[0]?.[1];
 account.mockReturnValue({status:"authenticated",profile:{userId:"qa-b"}});view.rerender(<ArtistPromotionPage releaseId={releaseId}/>);
 await act(async()=>finish(requested));
 expect(signal?.aborted).toBe(true);
 expect(await screen.findByText("Autre compte")).toBeInTheDocument();
 expect(screen.queryByText("Sortie privée")).not.toBeInTheDocument();
});

test("shows official preparation privately without offering publication or payment",async()=>{
 api.mockResolvedValueOnce({...requested,sponsorship:"PREPARED",officialPublication:"PREPARED",publisherLabel:"KÖDÖRÖ MUSIC OFFICIEL",
  items:requested.items.map(v=>v.service==="BOOST_7D"?{...v,reviewState:"ACCEPTED",reviewNote:"Projet retenu"}:v)});
 render(<ArtistPromotionPage releaseId={releaseId}/>);
 expect(await screen.findByText(/Demande retenue par KÖDÖRÖ/)).toBeInTheDocument();
 expect(screen.getByText(/Sponsoring sélectionné en privé/)).toBeInTheDocument();
 expect(screen.getByText("KÖDÖRÖ MUSIC OFFICIEL")).toBeInTheDocument();
 expect(screen.getByText("Aucune mise en ligne n’a été effectuée.")).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/payer|publier|activer/i})).not.toBeInTheDocument();
});
test("keeps an existing request price even when current tariff increases",async()=>{
 api.mockResolvedValueOnce({...requested,items:requested.items.map(v=>v.service==="BOOST_7D"?{...v,currentAmount:2000,tariffRevision:"dddddddd-dddd-4ddd-8ddd-dddddddddddd"}:v)});
 render(<ArtistPromotionPage releaseId={releaseId}/>);
 expect(await screen.findByText(/Tarif de ta demande conservé/)).toBeInTheDocument();
 expect(screen.getByText(/1\s500 FCFA/)).toBeInTheDocument();
});
