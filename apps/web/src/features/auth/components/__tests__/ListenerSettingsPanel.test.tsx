/** @jest-environment jsdom */
import { fireEvent,render,screen,waitFor } from "@testing-library/react";
import ListenerProfilePage from "../ListenerProfilePage";
import { useListenerAccount,type ListenerAccount } from "../ListenerAccountProvider";
import { updateListenerLanguage,revokeOtherListenerSessions,requestListenerDeletion,confirmListenerDeletion,
  ListenerSettingsApiError } from "../../services/listener-settings-api";
import type { ListenerProfile } from "../../services/listener-profile-contract";

const mockReplace=jest.fn();
jest.mock("next/navigation",()=>({useRouter:()=>({replace:mockReplace}),usePathname:()=>"/profile"}));
jest.mock("../ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/listener-settings-api",()=>({...jest.requireActual("../../services/listener-settings-api"),
  updateListenerLanguage:jest.fn(),revokeOtherListenerSessions:jest.fn(),requestListenerDeletion:jest.fn(),confirmListenerDeletion:jest.fn()}));
const profile:ListenerProfile={userId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",username:"fan_test",displayName:"Auditeur QA",countryCode:null,
  biography:null,phoneE164:"+99900000000001",preferredLanguage:"fr",isPublic:false,hasAvatar:false};
const challenge={challengeId:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",expiresInSeconds:299,resendAfterSeconds:59};
const mockClear=jest.fn(),mockRefresh=jest.fn(),mockLogout=jest.fn();
const account:ListenerAccount={status:"authenticated",profile,avatarRevision:0,refresh:mockRefresh,commitProfile:jest.fn(),
  logout:mockLogout,clearDeletedAccount:mockClear};
beforeEach(()=>{
  jest.resetAllMocks();jest.mocked(useListenerAccount).mockReturnValue(account);
  mockRefresh.mockResolvedValue(undefined);mockLogout.mockResolvedValue(undefined);
  jest.mocked(updateListenerLanguage).mockResolvedValue({preferredLanguage:"en"});
  jest.mocked(revokeOtherListenerSessions).mockResolvedValue({revoked:2});
  jest.mocked(requestListenerDeletion).mockResolvedValue(challenge);
  jest.mocked(confirmListenerDeletion).mockResolvedValue({deleted:true,avatarCleanupPending:false});
});
test("listener preferences, phone and privacy visible without biography",async()=>{
  render(<ListenerProfilePage/>);
  expect(screen.getByRole("heading",{name:"Paramètres du compte"})).toBeTruthy();
  expect(screen.getByText(profile.phoneE164)).toBeTruthy();
  expect(screen.getByText("Privé")).toBeTruthy();
  expect(screen.queryByLabelText("Biographie")).toBeNull();
  fireEvent.change(screen.getByLabelText("Langue préférée"),{target:{value:"en"}});
  fireEvent.click(screen.getByRole("button",{name:"Enregistrer la langue"}));
  await screen.findByText("Langue préférée enregistrée.");
  expect(updateListenerLanguage).toHaveBeenCalledWith("en");expect(mockRefresh).toHaveBeenCalledTimes(1);
});
test("revoke other sessions preserves the current session",async()=>{
  render(<ListenerProfilePage/>);
  fireEvent.click(screen.getByRole("button",{name:"Déconnecter les autres appareils"}));
  await screen.findByText("2 autres sessions ont été déconnectées.");
  expect(revokeOtherListenerSessions).toHaveBeenCalledTimes(1);expect(mockLogout).not.toHaveBeenCalled();expect(mockClear).not.toHaveBeenCalled();
});
test("deletion warning and cancel never request or confirm a code",()=>{
  render(<ListenerProfilePage/>);
  fireEvent.click(screen.getByRole("button",{name:"Supprimer mon compte"}));
  expect(screen.getByText(/Cette action est irréversible/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Annuler"}));
  expect(screen.getByRole("button",{name:"Supprimer mon compte"})).toBeTruthy();
  expect(requestListenerDeletion).not.toHaveBeenCalled();expect(confirmListenerDeletion).not.toHaveBeenCalled();
});
async function openCode(){
  fireEvent.click(screen.getByRole("button",{name:"Supprimer mon compte"}));
  fireEvent.click(screen.getByRole("button",{name:"Envoyer le code de suppression"}));
  return screen.findByLabelText("Code de suppression à six chiffres");
}
test("valid six-digit deletion confirmation clears account and shows success",async()=>{
  render(<ListenerProfilePage/>);
  const input=await openCode();
  expect(requestListenerDeletion).toHaveBeenCalledTimes(1);
  const button=screen.getByRole("button",{name:"Supprimer définitivement"}) as HTMLButtonElement;
  expect(button.disabled).toBe(true);expect(confirmListenerDeletion).not.toHaveBeenCalled();
  fireEvent.change(input,{target:{value:"123456"}});
  fireEvent.click(button);
  await screen.findByRole("heading",{name:"Compte supprimé"});
  expect(confirmListenerDeletion).toHaveBeenCalledWith(challenge.challengeId,"123456");
  expect(mockClear).toHaveBeenCalledWith(profile.userId);expect(mockLogout).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("Code de suppression à six chiffres")).toBeNull();
});
test("bad deletion code retains account and shows an error",async()=>{
  jest.mocked(confirmListenerDeletion).mockRejectedValueOnce(new ListenerSettingsApiError(400));
  render(<ListenerProfilePage/>);
  const input=await openCode();
  fireEvent.change(input,{target:{value:"123456"}});
  fireEvent.click(screen.getByRole("button",{name:"Supprimer définitivement"}));
  await screen.findByText(/Code incorrect ou expiré/);
  expect(mockClear).not.toHaveBeenCalled();
  expect(screen.queryByRole("heading",{name:"Compte supprimé"})).toBeNull();
  expect(screen.getByRole("button",{name:"Supprimer définitivement"})).toBeTruthy();
});
test("pending avatar cleanup is disclosed after confirmed account deletion",async()=>{
  jest.mocked(confirmListenerDeletion).mockResolvedValueOnce({deleted:true,avatarCleanupPending:true});
  render(<ListenerProfilePage/>);
  const input=await openCode();fireEvent.change(input,{target:{value:"123456"}});
  fireEvent.click(screen.getByRole("button",{name:"Supprimer définitivement"}));
  await screen.findByText(/Nettoyage des photos en attente/);
  expect(mockClear).toHaveBeenCalledWith(profile.userId);
});
test("logout from settings redirects to phone sign-in",async()=>{
  render(<ListenerProfilePage/>);
  fireEvent.click(screen.getByRole("button",{name:"Se déconnecter"}));
  await waitFor(()=>expect(mockReplace).toHaveBeenCalledWith("/register/phone"));
  expect(mockLogout).toHaveBeenCalledTimes(1);
});

test("privacy settings open the existing preferences panel",()=>{
  const handler=jest.fn();
  window.addEventListener("kodoro:privacy-open",handler);
  try {
    render(<ListenerProfilePage/>);
    fireEvent.click(screen.getByRole("button",{name:"Préférences de confidentialité"}));
    expect(handler).toHaveBeenCalledTimes(1);
  } finally {
    window.removeEventListener("kodoro:privacy-open",handler);
  }
});
