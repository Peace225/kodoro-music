/** @jest-environment jsdom */
import { fireEvent,render,screen,waitFor } from "@testing-library/react";
import ListenerProfilePage from "../ListenerProfilePage";
import ListenerAccountMenu from "../ListenerAccountMenu";
import { useListenerAccount,type ListenerAccount } from "../ListenerAccountProvider";
import { updateListenerProfile,uploadListenerAvatar,removeListenerAvatar } from "../../services/listener-profile-api";
import type { ListenerProfile } from "../../services/listener-profile-contract";

const mockReplace=jest.fn();
jest.mock("next/navigation",()=>({useRouter:()=>({replace:mockReplace}),usePathname:()=>"/profile"}));
jest.mock("../ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/listener-profile-api",()=>({...jest.requireActual("../../services/listener-profile-api"),
  updateListenerProfile:jest.fn(),uploadListenerAvatar:jest.fn(),removeListenerAvatar:jest.fn()}));
const profile:ListenerProfile={userId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",username:"fan_test",displayName:null,countryCode:null,
  biography:null,phoneE164:"+99900000000001",preferredLanguage:"fr",isPublic:false,hasAvatar:false};
const mockCommit=jest.fn(),mockLogout=jest.fn();
const value:ListenerAccount={status:"authenticated",profile,avatarRevision:0,refresh:jest.fn(),commitProfile:mockCommit,logout:mockLogout,clearDeletedAccount:jest.fn()};
beforeEach(()=>{
  jest.resetAllMocks();jest.mocked(useListenerAccount).mockReturnValue(value);
  mockLogout.mockResolvedValue(undefined);
  jest.mocked(updateListenerProfile).mockResolvedValue({...profile,displayName:"Brad"});
  jest.mocked(uploadListenerAvatar).mockResolvedValue({...profile,hasAvatar:true});
  jest.mocked(removeListenerAvatar).mockResolvedValue(profile);
});
test("connected navigation replaces guest buttons and shows profile and settings",()=>{
  render(<ListenerAccountMenu><span>Connexion</span><span>Inscription</span></ListenerAccountMenu>);
  expect(screen.queryByText("Connexion")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Menu de mon compte"}));
  expect(screen.getByRole("link",{name:"Mon profil"}).getAttribute("href")).toBe("/profile");
  expect(screen.getByRole("link",{name:"Paramètres"}).getAttribute("href")).toBe("/profile#parametres");
});
test("guest retains original navigation",()=>{
  jest.mocked(useListenerAccount).mockReturnValue({...value,status:"guest",profile:null});
  render(<ListenerAccountMenu><span>Connexion</span></ListenerAccountMenu>);
  expect(screen.getByText("Connexion")).toBeTruthy();
});
test("auditor profile does not show biography and keeps existing stored biography intact when saving other fields",async()=>{
  const existing={...profile,biography:"Ancienne description"};
  jest.mocked(useListenerAccount).mockReturnValue({...value,profile:existing});
  jest.mocked(updateListenerProfile).mockResolvedValue({...existing,displayName:"Brad"});
  render(<ListenerProfilePage/>);
  expect(screen.queryByLabelText("Biographie")).toBeNull();
  fireEvent.change(screen.getByLabelText("Nom d’affichage"),{target:{value:"Brad"}});
  fireEvent.click(screen.getByRole("button",{name:"Enregistrer les modifications"}));
  await waitFor(()=>expect(mockCommit).toHaveBeenCalledWith({...existing,displayName:"Brad"}));
  expect(updateListenerProfile).toHaveBeenCalledWith({username:"fan_test",displayName:"Brad",countryCode:null,biography:"Ancienne description"});
});
test("optional fields update account context after save",async()=>{
  render(<ListenerProfilePage/>);
  fireEvent.change(screen.getByLabelText("Nom d’affichage"),{target:{value:"Brad"}});
  fireEvent.click(screen.getByRole("button",{name:"Enregistrer les modifications"}));
  await waitFor(()=>expect(mockCommit).toHaveBeenCalledWith({...profile,displayName:"Brad"}));
  expect(updateListenerProfile).toHaveBeenCalledWith({username:"fan_test",displayName:"Brad",countryCode:null,biography:null});
});
test("selecting an image uploads actual file and refreshes global avatar",async()=>{
  render(<ListenerProfilePage/>);
  const file=new File(["png"],"qa.png",{type:"image/png"});
  fireEvent.change(screen.getByLabelText("Fichier de photo de profil"),{target:{files:[file]}});
  await waitFor(()=>expect(mockCommit).toHaveBeenCalledWith({...profile,hasAvatar:true},true));
  expect(uploadListenerAvatar).toHaveBeenCalledWith(file);
});
test("remove photo refreshes global avatar",async()=>{
  jest.mocked(useListenerAccount).mockReturnValue({...value,profile:{...profile,hasAvatar:true}});
  render(<ListenerProfilePage/>);
  fireEvent.click(screen.getByRole("button",{name:"Supprimer la photo"}));
  await waitFor(()=>expect(mockCommit).toHaveBeenCalledWith(profile,true));
});
