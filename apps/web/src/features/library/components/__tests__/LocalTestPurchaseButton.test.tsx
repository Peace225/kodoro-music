import {render,screen,fireEvent,act} from "@testing-library/react";
import {LocalTestPurchaseButton} from "../../../catalog/components/LocalTestPurchaseButton";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {useLocalCart,removeCartItems} from "../../services/local-cart-store";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const native=globalThis.fetch,backend=jest.fn(),hook=useListenerAccount as jest.Mock;
const id="00000000-0000-4000-8000-000000000001";
const res=(data:unknown)=>({ok:true,status:200,json:async()=>data});
beforeEach(()=>{backend.mockReset();hook.mockReturnValue({status:"authenticated",profile:{userId:"qa"}});globalThis.fetch=backend as typeof fetch;});
afterEach(()=>{globalThis.fetch=native;act(()=>removeCartItems([id]));});
function CartWatch(){return <span data-testid="cart-count">{useLocalCart().length}</span>;}
test("direct purchase adds only selected title and links to checkout",async()=>{
 const quote={releaseId:id,available:true,amount:500,acquired:false,purchaseId:null,currency:"XAF",chargedAmount:0,simulation:true};
 backend.mockResolvedValueOnce(res(quote));
 render(<><LocalTestPurchaseButton releaseId={id} releaseSlug="local-qa-title"/><CartWatch/></>);
 const link=await screen.findByRole("link",{name:"Passer à la commande"});
 expect(link.getAttribute("href")).toBe("/library/checkout?only="+id);
 // Ctrl-click suppresses Next navigation in jsdom while exercising the selection action.
 fireEvent.click(link,{ctrlKey:true});
 expect(screen.getByTestId("cart-count").textContent).toBe("1");
 expect(backend).toHaveBeenCalledTimes(1);
});
