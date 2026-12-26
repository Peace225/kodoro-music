/** @jest-environment jsdom */
import { fireEvent,render,screen,waitFor } from "@testing-library/react";
import ListenerExpressForm from "../ListenerExpressForm";
import { completeExpressOtp,requestExpressOtp,ListenerExpressApiError } from "../../services/listener-express-api";

const mockReplace=jest.fn();
jest.mock("next/navigation",()=>({useRouter:()=>({replace:mockReplace})}));
jest.mock("../../services/listener-express-api",()=>({
  ...jest.requireActual("../../services/listener-express-api"),
  requestExpressOtp:jest.fn(),completeExpressOtp:jest.fn()
}));
const request=jest.mocked(requestExpressOtp);
const complete=jest.mocked(completeExpressOtp);
const config={
  testPhone:"+99900000000001",
  terms:{id:"eeeeeeee-eeee-4eee-8eee-eeeeeeee0101",title:"Conditions de test",content:"QA conditions"},
  privacy:{id:"eeeeeeee-eeee-4eee-8eee-eeeeeeee0102",title:"Confidentialité de test",content:"QA confidentialité"}
};
const challengeId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
beforeEach(()=>{
  jest.resetAllMocks();
  request.mockResolvedValue({challengeId,expiresInSeconds:299,resendAfterSeconds:59});
  complete.mockResolvedValue({userId:challengeId,username:"fan_test",accountType:"FAN",expiresAt:new Date(Date.now()+3600000).toISOString()});
});
async function issue(){
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:"Recevoir mon code"}));
  await screen.findByRole("heading",{name:"Vérifiez votre téléphone"});
}
test("only two steps, no name, username, password or country, direct streaming after OTP",async()=>{
  const storage=[window.localStorage.length,window.sessionStorage.length];
  render(<ListenerExpressForm config={config}/>);
  expect(screen.getByText("Étape 1 sur 2")).toBeTruthy();
  expect((screen.getByRole("button",{name:"Recevoir mon code"})as HTMLButtonElement).disabled).toBe(true);
  await issue();
  expect(screen.getByText("Étape 2 sur 2")).toBeTruthy();
  expect(request).toHaveBeenCalledWith(config.testPhone);
  expect(screen.queryByLabelText("Nom complet")).toBeNull();
  expect(screen.queryByLabelText("Nom d’utilisateur")).toBeNull();
  expect(screen.queryByLabelText("Mot de passe")).toBeNull();
  expect(screen.queryByLabelText("Pays de résidence")).toBeNull();
  fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"012345"}});
  fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
  await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/streaming"));
  expect(complete).toHaveBeenCalledWith(challengeId,"012345",{
    termsDocumentId:config.terms.id,privacyDocumentId:config.privacy.id,acceptedTerms:true,acceptedPrivacy:true
  });
  expect([window.localStorage.length,window.sessionStorage.length]).toEqual(storage);
});
test("refuses a real number in simulator mode",async()=>{
  render(<ListenerExpressForm config={config}/>);
  fireEvent.change(screen.getByLabelText("Numéro de téléphone"),{target:{value:"+2250101010101"}});
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button",{name:"Recevoir mon code"}));
  await screen.findByRole("alert");
  expect(request).not.toHaveBeenCalled();
});
test("wrong code remains on verification screen, resend cooldown enforced",async()=>{
  complete.mockRejectedValueOnce(new ListenerExpressApiError(400));
  render(<ListenerExpressForm config={config}/>);
  await issue();
  expect((screen.getByRole("button",{name:/Renvoyer dans/})as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"000000"}});
  fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
  await screen.findByRole("alert");
  expect(mockReplace).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"123456"}});
  fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
  await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/streaming"));
});

test("purchase login returns to the selected release without automatically buying",async()=>{
 const target="/catalog/releases/local-demo-title";
 render(<ListenerExpressForm config={config} returnTo={target}/>);
 await issue();
 fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"012345"}});
 fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
 await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith(target));
 expect(complete).toHaveBeenCalledTimes(1);
});
test("invalid purchase return cannot redirect outside the platform",async()=>{
 render(<ListenerExpressForm config={config} returnTo="//example.org"/>);
 await issue();
 fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"012345"}});
 fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
 await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/streaming"));
});

test("returns to checkout after login without triggering a purchase",async()=>{
 const target="/library/checkout?only=11111111-1111-4111-8111-111111111111";
 render(<ListenerExpressForm config={config} returnTo={target}/>);
 await issue();
 fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"012345"}});
 fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
 await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith(target));
 expect(complete).toHaveBeenCalledTimes(1);
});

test("professional registration uses the same OTP and opens the exact professional workspace",async()=>{
 render(<ListenerExpressForm config={config} role="professional"/>);
 expect(screen.getByText("Espace professionnel")).toBeInTheDocument();
 expect(screen.queryByLabelText("Adresse email")).not.toBeInTheDocument();
 expect(screen.queryByLabelText("Mot de passe")).not.toBeInTheDocument();
 expect(screen.queryByLabelText("Profil souhaité")).not.toBeInTheDocument();
 await issue();
 fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"012345"}});
 fireEvent.click(screen.getByRole("button",{name:"Accéder à mon espace"}));
 await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/business/professional"));
 expect(complete).toHaveBeenCalledWith(challengeId,"012345",{termsDocumentId:config.terms.id,privacyDocumentId:config.privacy.id,acceptedTerms:true,acceptedPrivacy:true});
});
test("a guest arriving from the old dashboard CTA can pick a role on the phone step",async()=>{
 render(<ListenerExpressForm config={config}/>);
 fireEvent.change(screen.getByLabelText("Profil souhaité"),{target:{value:"professional"}});
 await issue();
 fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"123456"}});
 fireEvent.click(screen.getByRole("button",{name:"Accéder à mon espace"}));
 await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/business/professional"));
});
test("a valid checkout destination takes precedence over any role",async()=>{
 render(<ListenerExpressForm config={config} role="professional" returnTo="/library/checkout"/>);
 expect(screen.queryByLabelText("Profil souhaité")).not.toBeInTheDocument();
 await issue();fireEvent.change(screen.getByLabelText("Code OTP à six chiffres"),{target:{value:"123456"}});
 fireEvent.click(screen.getByRole("button",{name:"Commencer à écouter"}));
 await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/library/checkout"));
});
