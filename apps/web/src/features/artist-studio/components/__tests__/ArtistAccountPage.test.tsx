import {fireEvent,render,screen} from "@testing-library/react";
import ArtistPage from "@/app/artist-studio/workspace/account/page";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {artistWorkspace,ArtistAccountApiError} from "../../services/artist-account-api";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/artist-account-api",()=>({...jest.requireActual("../../services/artist-account-api"),artistWorkspace:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null),request=jest.mocked(artistWorkspace);
const state={stageName:"Artiste QA",countryCode:"CF",biography:"",drafts:[],releases:[]};
beforeEach(()=>{account.mockReset().mockReturnValue({status:"authenticated",profile:{userId:"test"} as ListenerAccount["profile"]});request.mockReset();});
test("creates a private release plan without any sound file",async()=>{
 request.mockResolvedValue(state);
 render(<ArtistPage/>);
 fireEvent.change(await screen.findByLabelText("Titre du projet"),{target:{value:"Single privé"}});
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer le projet"}));
 expect(request).toHaveBeenLastCalledWith({action:"SAVE_RELEASE",title:"Single privé",kind:"SINGLE",trackIds:[]},expect.anything());
 expect(await screen.findByText("Projet enregistré en privé.")).toBeInTheDocument();
});
test("allows a biography without editing the approved artist identity",async()=>{
 request.mockResolvedValueOnce(state).mockResolvedValueOnce({...state,biography:"Bio privée"});
 render(<ArtistPage/>);
 fireEvent.change(await screen.findByLabelText(/Biographie/),{target:{value:"Bio privée"}});
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer la biographie"}));
 expect(request).toHaveBeenLastCalledWith({action:"PROFILE",biography:"Bio privée"},expect.anything());
 expect(await screen.findByText("Biographie enregistrée.")).toBeInTheDocument();
});
test("shows no editable form for a pending application",async()=>{
 request.mockRejectedValue(new ArtistAccountApiError(403));
 render(<ArtistPage/>);
 expect(await screen.findByRole("link",{name:/approuvée/i})).toHaveAttribute("href","/artist-studio/access");
 expect(screen.queryByLabelText("Titre du projet")).not.toBeInTheDocument();
});
