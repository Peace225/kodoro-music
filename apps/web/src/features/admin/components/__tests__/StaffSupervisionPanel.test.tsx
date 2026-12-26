import {fireEvent,render,screen} from "@testing-library/react";
import {StaffSupervisionPanel} from "../StaffSupervisionPanel";
import {summary} from "../../services/__tests__/supervision-fixture";
const native=global.fetch,api=jest.fn(),select=jest.fn();
beforeEach(()=>{api.mockReset();select.mockReset();global.fetch=api;});afterEach(()=>{global.fetch=native;});
test("shows actual aggregate numbers, review shortcuts and audit",async()=>{
 api.mockResolvedValue({ok:true,json:async()=>summary});render(<StaffSupervisionPanel select={select}/>);
 expect(await screen.findByText("Auditeurs actifs")).toBeInTheDocument();
 expect(screen.getByText("0 FCFA")).toBeInTheDocument();expect(screen.getByText("Professionnels · qa-admin")).toBeInTheDocument();
 const links=screen.getAllByRole("button",{name:"Traiter les demandes"});
 fireEvent.click(links[1]!);expect(select).toHaveBeenCalledWith("professionalRequests");
 expect(api.mock.calls[0][0]).toBe("/api/local-staff/supervision");
});
test("bad totals do not produce zero placeholders; refresh reads again",async()=>{
 api.mockResolvedValueOnce({ok:true,json:async()=>({...summary,professional:{...summary.professional,total:"100"}})}).mockResolvedValueOnce({ok:true,json:async()=>summary});
 render(<StaffSupervisionPanel select={select}/>);expect(await screen.findByRole("alert")).toBeInTheDocument();expect(screen.queryByText("Auditeurs actifs")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Actualiser les chiffres"}));expect(await screen.findByText("Auditeurs actifs")).toBeInTheDocument();
});
test("finance integrity failure displays an alert without simulated amounts",async()=>{
 api.mockResolvedValue({ok:true,json:async()=>({...summary,finance:{state:"INTEGRITY"}})});
 render(<StaffSupervisionPanel select={select}/>);expect(await screen.findByRole("alert")).toHaveTextContent("Anomalie d’intégrité");
 expect(screen.queryByText("0 FCFA")).not.toBeInTheDocument();
});
