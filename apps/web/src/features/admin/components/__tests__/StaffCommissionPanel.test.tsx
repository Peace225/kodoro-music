import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {StaffCommissionPanel} from "../StaffCommissionPanel";
const first={version:1,platformPercent:20,artistPercent:80,withdrawalThreshold:5000,recordedAt:"2026-12-24T14:35:00.000Z",recordedBy:"Initialisation"};
const snapshot={currency:"XAF",mode:"LOCAL_PLANNING",paymentEnabled:false,payoutEnabled:false,history:[first]};
const next={...first,version:2,platformPercent:25,artistPercent:75,withdrawalThreshold:6000,recordedBy:"kodoro-admin"};
const native=global.fetch;
afterEach(()=>{global.fetch=native;});
test("super-admin can prepare and confirm a new version, older versions remain",async()=>{
 const backend=jest.fn().mockResolvedValueOnce({ok:true,json:async()=>snapshot}).mockResolvedValueOnce({ok:true,json:async()=>({...snapshot,history:[next,first]})});
 global.fetch=backend;render(<StaffCommissionPanel/>);
 const field=await screen.findByLabelText("Commission KÖDÖRÖ (%)");
 expect(field).toHaveValue(20);
 const save=screen.getByRole("button",{name:"Enregistrer la nouvelle règle"});
 expect(save).toBeDisabled();
 fireEvent.change(field,{target:{value:"25"}});
 fireEvent.change(screen.getByLabelText("Seuil de retrait prévu (FCFA)"),{target:{value:"6000"}});
 expect(screen.getByText(/Artiste : 375 FCFA/)).toBeInTheDocument();
 expect(save).toBeDisabled();fireEvent.click(screen.getByRole("checkbox"));
 fireEvent.click(save);
 expect(await screen.findByText("Nouvelle version de préparation enregistrée.")).toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"SAVE",expectedVersion:1,platformPercent:25,withdrawalThreshold:6000,confirmed:true});
 expect(screen.getByText(/Version 1 · 80% artiste/)).toBeInTheDocument();
});
test("invalid values and conflict cannot silently overwrite",async()=>{
 const backend=jest.fn().mockResolvedValueOnce({ok:true,json:async()=>snapshot}).mockResolvedValueOnce({ok:false,status:409});
 global.fetch=backend;render(<StaffCommissionPanel/>);
 const field=await screen.findByLabelText("Commission KÖDÖRÖ (%)");
 fireEvent.change(field,{target:{value:"100"}});
 expect(screen.getByRole("button",{name:"Enregistrer la nouvelle règle"})).toBeDisabled();
 fireEvent.change(field,{target:{value:"25"}});fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByRole("button",{name:"Enregistrer la nouvelle règle"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("règle plus récente");
 await waitFor(()=>expect(screen.queryByLabelText("Commission KÖDÖRÖ (%)")).toBeNull());
});

test("preview amount and reset remain local until an explicitly confirmed save",async()=>{
 const backend=jest.fn().mockResolvedValue({ok:true,json:async()=>snapshot});global.fetch=backend;
 render(<StaffCommissionPanel/>);
 const field=await screen.findByLabelText("Commission KÖDÖRÖ (%)");
 fireEvent.change(screen.getByLabelText("Ajuster la commission"),{target:{value:"30"}});
 expect(field).toHaveValue(30);
 fireEvent.click(screen.getByRole("button",{name:/1\s?000 FCFA/}));
 expect(screen.getByText(/Artiste : 700 FCFA/)).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Enregistrer la nouvelle règle"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Annuler"}));
 expect(field).toHaveValue(20);
 expect(screen.getByText(/Artiste : 800 FCFA/)).toBeInTheDocument();
 expect(backend).toHaveBeenCalledTimes(1);
});
