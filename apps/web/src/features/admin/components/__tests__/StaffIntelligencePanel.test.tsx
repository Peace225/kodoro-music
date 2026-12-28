import {fireEvent,render,screen} from "@testing-library/react";
import {StaffIntelligencePanel} from "../StaffIntelligencePanel";
import {sample} from "../../services/__tests__/intelligence-fixture";
const native=global.fetch,api=jest.fn();
beforeEach(()=>{api.mockReset();global.fetch=api;});afterEach(()=>{global.fetch=native;});
test("shows both engines and real aggregate anomaly, explicitly not models or automatic sanctions",async()=>{
 api.mockResolvedValue({ok:true,json:async()=>sample});render(<StaffIntelligencePanel/>);
 expect(await screen.findByText("Audio Intelligence")).toBeInTheDocument();
 expect(screen.getByText("Fraud Intelligence")).toBeInTheDocument();
 expect(screen.getByText("Groupes de fichiers identiques")).toBeInTheDocument();
 expect(screen.getByRole("alert")).toHaveTextContent("Anomalie d’intégrité");
 expect(screen.getByText(/Aucun modèle de fraude activé/)).toBeInTheDocument();
 expect(api.mock.calls[0][0]).toBe("/api/local-staff/intelligence");
});
test("bad aggregate hides results; retry then display",async()=>{
 api.mockResolvedValueOnce({ok:true,json:async()=>({...sample,audio:{...sample.audio,passed:"20"}})}).mockResolvedValueOnce({ok:true,json:async()=>sample});
 render(<StaffIntelligencePanel/>);
 expect(await screen.findByRole("alert")).toHaveTextContent("Signaux indisponibles");
 expect(screen.queryByText("Audio Intelligence")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Actualiser les signaux"}));
 expect(await screen.findByText("Audio Intelligence")).toBeInTheDocument();
});
