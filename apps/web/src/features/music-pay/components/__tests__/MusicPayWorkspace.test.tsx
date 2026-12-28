import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {MusicPayWorkspace} from "../MusicPayWorkspace";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const member=useListenerAccount as jest.Mock;
const zeros={purchases:"0",gross:"0",commission:"0",net:"0"};
const payload={simulation:true,paymentEnabled:false,payoutEnabled:false,threshold:5000,illustrativeCommissionPercent:20,xaf:{...zeros,items:[]},xof:{...zeros,enabled:false},quote:null};
const mock=jest.fn();beforeEach(()=>{mock.mockReset();global.fetch=mock;});
afterEach(()=>jest.restoreAllMocks());
test("guest never accesses private finance",()=>{
 member.mockReturnValue({status:"guest"});render(<MusicPayWorkspace/>);
 expect(screen.getByRole("link",{name:"Se connecter"})).toBeInTheDocument();expect(mock).not.toHaveBeenCalled();
});
test("empty snapshot displays zero and quote cannot debit",async()=>{
 member.mockReturnValue({status:"authenticated",profile:{userId:"qa"}});
 mock.mockImplementation(async(_url:string,init:RequestInit)=>{const input=JSON.parse(String(init.body));return{ok:true,json:async()=>input.action==="READ"?payload:{...payload,quote:{currency:"XAF",amount:5000,threshold:5000,eligible:false,reason:"INSUFFICIENT_SIMULATION",simulatedDebit:0,realDebit:0,providerFee:null,transferEnabled:false}}};});
 render(<MusicPayWorkspace/>);
 expect(await screen.findByText("Aucun achat simulé attribué à tes sorties musicales.")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Calculer sans effectuer de retrait"}));
 expect(await screen.findByText("Simulation non éligible")).toBeInTheDocument();
 await waitFor(()=>expect(mock.mock.calls.some(c=>JSON.parse(c[1].body).action==="QUOTE")).toBe(true));
 expect(screen.getByText(/Débit réel : 0 FCFA/)).toBeInTheDocument();
});
test("unapproved artist no data exposure",async()=>{
 member.mockReturnValue({status:"authenticated",profile:{userId:"qa"}});
 mock.mockResolvedValue({ok:false,status:403});render(<MusicPayWorkspace/>);
 expect(await screen.findByRole("alert")).toHaveTextContent("Ton compte artiste doit être approuvé");
 expect(screen.queryByText("Part artiste simulée")).not.toBeInTheDocument();
});
