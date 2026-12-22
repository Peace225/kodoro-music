import {act,render,screen,waitFor} from "@testing-library/react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ArtistRevenuePage} from "../ArtistRevenuePage";
import {artistRevenue} from "../../services/artist-revenue-api";
import type {RevenueSnapshot} from "../../services/artist-revenue-contract";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/artist-revenue-api",()=>({...jest.requireActual("../../services/artist-revenue-api"),artistRevenue:jest.fn()}));
const account=useListenerAccount as jest.Mock,api=jest.mocked(artistRevenue);
const empty:RevenueSnapshot={currency:"XAF",pending:"0",available:"0",reversed:"0",threshold:5000,thresholdReached:false,payoutEnabled:false,items:[],nextCursor:null};
const filled:RevenueSnapshot={...empty,available:"784",items:[{id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",title:"Sortie privée",releaseType:"EP",gross:1000,fee:20,tax:0,commission:196,artistNet:784,status:"AVAILABLE",confirmedAt:"2026-12-22T10:00:00.000Z"}]};
beforeEach(()=>{account.mockReset().mockReturnValue({status:"authenticated",profile:{userId:"qa-a"}});api.mockReset();});
test("empty statement does not invent sales or enable payout",async()=>{
 api.mockResolvedValue(empty);render(<ArtistRevenuePage/>);
 expect(await screen.findByText("Aucune vente confirmée.")).toBeInTheDocument();
 expect(screen.getAllByText("0 FCFA")).toHaveLength(3);
 expect(screen.getByText(/Les versements restent désactivés/)).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/verser|retirer/i})).not.toBeInTheDocument();
});
test("shows a sale breakdown without the buyer identity",async()=>{
 api.mockResolvedValue(filled);render(<ArtistRevenuePage/>);
 expect(await screen.findByText("Sortie privée")).toBeInTheDocument();
 expect(screen.getByText("196 FCFA")).toBeInTheDocument();
 expect(screen.getAllByText("784 FCFA")).toHaveLength(2);
});
test("old account statement cannot reappear after switching accounts",async()=>{
 let finish!:(v:RevenueSnapshot)=>void;
 api.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce(empty);
 const view=render(<ArtistRevenuePage/>);
 await waitFor(()=>expect(api).toHaveBeenCalledTimes(1));
 const signal=api.mock.calls[0]?.[1];
 account.mockReturnValue({status:"authenticated",profile:{userId:"qa-b"}});view.rerender(<ArtistRevenuePage/>);
 await act(async()=>finish(filled));
 expect(signal?.aborted).toBe(true);
 expect(await screen.findByText("Aucune vente confirmée.")).toBeInTheDocument();
 expect(screen.queryByText("Sortie privée")).not.toBeInTheDocument();
});
