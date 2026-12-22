import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {PurchasedAudioPlayer} from "../PurchasedAudioPlayer";
const id="11111111-1111-4111-8111-111111111111",rec="22222222-2222-4222-8222-222222222222";
const native=global.fetch;
afterEach(()=>{global.fetch=native;});
test("loads private tracks on demand, creates only a same-origin player and closes it",async()=>{
 const request=jest.fn().mockResolvedValue({ok:true,json:async()=>({purchaseId:id,simulation:true,items:[{recordingId:rec,title:"Titre privé",trackNumber:1,durationSeconds:3}]})});
 global.fetch=request;
 const view=render(<PurchasedAudioPlayer purchaseId={id}/>);
 expect(request).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Écouter mon achat"}));
 fireEvent.click(await screen.findByRole("button",{name:"1. Titre privé"}));
 const audio=view.container.querySelector("audio");
 expect(audio?.getAttribute("src")).toBe("/api/local-listener/purchased-audio?purchaseId="+id+"&recordingId="+rec);
 expect(audio).toHaveAttribute("controlsList","nodownload noremoteplayback");
 expect(screen.queryByRole("link")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Fermer le lecteur"}));
 expect(view.container.querySelector("audio")).toBeNull();
});
test("denied purchase exposes no player",async()=>{
 global.fetch=jest.fn().mockResolvedValue({ok:false,status:404});
 const view=render(<PurchasedAudioPlayer purchaseId={id}/>);
 fireEvent.click(screen.getByRole("button",{name:"Écouter mon achat"}));
 await waitFor(()=>expect(screen.getByRole("alert")).toBeInTheDocument());
 expect(view.container.querySelector("audio")).toBeNull();
});
