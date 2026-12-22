import {fireEvent,render,screen} from "@testing-library/react";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ReleaseCommercePage} from "../ReleaseCommercePage";
import {releaseCommerce} from "../../services/release-commerce-api";
import type {CommerceSnapshot} from "../../services/release-commerce-contract";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/release-commerce-api",()=>({...jest.requireActual("../../services/release-commerce-api"),releaseCommerce:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null),api=jest.mocked(releaseCommerce);
const releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const snapshot:CommerceSnapshot={releaseId,title:"EP privé",trackCount:0,mode:"UNDECIDED",currency:"XAF",releaseType:"EP",recommendedAmount:1000,priceNeedsConfirmation:false,amount:null,metadataReviewed:false,saleRightsDeclared:false,audioDeposited:false,audioChecked:false,salesEnabled:false};
beforeEach(()=>{account.mockReset().mockReturnValue({status:"authenticated",profile:{userId:"artist"} as ListenerAccount["profile"]});api.mockReset();});
test("a price can be planned without audio, sale or a checkout button",async()=>{
 api.mockResolvedValueOnce(snapshot).mockResolvedValueOnce({...snapshot,mode:"PAID",amount:1000});
 render(<ReleaseCommercePage releaseId={releaseId}/>);
 fireEvent.change(await screen.findByLabelText("Mode prévu"),{target:{value:"PAID"}});
 expect(screen.getByText("1000 FCFA (XAF)")).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText("Frais d’encaissement simulés (XAF)"),{target:{value:"20"}});
 expect(screen.getByText("196 F")).toBeInTheDocument();
 expect(screen.getByText("784 F")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer le plan commercial"}));
 expect(api).toHaveBeenLastCalledWith({action:"SAVE",releaseId,mode:"PAID",amount:1000},expect.anything());
 expect(await screen.findByText("Préparation commerciale enregistrée.")).toBeInTheDocument();
 expect(screen.getByText("Ventes désactivées.")).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/acheter|publier/i})).not.toBeInTheDocument();
});
test("a planned sale can be removed without keeping a price",async()=>{
 api.mockResolvedValueOnce({...snapshot,mode:"PAID",amount:1000}).mockResolvedValueOnce({...snapshot,mode:"NONE"});
 render(<ReleaseCommercePage releaseId={releaseId}/>);
 fireEvent.change(await screen.findByLabelText("Mode prévu"),{target:{value:"NONE"}});
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer le plan commercial"}));
 expect(api).toHaveBeenLastCalledWith({action:"SAVE",releaseId,mode:"NONE"},expect.anything());
 expect(await screen.findByText("Vente non prévue")).toBeInTheDocument();
});

test("old currency is not silently converted and price can be confirmed explicitly",async()=>{
 api.mockResolvedValueOnce({...snapshot,mode:"PAID",amount:1500,currency:"XOF",priceNeedsConfirmation:true});
 render(<ReleaseCommercePage releaseId={releaseId}/>);
 expect(await screen.findByText(/Ancien plan : 1500 XOF/)).toBeInTheDocument();
 expect(screen.getByText("À reconfirmer")).toBeInTheDocument();
 expect(api).toHaveBeenCalledTimes(1);
 fireEvent.change(screen.getByLabelText("Taxes sur la vente simulées (XAF)"),{target:{value:"1001"}});
 expect(screen.getByRole("alert")).toHaveTextContent("sans dépasser le prix total");
});
