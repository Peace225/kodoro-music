import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {PublicExcerptButton} from "../PublicExcerptButton";
const id="11111111-1111-4111-8111-111111111111";
const native=global.fetch;
afterEach(()=>{global.fetch=native;});
test("free excerpt loads from dedicated public derivative route only",async()=>{
 global.fetch=jest.fn().mockResolvedValue({ok:true,headers:new Headers({"content-type":"audio/mpeg"})});
 const view=render(<PublicExcerptButton recordingId={id}/>);
 fireEvent.click(await screen.findByRole("button",{name:"Écouter l’extrait gratuit"}));
 await screen.findByText("Extrait · 30 secondes maximum");
 expect(view.container.querySelector("audio")).toHaveAttribute("src","/api/local-catalog/preview?recordingId="+id);
 fireEvent.click(screen.getByRole("button",{name:"Fermer l’extrait"}));
 expect(view.container.querySelector("audio")).toBeNull();
});
test("unauthorized excerpt does not create an audio element",async()=>{
 global.fetch=jest.fn().mockResolvedValue({ok:false});
 const view=render(<PublicExcerptButton recordingId={id}/>);
 await waitFor(()=>expect(global.fetch).toHaveBeenCalled());
 expect(screen.queryByRole("button",{name:"Écouter l’extrait gratuit"})).toBeNull();
 expect(view.container.querySelector("audio")).toBeNull();
});

test("homepage control honestly shows unavailable until a derivative is ready",async()=>{
 global.fetch=jest.fn().mockResolvedValue({ok:false,status:404});
 const view=render(<PublicExcerptButton recordingId={id} appearance="hero"/>);
 expect(await screen.findByRole("button",{name:"Extrait indisponible"})).toBeDisabled();
 expect(view.container.querySelector("audio")).toBeNull();
});
