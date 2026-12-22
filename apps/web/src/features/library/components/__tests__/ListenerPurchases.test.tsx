import {act,render,screen,waitFor} from "@testing-library/react";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ListenerPurchasesPage} from "../ListenerPurchasesPage";
import {loadPurchases} from "../../services/listener-purchases-api";
import type {PurchasesPage} from "../../services/listener-purchases-contract";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/listener-purchases-api",()=>({loadPurchases:jest.fn()}));
const hook=useListenerAccount as jest.Mock;
const load=loadPurchases as jest.MockedFunction<typeof loadPurchases>;
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const preview:PurchasesPage={items:[{id,title:"Album privé",releaseType:"ALBUM",acquiredAt:"2026-12-22T00:00:00.000Z",simulation:false,simulatedAmount:null}],
  nextCursor:null,playbackEnabled:false};
beforeEach(()=>{hook.mockReset();load.mockReset();});

test("le visiteur est invité à se connecter sans lecture de la bibliothèque",()=>{
  hook.mockReturnValue({status:"guest"});
  render(<ListenerPurchasesPage/>);
  expect(screen.getByRole("link",{name:/connecte-toi/i})).toHaveAttribute("href","/login");
  expect(load).not.toHaveBeenCalled();
});
test("un compte connecté voit sa sortie, sans export ni bouton de lecture",async()=>{
  hook.mockReturnValue({status:"authenticated",profile:{userId:"listener-A"}});
  load.mockResolvedValue(preview);
  render(<ListenerPurchasesPage/>);
  expect(await screen.findByRole("heading",{name:"Album privé"})).toBeInTheDocument();
  expect(screen.getByText("Lecture pas encore activée")).toBeInTheDocument();
  expect(screen.queryByRole("button",{name:/télécharger|partager|écouter/i})).not.toBeInTheDocument();
});
test("un retour de l’ancien compte est ignoré après changement de session",async()=>{
  hook.mockReturnValue({status:"authenticated",profile:{userId:"listener-A"}});
  let finish!: (page:PurchasesPage)=>void;
  load.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}))
    .mockResolvedValueOnce({items:[],nextCursor:null,playbackEnabled:false});
  const view=render(<ListenerPurchasesPage/>);
  await waitFor(()=>expect(load).toHaveBeenCalledTimes(1));
  const signal=load.mock.calls[0]?.[1];
  hook.mockReturnValue({status:"authenticated",profile:{userId:"listener-B"}});
  view.rerender(<ListenerPurchasesPage/>);
  await act(async()=>finish(preview));
  expect(signal?.aborted).toBe(true);
  expect(await screen.findByText(/aucun achat/)).toBeInTheDocument();
  expect(screen.queryByText("Album privé")).not.toBeInTheDocument();
});
