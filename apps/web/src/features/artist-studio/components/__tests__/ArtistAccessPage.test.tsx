import { fireEvent, render, screen } from "@testing-library/react";
import ArtistAccessRoute from "@/app/artist-studio/access/page";
import { useListenerAccount, type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { artistAccessRequest } from "../../services/artist-access-api";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/artist-access-api",()=>({...jest.requireActual("../../services/artist-access-api"),artistAccessRequest:jest.fn()}));
type UsedAccount=Pick<ListenerAccount,"status"|"profile">;
const account=jest.mocked(useListenerAccount as ()=>UsedAccount|null), request=jest.mocked(artistAccessRequest);
const profile={userId:"listener-a",countryCode:"CF"} as ListenerAccount["profile"];
const application={stageName:"Artiste QA",countryCode:"CF",status:"PENDING" as const,submittedAt:"2026-12-21T22:00:00Z"};
beforeEach(()=>{account.mockReset().mockReturnValue({status:"authenticated",profile});request.mockReset();});
test("does not fetch another person's request while logged out",()=>{
  account.mockReturnValue({status:"guest",profile:null});
  render(<ArtistAccessRoute />);
  expect(screen.getByRole("link",{name:/connecte-toi/i})).toHaveAttribute("href","/login");
  expect(request).not.toHaveBeenCalled();
});
test("submits an application, shows pending, and does not expose upload or publishing",async()=>{
  request.mockResolvedValueOnce({application:null}).mockResolvedValueOnce({application});
  render(<ArtistAccessRoute />);
  fireEvent.change(await screen.findByLabelText("Nom d’artiste"),{target:{value:"Artiste QA"}});
  fireEvent.click(screen.getByRole("button",{name:"Envoyer la demande"}));
  expect(request).toHaveBeenLastCalledWith({action:"SUBMIT",stageName:"Artiste QA",countryCode:"CF"},expect.anything());
  expect(await screen.findByRole("heading",{name:"En attente de vérification"})).toBeInTheDocument();
  expect(screen.queryByRole("button",{name:/publier|déposer/i})).not.toBeInTheDocument();
});
test("withdrawal asks for confirmation before changing the application",async()=>{
  request.mockResolvedValueOnce({application}).mockResolvedValueOnce({application:null});
  render(<ArtistAccessRoute />);
  fireEvent.click(await screen.findByRole("button",{name:"Retirer la demande"}));
  expect(request).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button",{name:"Confirmer le retrait"}));
  expect(request).toHaveBeenLastCalledWith({action:"WITHDRAW"},expect.anything());
  expect(await screen.findByText("Demande retirée.")).toBeInTheDocument();
});
