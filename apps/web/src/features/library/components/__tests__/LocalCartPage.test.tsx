import "@testing-library/jest-dom";
import {act,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {LocalCartPage} from "../LocalCartPage";
import {AddCartButton,CartHeaderLink} from "../LocalCartControls";
import {addCartItem,removeCartItems,type CartItem} from "../../services/local-cart-store";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const id="11111111-1111-4111-8111-111111111111",id2="22222222-2222-4222-8222-222222222222";
const a:CartItem={releaseId:id,slug:"qa-title",title:"QA Single",amount:500,currency:"XAF"};
const b:CartItem={releaseId:id2,slug:"qa-album",title:"QA EP",amount:1000,currency:"XAF"};
const guest={status:"guest",profile:null} as ListenerAccount;
const hook=jest.mocked(useListenerAccount),saved=global.fetch;
function quote(releaseId:string,privateRead=false,owned=false){
 const q={releaseId,available:true,amount:releaseId===id?500:1000,currency:"XAF",chargedAmount:0,simulation:true};
 return {ok:true,json:async()=>privateRead?{...q,acquired:owned,purchaseId:owned?id:null}:q} as Response;
}
beforeEach(()=>{hook.mockReturnValue(guest);removeCartItems([id,id2]);global.fetch=jest.fn();});
afterEach(()=>{act(()=>removeCartItems([id,id2]));global.fetch=saved;});
test("add from a release, badge updates and cart removes without requiring login",async()=>{
 const f=jest.mocked(global.fetch);f.mockResolvedValue(quote(id));
 render(<><CartHeaderLink/><AddCartButton item={a}/><LocalCartPage/></>);
 expect(screen.getByRole("button",{name:"Panier (0)"})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Ajouter au panier · QA Single"}));
 expect(screen.getByRole("button",{name:"Panier (1)"})).toBeInTheDocument();
 expect(await screen.findByRole("link",{name:"Passer à la commande"})).toHaveAttribute("href","/library/checkout");
 expect(addCartItem(a)).toBe("EXISTS");
 await waitFor(()=>expect(screen.getByRole("complementary",{name:"Résumé du panier"})).toHaveTextContent("500 FCFA"));
 fireEvent.click(screen.getByRole("button",{name:"Retirer QA Single"}));
 expect(screen.getByRole("button",{name:"Panier (0)"})).toBeInTheDocument();
 expect(screen.getByText("Ton panier est vide.")).toBeInTheDocument();
});
test("authenticated checkout sums fresh prices and confirms one grouped request",async()=>{
 hook.mockReturnValue({...guest,status:"authenticated",profile:{userId:id} as ListenerAccount["profile"]});
 addCartItem(a);addCartItem(b);
 const f=jest.mocked(global.fetch);
 f.mockImplementation(async(url,init)=>{
  const body=JSON.parse(String(init?.body));
  if(String(url).endsWith("local-cart"))return {ok:true,json:async()=>({items:[{releaseId:id,purchaseId:id,amount:500},{releaseId:id2,purchaseId:id2,amount:1000}],total:1500,currency:"XAF",chargedAmount:0,simulation:true})} as Response;
  return quote(body.releaseId,true);
 });
 render(<LocalCartPage mode="checkout"/>);
 const button=screen.getByRole("button",{name:"Confirmer l’achat simulé"});
 expect(button).toBeDisabled();
 const check=screen.getByRole("checkbox",{name:/Je confirme cet achat/});
 await waitFor(()=>expect(check).toBeEnabled());
 expect(button).toBeDisabled();
 fireEvent.click(check);
 expect(button).toBeEnabled();
 fireEvent.click(button);
  expect(await screen.findByRole("link",{name:"Mes achats"})).toHaveAttribute("href","/library/purchases");
  expect(f.mock.calls.filter(([u])=>String(u).endsWith("local-cart"))).toHaveLength(1);
  const request=JSON.parse(String(f.mock.calls.find(([u])=>String(u).endsWith("local-cart"))?.[1]?.body));
  expect(request).toEqual({items:[{releaseId:id,expectedAmount:500},{releaseId:id2,expectedAmount:1000}],expectedTotal:1500,confirm:"PANIER-SIMULE"});
});
test("already acquired or unavailable titles prevent checkout",async()=>{
 hook.mockReturnValue({...guest,status:"authenticated",profile:{userId:id} as ListenerAccount["profile"]});
 addCartItem(a);jest.mocked(global.fetch).mockResolvedValue(quote(id,true,true));
 render(<LocalCartPage mode="checkout"/>);
 await screen.findByText(/Déjà dans Mes achats/);
 expect(screen.getByRole("button",{name:"Confirmer l’achat simulé"})).toBeDisabled();
});

test("clicking the icon shows a compact preview, permits removal and closes on Escape",()=>{
 render(<><CartHeaderLink/><AddCartButton item={a}/></>);
 const icon=screen.getByRole("button",{name:"Panier (0)"});
 expect(icon).toHaveAttribute("aria-expanded","false");
 expect(icon.querySelector("span")).toBeNull();
 fireEvent.click(icon);
 expect(screen.getByRole("region",{name:"Aperçu du panier"})).toHaveTextContent("Ton panier est vide.");
 expect(screen.getByRole("link",{name:"Découvrir les titres"})).toHaveAttribute("href","/catalog");
 expect(screen.queryByText("Sous-total estimé")).toBeNull();
 expect(screen.queryByRole("link",{name:"Voir mon panier"})).toBeNull();
 act(()=>addCartItem(a));
 expect(screen.getByRole("button",{name:"Panier (1)"})).toHaveAttribute("aria-expanded","true");
 expect(screen.getByRole("region",{name:"Aperçu du panier"})).toHaveTextContent("QA Single");
 expect(screen.getByRole("region",{name:"Aperçu du panier"})).toHaveTextContent("500 FCFA");
 expect(screen.getByRole("link",{name:"Voir mon panier"})).toHaveAttribute("href","/library/cart");
 fireEvent.click(screen.getByRole("button",{name:"Retirer du panier · QA Single"}));
 expect(screen.getByRole("button",{name:"Panier (0)"}).querySelector("span")).toBeNull();
 expect(screen.getByRole("link",{name:"Découvrir les titres"})).toBeInTheDocument();
 expect(screen.queryByText("Sous-total estimé")).toBeNull();
 fireEvent.keyDown(document,{key:"Escape"});
 expect(screen.queryByRole("region",{name:"Aperçu du panier"})).toBeNull();
 expect(icon).toHaveFocus();
});

test("guest checkout requires login and returns to selected order",async()=>{
 addCartItem(a);jest.mocked(global.fetch).mockResolvedValue(quote(id));
 render(<LocalCartPage mode="checkout" only={id}/>);
 expect(await screen.findByRole("link",{name:"Connexion pour acheter"})).toHaveAttribute("href","/register/phone?returnTo=%2Flibrary%2Fcheckout%3Fonly%3D"+id);
 expect(screen.queryByRole("button",{name:"Confirmer l’achat simulé"})).toBeNull();
 expect(jest.mocked(global.fetch).mock.calls.every(([,init])=>!init?.method||init.method==="GET")).toBe(true);
});
test("only the selected title is purchased, not the rest of the basket",async()=>{
 hook.mockReturnValue({...guest,status:"authenticated",profile:{userId:id} as ListenerAccount["profile"]});
 addCartItem(a);addCartItem(b);
 const f=jest.mocked(global.fetch);
 f.mockImplementation(async(url,init)=>{
  if(String(url).endsWith("local-cart"))return {ok:true,json:async()=>({items:[{releaseId:id,purchaseId:id,amount:500}],total:500,currency:"XAF",chargedAmount:0,simulation:true})} as Response;
  return quote(JSON.parse(String(init?.body)).releaseId,true);
 });
 render(<LocalCartPage mode="checkout" only={id}/>);
 await waitFor(()=>expect(screen.getByRole("checkbox")).toBeEnabled());
 expect(screen.queryByText("QA EP")).toBeNull();
 fireEvent.click(screen.getByRole("checkbox"));
 fireEvent.click(screen.getByRole("button",{name:"Confirmer l’achat simulé"}));
 await screen.findByRole("link",{name:"Mes achats"});
 const call=f.mock.calls.find(([u])=>String(u).endsWith("local-cart"));
 expect(JSON.parse(String(call?.[1]?.body)).items).toEqual([{releaseId:id,expectedAmount:500}]);
 expect(addCartItem(b)).toBe("EXISTS");
});
test("price refresh clears prior consent and no request is sent before renewed consent",async()=>{
 hook.mockReturnValue({...guest,status:"authenticated",profile:{userId:id} as ListenerAccount["profile"]});
 addCartItem(a);const f=jest.mocked(global.fetch);f.mockResolvedValue(quote(id,true));
 render(<LocalCartPage mode="checkout"/>);
 const checkbox=screen.getByRole("checkbox"),button=screen.getByRole("button",{name:"Confirmer l’achat simulé"});
 await waitFor(()=>expect(checkbox).toBeEnabled());fireEvent.click(checkbox);expect(button).toBeEnabled();
 fireEvent.click(screen.getByRole("button",{name:"Actualiser les offres"}));
 expect(button).toBeDisabled();
 await waitFor(()=>expect(checkbox).toBeEnabled());expect(checkbox).not.toBeChecked();expect(button).toBeDisabled();
 expect(f.mock.calls.some(([u])=>String(u).endsWith("local-cart"))).toBe(false);
});
