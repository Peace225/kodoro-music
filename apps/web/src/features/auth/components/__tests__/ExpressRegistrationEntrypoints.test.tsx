import {render,screen} from "@testing-library/react";
import RegisterPage from "@/app/register/page";
import LoginPage from "@/app/login/page";
import PhoneRegistrationPage from "@/app/register/phone/page";
import {getLocalPhoneRegistrationConfig} from "../../data/local-phone-registration";
jest.mock("../../data/local-phone-registration",()=>({getLocalPhoneRegistrationConfig:jest.fn()}));
jest.mock("../ListenerAccountProvider",()=>({useListenerAccount:()=>({status:"guest",profile:null})}));
jest.mock("next/navigation",()=>({useRouter:()=>({replace:jest.fn()})}));
const config=jest.mocked(getLocalPhoneRegistrationConfig);
beforeEach(()=>config.mockReturnValue({apiBaseUrl:"http://127.0.0.1:4000/api/v1",testPhone:"+99900000000001",terms:{id:"test",title:"Terms",content:"test"},privacy:{id:"test2",title:"Privacy",content:"test"}}));
test("register and login route open compact role selection in local mode",async()=>{
 const register=render(await RegisterPage({searchParams:Promise.resolve({role:"professional"})}));
 expect(screen.getByRole("link",{name:"Continuer avec mon téléphone"})).toHaveAttribute("href","/register/phone?role=professional");
 expect(screen.queryByText("Nos rythmes.")).not.toBeInTheDocument();register.unmount();
 render(await LoginPage({searchParams:Promise.resolve({role:"professional"})}));
 expect(screen.getByRole("heading",{name:"Connecte-toi à ton espace"})).toBeInTheDocument();
 expect(screen.queryByLabelText("Mot de passe")).not.toBeInTheDocument();
});
test("professional phone route uses real OTP form, not demo email registration",async()=>{
 render(await PhoneRegistrationPage({searchParams:Promise.resolve({role:"professional"})}));
 expect(screen.getByText("Espace professionnel")).toBeInTheDocument();
 expect(screen.getByLabelText("Numéro de téléphone")).toHaveValue("+99900000000001");
 expect(screen.queryByLabelText("Adresse email")).not.toBeInTheDocument();
});
test("simulator disabled remains unavailable; no local OTP form",async()=>{
 config.mockReturnValue(null);render(await PhoneRegistrationPage({searchParams:Promise.resolve({role:"professional"})}));
 expect(screen.getByText("Inscription téléphonique indisponible")).toBeInTheDocument();expect(screen.queryByLabelText("Numéro de téléphone")).not.toBeInTheDocument();
});
