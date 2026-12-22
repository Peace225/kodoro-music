import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {LocalPreviewControls} from "../LocalPreviewControls";
const id="11111111-1111-4111-8111-111111111111",native=global.fetch;
afterEach(()=>{global.fetch=native;});
test("requires explicit rights and reference before authorizing a public excerpt",async()=>{
 const fetcher=jest.fn().mockResolvedValueOnce({ok:true,json:async()=>({publicationId:id,enabled:false,readyTracks:0,totalTracks:1})})
  .mockResolvedValueOnce({ok:true,json:async()=>({publicationId:id,enabled:true,readyTracks:0,totalTracks:1})});
 global.fetch=fetcher;
 render(<LocalPreviewControls publicationId={id}/>);
 expect(fetcher).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Gérer les extraits"}));
 const authorize=await screen.findByRole("button",{name:"Autoriser les extraits"});
 expect(authorize).toBeDisabled();
 fireEvent.change(screen.getByLabelText("Référence de l’autorisation de diffusion d’extraits"),{target:{value:"Contrat QA"}});
 expect(authorize).toBeDisabled();
 fireEvent.click(screen.getByRole("checkbox"));
 expect(authorize).toBeEnabled();
 fireEvent.click(authorize);
 await waitFor(()=>expect(screen.getByText("0 / 1 extrait(s) prêts · 30 secondes maximum.")).toBeInTheDocument());
 expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({action:"ENABLE",publicationId:id,rightsAttested:true,rightsReference:"Contrat QA"});
});
