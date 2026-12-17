/** @jest-environment jsdom */
import { act,fireEvent,render,screen,waitFor } from "@testing-library/react";
import { ListenerAccountProvider,useListenerAccount } from "../ListenerAccountProvider";
import { readListenerProfile } from "../../services/listener-profile-api";
import type { ListenerProfile } from "../../services/listener-profile-contract";

jest.mock("next/navigation",()=>({usePathname:()=>"/profile"}));
jest.mock("../../services/listener-profile-api",()=>({...jest.requireActual("../../services/listener-profile-api"),readListenerProfile:jest.fn()}));
const profile:ListenerProfile={userId:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",username:"fan_test",displayName:null,countryCode:null,
  biography:null,phoneE164:"+99900000000001",preferredLanguage:"fr",isPublic:false,hasAvatar:true};
function Consumer(){
  const account=useListenerAccount();
  return <div>
    <span>{account?.status}</span>
    <span>{account?.profile?.username??"aucun profil"}</span>
    <button onClick={()=>void account?.refresh()}>Refresh</button>
    <button onClick={()=>account?.clearDeletedAccount(profile.userId)}>Clear</button>
  </div>;
}
beforeEach(()=>{jest.resetAllMocks();jest.mocked(readListenerProfile).mockResolvedValue(profile);});
test("account deletion clears shared identity and ignores an older in-flight profile response",async()=>{
  let resolvePending:(value:ListenerProfile)=>void=()=>{};
  render(<ListenerAccountProvider enabled><Consumer/></ListenerAccountProvider>);
  await screen.findByText("fan_test");
  jest.mocked(readListenerProfile).mockImplementationOnce(()=>new Promise(resolve=>{resolvePending=resolve;}));
  fireEvent.click(screen.getByRole("button",{name:"Refresh"}));
  fireEvent.click(screen.getByRole("button",{name:"Clear"}));
  expect(screen.getByText("guest")).toBeTruthy();
  await act(async()=>{resolvePending(profile);});
  await waitFor(()=>expect(screen.queryByText("fan_test")).toBeNull());
  expect(screen.getByText("aucun profil")).toBeTruthy();
});
