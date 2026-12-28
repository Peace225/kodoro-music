import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {AcademyWorkspace} from "../AcademyWorkspace";
import {useListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const member=useListenerAccount as jest.Mock;
const id="00000000-0000-4000-8000-000000000001",course={id,title:"Cours QA",summary:"Cours de test",category:"PRODUCTION",level:"BEGINNER",lessonCount:2};
const flags={free:true,paymentEnabled:false,certificationEnabled:false};
const lessons=[{title:"Première",content:"Texte pédagogique de test original."},{title:"Deuxième",content:"Deuxième texte de test original."}];
const mock=jest.fn();beforeEach(()=>{mock.mockReset();global.fetch=mock;});afterEach(()=>jest.restoreAllMocks());
test("catalog published from API, guest must connect",async()=>{
 member.mockReturnValue({status:"guest"});mock.mockResolvedValue({ok:true,json:async()=>({courses:[course],...flags})});render(<AcademyWorkspace/>);
 expect(await screen.findByText("Cours QA")).toBeInTheDocument();expect(screen.getByRole("link",{name:"Se connecter pour s’inscrire"})).toBeInTheDocument();
 expect(screen.queryByText("Texte pédagogique de test original.")).not.toBeInTheDocument();
});
test("explicit enrollment and sequential completion use the real request",async()=>{
 member.mockReturnValue({status:"authenticated",profile:{userId:"qa"}});
 mock.mockImplementation(async(url:string,init:RequestInit)=>{const b=JSON.parse(String(init.body));
 const c={...course,status:"PUBLISHED",completedCount:b.action==="COMPLETE"?1:0};
 return{ok:true,json:async()=>url==="/api/local-academy"?{courses:[course],...flags}:b.action==="READ"?{courses:[],detail:null,...flags}:{courses:[c],detail:{...c,lessons},...flags}}});
 render(<AcademyWorkspace/>);
 fireEvent.click(await screen.findByRole("button",{name:/S’inscrire gratuitement/}));
 fireEvent.click(screen.getByRole("button",{name:"Confirmer mon inscription"}));
 expect(await screen.findByText("Texte pédagogique de test original.")).toBeInTheDocument();
 expect(screen.queryByText("Deuxième texte de test original.")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"J’ai terminé cette leçon"}));
 expect(await screen.findByText("Deuxième texte de test original.")).toBeInTheDocument();
 await waitFor(()=>expect(mock.mock.calls.some(c=>JSON.parse(c[1].body).action==="COMPLETE"&&JSON.parse(c[1].body).lessonNumber===1)).toBe(true));
});
