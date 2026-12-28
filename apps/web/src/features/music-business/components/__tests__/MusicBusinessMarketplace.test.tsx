import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {MusicBusinessMarketplace} from "../MusicBusinessMarketplace";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const member=useListenerAccount as jest.Mock;
const offer={id:"00000000-0000-4000-8000-000000000001",providerKind:"PROFESSIONAL",displayName:"Studio QA",countryCode:"CI",title:"Mixage QA",description:"Service choisi",priceMode:"FIXED",amount:1500,currency:"XOF",status:"ACTIVE"};
const fixture={offers:[],incoming:[],outgoing:[],paymentsEnabled:false};
const mocked=jest.fn();
beforeEach(()=>{mocked.mockReset();global.fetch=mocked;});
afterEach(()=>jest.restoreAllMocks());
test("guest can view public offer but must login to request",async()=>{
 member.mockReturnValue({status:"guest"});
 mocked.mockResolvedValue({ok:true,json:async()=>({offers:[offer],paymentsEnabled:false})});
 render(<MusicBusinessMarketplace/>);
 expect(await screen.findByText("Mixage QA")).toBeInTheDocument();
 expect(screen.getByRole("link",{name:"Connexion pour demander une collaboration"})).toBeInTheDocument();
 expect(screen.queryByText("Mon espace marketplace")).not.toBeInTheDocument();
});
test("signed-in member must confirm private request explicitly",async()=>{
 member.mockReturnValue({status:"authenticated",profile:{userId:"test"}});
 mocked.mockImplementation(async(url:string)=>({ok:true,json:async()=>url==="/api/local-business"?{offers:[offer],paymentsEnabled:false}:fixture}));
 render(<MusicBusinessMarketplace/>);
 fireEvent.click(await screen.findByRole("button",{name:"Demander une collaboration"}));
 fireEvent.change(screen.getByLabelText("Nom de présentation"),{target:{value:"Auditeur QA"}});
 fireEvent.change(screen.getByLabelText(/Décris ton projet/),{target:{value:"Demande de mixage"}});
 const button=screen.getByRole("button",{name:"Envoyer la demande"});expect(button).toBeDisabled();
 fireEvent.click(screen.getByLabelText(/Je confirme l’envoi/));fireEvent.click(button);
 await waitFor(()=>expect(mocked.mock.calls.some(c=>JSON.parse(c[1].body).action==="REQUEST"&&JSON.parse(c[1].body).confirm===true)).toBe(true));
});
