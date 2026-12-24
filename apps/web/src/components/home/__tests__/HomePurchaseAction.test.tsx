import "@testing-library/jest-dom";
import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {HomePurchaseAction} from "../HomePurchaseAction";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const id="11111111-1111-4111-8111-111111111111",slug="local-test-song",title="Titre test";
const guest={status:"guest"} as ListenerAccount;
const offer={releaseId:id,available:true,amount:500,currency:"XAF",chargedAmount:0,simulation:true};
const native=global.fetch,hook=jest.mocked(useListenerAccount);
beforeEach(()=>{hook.mockReturnValue(guest);global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>offer});});
afterEach(()=>{global.fetch=native;});
test("homepage guest sees verified price and begins login only after buying intent",async()=>{
 render(<HomePurchaseAction releaseId={id} slug={slug} title={title}/>);
 const buy=await screen.findByRole("button",{name:"Acheter · 500 FCFA · Titre test"});
 expect(screen.queryByText("Découvrir la sortie")).not.toBeInTheDocument();
 expect(screen.queryByRole("link",{name:/Connexion ou inscription/})).toBeNull();
 fireEvent.click(buy);
 expect(screen.getByRole("link",{name:/Connexion ou inscription/})).toHaveAttribute("href","/register/phone?returnTo=%2Fcatalog%2Freleases%2F"+slug);
 expect(global.fetch).toHaveBeenCalledTimes(1);
 expect(global.fetch).toHaveBeenCalledWith("/api/local-catalog/offer?releaseId="+id,expect.objectContaining({method:"GET",credentials:"omit"}));
});
test("signed-in listener reaches private confirmation, no automatic purchase",async()=>{
 hook.mockReturnValue({...guest,status:"authenticated"});
 render(<HomePurchaseAction releaseId={id} slug={slug} title={title} compact/>);
 expect(await screen.findByRole("link",{name:"Acheter · 500 FCFA · Titre test"})).toHaveAttribute("href","/catalog/releases/"+slug+"#achat");
 expect(global.fetch).toHaveBeenCalledTimes(1);
});
test("inactive offer or unavailable server leaves discovery without pretending there is a price",async()=>{
 jest.mocked(global.fetch).mockResolvedValueOnce({ok:true,json:async()=>({...offer,available:false,amount:null})} as Response);
 const r=render(<HomePurchaseAction releaseId={id} slug={slug} title={title}/>);
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 expect(screen.getByRole("link",{name:/Découvrir la sortie/})).toHaveAttribute("href","/catalog/releases/"+slug);
 expect(screen.queryByRole("button",{name:/Acheter/})).toBeNull();
 r.unmount();
 jest.mocked(global.fetch).mockResolvedValueOnce({ok:false} as Response);
 render(<HomePurchaseAction releaseId={id} slug={slug} title={title}/>);
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(2));
 expect(screen.queryByRole("button",{name:/Acheter/})).toBeNull();
});
