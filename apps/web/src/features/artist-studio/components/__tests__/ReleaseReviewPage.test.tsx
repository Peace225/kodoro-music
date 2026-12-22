import {fireEvent,render,screen} from "@testing-library/react";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {ReleaseReviewPage} from "../ReleaseReviewPage";
import {releaseReview} from "../../services/release-review-api";
import type {ReviewSnapshot} from "../../services/release-review-contract";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/release-review-api",()=>({...jest.requireActual("../../services/release-review-api"),releaseReview:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null),api=jest.mocked(releaseReview);
const releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",draftId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const base:ReviewSnapshot={releaseId,title:"EP privé",kind:"EP",status:"DRAFT",note:null,tracks:[{id:draftId,title:"Piste privée",rights:null,audioStatus:"TECHNICAL_PASSED"}]};
beforeEach(()=>{account.mockReset().mockReturnValue({status:"authenticated",profile:{userId:"a"} as ListenerAccount["profile"]});api.mockReset();});
test("declares per-track rights and submits the rights dossier after technical audio approval",async()=>{
 const rights={basis:"ORIGINAL" as const,reference:"",streaming:true,sale:false};
 const saved={...base,tracks:[{...base.tracks[0]!,rights}]};
 api.mockResolvedValueOnce(base).mockResolvedValueOnce(saved).mockResolvedValueOnce({...saved,status:"PENDING"});
 render(<ReleaseReviewPage releaseId={releaseId}/>);
 fireEvent.change(await screen.findByLabelText("Base de la déclaration"),{target:{value:"ORIGINAL"}});
 fireEvent.click(screen.getByLabelText("Écoute en ligne autorisée"));
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer la déclaration"}));
 expect(api).toHaveBeenLastCalledWith({action:"DECLARE",releaseId,draftId,...rights},expect.anything());
 expect(await screen.findByText("Déclaration enregistrée.")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Soumettre le dossier"}));
 expect(await screen.findByText("En attente de revue")).toBeInTheDocument();
 expect(api).toHaveBeenLastCalledWith({action:"SUBMIT",releaseId},expect.anything());
 expect(screen.queryByRole("button",{name:/publier/i})).not.toBeInTheDocument();
});
test("a licensed piste cannot be declared without a reference",async()=>{
 api.mockResolvedValueOnce(base);
 render(<ReleaseReviewPage releaseId={releaseId}/>);
 fireEvent.change(await screen.findByLabelText("Base de la déclaration"),{target:{value:"LICENSE"}});
 fireEvent.click(screen.getByLabelText("Écoute en ligne autorisée"));
 expect(screen.getByRole("button",{name:"Enregistrer la déclaration"})).toBeDisabled();
});
test("artist cannot submit even complete rights while audio awaits quality analysis",async()=>{
 api.mockResolvedValueOnce({...base,tracks:[{...base.tracks[0]!,rights:{basis:"ORIGINAL",reference:"",streaming:true,sale:true},audioStatus:"PENDING"}]});
 render(<ReleaseReviewPage releaseId={releaseId}/>);
 expect(await screen.findByText("Chaque piste doit réussir le contrôle audio avant la revue.")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Soumettre le dossier"})).toBeDisabled();
});
