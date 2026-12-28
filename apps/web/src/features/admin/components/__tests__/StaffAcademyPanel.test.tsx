import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {StaffAcademyPanel} from "../StaffAcademyPanel";
const id="00000000-0000-4000-8000-000000000001",version="00000000-0000-4000-8000-000000000002",newVersion="00000000-0000-4000-8000-000000000003";
const flags={paymentEnabled:false,certificationEnabled:false};
const draft={id,version,title:"Cours QA",summary:"Résumé original",category:"PRODUCTION",level:"BEGINNER",status:"DRAFT",lessons:[{title:"Introduction",content:"Leçon de test originale et gratuite."}],enrolled:"0",completed:"0"};
const mock=jest.fn();
beforeEach(()=>{mock.mockReset();global.fetch=mock;});
test("super admin publication requires explicit rights attestation",async()=>{
 mock.mockImplementation(async(_url:string,init:RequestInit)=>{const body=JSON.parse(String(init.body));return{ok:true,json:async()=>body.action==="LIST"?{courses:[draft],changedId:null,...flags}:{courses:[{...draft,status:"PUBLISHED",version:newVersion}],changedId:id,...flags}}});
 render(<StaffAcademyPanel/>);fireEvent.click(await screen.findByRole("button",{name:"Publier"}));
 const btn=screen.getByRole("button",{name:"Publier gratuitement"});expect(btn).toBeDisabled();
 fireEvent.click(screen.getByLabelText(/Je confirme disposer des droits/));fireEvent.click(btn);
 await waitFor(()=>expect(mock.mock.calls.some(c=>JSON.parse(c[1].body).action==="PUBLISH"&&JSON.parse(c[1].body).rightsAttested===true)).toBe(true));
 expect(await screen.findByText("Publié")).toBeInTheDocument();
});
