import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {usePathname} from "next/navigation";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ProfessionalWorkspaceShell} from "../ProfessionalWorkspaceShell";
jest.mock("next/navigation",()=>({usePathname:jest.fn()}));
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const path=jest.mocked(usePathname),account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile"|"logout">|null),logout=jest.fn();
beforeEach(()=>{path.mockReturnValue("/business/professional");account.mockReturnValue({status:"guest",profile:null,logout});logout.mockReset();});
test("professional guest header only offers navigation and sign-in",()=>{
 render(<ProfessionalWorkspaceShell><h1>Dashboard</h1></ProfessionalWorkspaceShell>);
 expect(screen.getByRole("link",{name:"Accueil"})).toHaveAttribute("href","/");
 expect(screen.getByRole("link",{name:"Connexion"})).toHaveAttribute("href","/login");
 expect(screen.getByRole("link",{name:"KÖDÖRÖ MUSIC, Espace professionnel"})).toHaveAttribute("href","/business");
 expect(screen.queryByText(/panier/i)).not.toBeInTheDocument();
});
test("authenticated organization can log out using the existing private account",async()=>{
 path.mockReturnValue("/business/organization");account.mockReturnValue({status:"authenticated",profile:{userId:"a",username:"pro",displayName:"Test"} as ListenerAccount["profile"],logout});
 logout.mockResolvedValue(undefined);render(<ProfessionalWorkspaceShell><h1>Dashboard</h1></ProfessionalWorkspaceShell>);
 expect(screen.getByRole("link",{name:"KÖDÖRÖ MUSIC, Espace organisation"})).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Déconnexion"}));await waitFor(()=>expect(logout).toHaveBeenCalledTimes(1));
});
