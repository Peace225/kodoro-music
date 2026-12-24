import {render,screen,within,fireEvent} from "@testing-library/react";
import {StaffFinancePanel} from "../StaffFinancePanel";
const summary={currency:"XAF",simulation:{offersEnabled:"1",purchases:"2",activeRights:"1",simulatedGross:"1000",charged:"0"},ledger:{sales:"1",reversed:"0",gross:"500",fees:"10",taxes:"0",commission:"98",artistNet:"392",pending:"392",available:"0"},unverifiedBeneficiaries:"1",withdrawalThreshold:5000,paymentEnabled:false,payoutEnabled:false};
const native=global.fetch;
afterEach(()=>{global.fetch=native;});
test("real register and test sales are distinct; no payout action is enabled",async()=>{
 global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>summary});
 render(<StaffFinancePanel/>);
 const register=await screen.findByRole("region",{name:"Registre de ventes confirmées"});
 const simulation=screen.getByRole("region",{name:"Achats de démonstration"});
 expect(within(register).getByText("500 FCFA")).toBeInTheDocument();
 expect(within(simulation).getByText(/1\s?000 FCFA/)).toBeInTheDocument();
 expect(within(simulation).getByText("0 FCFA")).toBeInTheDocument();
 expect(screen.getByText("Retraits désactivés")).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/payer|retirer|verser/i})).toBeNull();
 expect(JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)).toEqual({action:"READ"});
});
test("bad reconciliation is not shown as a zero balance, including after refresh",async()=>{
 global.fetch=jest.fn().mockResolvedValueOnce({ok:true,json:async()=>summary}).mockResolvedValueOnce({ok:true,json:async()=>({...summary,ledger:{...summary.ledger,gross:"999"}})});
 render(<StaffFinancePanel/>);
 await screen.findByRole("region",{name:"Registre de ventes confirmées"});
 fireEvent.click(screen.getByRole("button",{name:"Actualiser le suivi"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Aucun montant");
 expect(screen.queryByRole("region",{name:"Registre de ventes confirmées"})).toBeNull();
});
