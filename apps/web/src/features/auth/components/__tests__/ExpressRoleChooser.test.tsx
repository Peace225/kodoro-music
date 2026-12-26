import { fireEvent,render,screen } from "@testing-library/react";
import {ExpressRoleChooser} from "../ExpressRoleChooser";
import {useListenerAccount,type ListenerAccount} from "../ListenerAccountProvider";
import {safeSignupRole,signupDestination,signupPhoneHref} from "../../data/workspace-signup";
jest.mock("../ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null);
beforeEach(()=>account.mockReturnValue({status:"guest",profile:null}));
test("professional card replaces the old lengthy registration form",()=>{
 render(<ExpressRoleChooser/>);
 fireEvent.click(screen.getByRole("button",{name:/Professionnel/}));
 expect(screen.getByRole("button",{name:/Professionnel/})).toHaveAttribute("aria-pressed","true");
 expect(screen.getByRole("link",{name:"Continuer avec mon téléphone"})).toHaveAttribute("href","/register/phone?role=professional");
 expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
 expect(screen.getByText("Validation du staff")).toBeInTheDocument();
});
test("an authenticated listener goes directly to their requested workspace",()=>{
 account.mockReturnValue({status:"authenticated",profile:{userId:"a"} as ListenerAccount["profile"]});
 render(<ExpressRoleChooser initialRole="professional"/>);
 expect(screen.getByRole("link",{name:"Ouvrir mon espace professionnel"})).toHaveAttribute("href","/business/professional");
});
test("organization and artist choices remain distinct, no administrator signup",()=>{
 render(<ExpressRoleChooser initialRole="organization" mode="login"/>);
 expect(screen.getByRole("link",{name:"Continuer avec mon téléphone"})).toHaveAttribute("href","/register/phone?role=organization");
 fireEvent.click(screen.getByRole("button",{name:/^Artiste/}));
 expect(screen.getByRole("link",{name:"Continuer avec mon téléphone"})).toHaveAttribute("href","/register/phone?role=artist");
 expect(screen.queryByRole("button",{name:/admin/i})).not.toBeInTheDocument();
});
test("only known local roles can be selected; no arbitrary redirects",()=>{
 for(const v of ["ADMIN","//example.org","/business/professional","professional&next=bad",["professional"],null]){
  expect(safeSignupRole(v)).toBeNull();expect(signupDestination(v)).toBe("/streaming");expect(signupPhoneHref(v)).toBe("/register/phone?role=fan");
 }
 expect(signupDestination("professional")).toBe("/business/professional");
});
