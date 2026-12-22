import { fireEvent,render,screen } from "@testing-library/react";
import ArtistDraftsRoute from "@/app/artist-studio/workspace/page";
import { useListenerAccount,type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { artistDraftRequest,ArtistDraftApiError } from "../../services/artist-drafts-api";

jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/artist-drafts-api",()=>({...jest.requireActual("../../services/artist-drafts-api"),artistDraftRequest:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null);
const request=jest.mocked(artistDraftRequest);
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const row={id,title:"Brouillon QA",createdAt:"2026-12-21T22:00:00Z"};
beforeEach(()=>{request.mockReset();account.mockReset().mockReturnValue({status:"authenticated",profile:{userId:"a"} as ListenerAccount["profile"]});});

test("does not show the form if approval is missing",async()=>{
  request.mockRejectedValue(new ArtistDraftApiError(403));
  render(<ArtistDraftsRoute/>);
  expect(await screen.findByRole("link",{name:"Voir ma demande"})).toHaveAttribute("href","/artist-studio/access");
  expect(screen.queryByRole("button",{name:"Créer un brouillon"})).not.toBeInTheDocument();
});
test("approved artist creates a private draft and confirms discard",async()=>{
  request.mockResolvedValueOnce({items:[]}).mockResolvedValueOnce({id}).mockResolvedValueOnce({items:[row]})
    .mockResolvedValueOnce({id}).mockResolvedValueOnce({items:[]});
  render(<ArtistDraftsRoute/>);
  fireEvent.change(await screen.findByLabelText("Titre de travail"),{target:{value:row.title}});
  fireEvent.click(screen.getByRole("button",{name:"Créer un brouillon"}));
  expect(await screen.findByText("Brouillon créé.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Supprimer le brouillon Brouillon QA"}));
  expect(request).toHaveBeenCalledTimes(3);
  fireEvent.click(screen.getByRole("button",{name:"Confirmer"}));
  expect(await screen.findByText("Brouillon supprimé.")).toBeInTheDocument();
  expect(request).toHaveBeenNthCalledWith(4,{action:"DISCARD",draftId:id},expect.anything());
});
