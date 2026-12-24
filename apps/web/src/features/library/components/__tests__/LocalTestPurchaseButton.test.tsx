import {render,screen,fireEvent} from "@testing-library/react";
import {LocalTestPurchaseButton} from "../../../catalog/components/LocalTestPurchaseButton";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const native=globalThis.fetch,backend=jest.fn(),hook=useListenerAccount as jest.Mock;
const id="00000000-0000-4000-8000-000000000001",yes=jest.spyOn(window,"confirm");
const res=(data:unknown)=>({ok:true,status:200,json:async()=>data});
beforeEach(()=>{backend.mockReset();yes.mockReturnValue(true);hook.mockReturnValue({status:"authenticated",profile:{userId:"qa"}});globalThis.fetch=backend as typeof fetch;});afterEach(()=>{globalThis.fetch=native;yes.mockReset();});afterAll(()=>yes.mockRestore());
test("simulates the purchase and links to private purchases",async()=>{
 const quote={releaseId:id,available:true,amount:500,acquired:false,purchaseId:null,currency:"XAF",chargedAmount:0,simulation:true};
 backend.mockResolvedValueOnce(res(quote)).mockResolvedValueOnce(res({...quote,acquired:true,purchaseId:id}));
 render(<LocalTestPurchaseButton releaseId={id} releaseSlug="local-qa-title"/>);
 fireEvent.click(await screen.findByRole("button",{name:"Simuler l’achat"}));
 expect(await screen.findByRole("link",{name:"Consulter dans Mes achats"})).toHaveAttribute("href","/library/purchases");
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"ACQUIRE",releaseId:id,expectedAmount:500,confirm:"ACHAT-SIMULE"});
});
