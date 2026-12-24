import "@testing-library/jest-dom";
import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {LocalTestPurchaseButton} from "../LocalTestPurchaseButton";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const id="11111111-1111-4111-8111-111111111111",slug="local-demo-title";
const offer={releaseId:id,available:true,amount:500,currency:"XAF",chargedAmount:0,simulation:true};
const account=jest.mocked(useListenerAccount);
const guest={status:"guest",profile:null,avatarRevision:0,refresh:jest.fn(),commitProfile:jest.fn(),logout:jest.fn(),clearDeletedAccount:jest.fn()} as ListenerAccount;
const savedFetch=global.fetch;
beforeEach(()=>{account.mockReturnValue(guest);global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>offer});});
afterEach(()=>{global.fetch=savedFetch;});
test("guest sees real nominal price; click requests sign in but never buys",async()=>{
 render(<LocalTestPurchaseButton releaseId={id} releaseSlug={slug}/>);
 const b=await screen.findByRole("button",{name:"Acheter · 500 FCFA"});
 expect(screen.queryByRole("link",{name:"Connexion ou inscription"})).toBeNull();
 fireEvent.click(b);
 expect(screen.getByRole("link",{name:"Connexion ou inscription"})).toHaveAttribute("href","/register/phone?returnTo=%2Fcatalog%2Freleases%2F"+slug);
 expect(global.fetch).toHaveBeenCalledTimes(1);
 expect(global.fetch).toHaveBeenCalledWith("/api/local-catalog/offer?releaseId="+id,expect.objectContaining({method:"GET",credentials:"omit"}));
});
test("no price or invitation for an inactive or fabricated offer",async()=>{
 const f=jest.mocked(global.fetch);f.mockResolvedValueOnce({ok:true,json:async()=>({...offer,available:false,amount:null})} as Response);
 const r=render(<LocalTestPurchaseButton releaseId={id} releaseSlug={slug}/>);
 await waitFor(()=>expect(f).toHaveBeenCalled());
 expect(screen.queryByRole("button",{name:/Acheter/})).toBeNull();
 r.unmount();
 f.mockResolvedValueOnce({ok:true,json:async()=>({...offer,productId:id})} as Response);
 render(<LocalTestPurchaseButton releaseId={id} releaseSlug={slug}/>);
 await waitFor(()=>expect(f).toHaveBeenCalledTimes(2));
 expect(screen.queryByRole("button",{name:/Acheter/})).toBeNull();
});
test("connected listener still uses the private quote and explicit confirmation",async()=>{
 account.mockReturnValue({...guest,status:"authenticated",profile:{userId:id} as ListenerAccount["profile"]});
 const f=jest.mocked(global.fetch);
 f.mockResolvedValue({ok:true,json:async()=>({...offer,acquired:false,purchaseId:null})} as Response);
 const confirm=jest.spyOn(window,"confirm").mockReturnValue(false);
 try{
  render(<LocalTestPurchaseButton releaseId={id} releaseSlug={slug}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Simuler l’achat"}));
  expect(confirm).toHaveBeenCalled();
  expect(f).toHaveBeenCalledTimes(1);
  expect(f).toHaveBeenCalledWith("/api/local-listener/local-test-purchase",expect.objectContaining({method:"POST",body:JSON.stringify({action:"READ",releaseId:id})}));
 }finally{confirm.mockRestore();}
});
