import {fireEvent,render,screen} from "@testing-library/react";
import Page from "@/app/business/organization/page";
import {useListenerAccount,type ListenerAccount} from "@/features/auth/components/ListenerAccountProvider";
import {organizationRequest} from "../../services/organization-workspace-api";
import {organizationBusinessRequest} from "../../services/organization-business-api";
import type {OrganizationApplication} from "../../services/organization-workspace-contract";
jest.mock("../../services/organization-business-api",()=>({...jest.requireActual("../../services/organization-business-api"),organizationBusinessRequest:jest.fn()}));
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/organization-workspace-api",()=>({...jest.requireActual("../../services/organization-workspace-api"),organizationRequest:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null),api=jest.mocked(organizationRequest);
const application:OrganizationApplication={requestId:"00000000-0000-4000-8000-000000000001",name:"Studio test",countryCode:"CI",category:"RECORD_LABEL",authorityConfirmed:true,biography:"Bio",serviceSummary:"Mixage",status:"PENDING",reviewReason:null,reviewedAt:null,submittedAt:"2026-12-26T10:00:00Z"};
const approved:OrganizationApplication={...application,status:"APPROVED",reviewReason:"APPLICATION_ACCEPTED",reviewedAt:"2026-12-26T10:01:00Z"};
beforeEach(()=>{account.mockReturnValue({status:"authenticated",profile:{userId:"test",countryCode:"CI"} as ListenerAccount["profile"]});api.mockReset();jest.mocked(organizationBusinessRequest).mockReset().mockResolvedValue({countryCode:"CI",entries:[],changedId:null,publicationEnabled:false,paymentsEnabled:false});});
test("guest cannot load private data",()=>{account.mockReturnValue({status:"guest",profile:null});render(<Page/>);expect(screen.getByRole("link",{name:"Se connecter"})).toHaveAttribute("href","/login");expect(api).not.toHaveBeenCalled();});
test("submits exact métier and leaves the request pending",async()=>{
 api.mockResolvedValueOnce({application:null}).mockResolvedValueOnce({application});
 render(<Page/>);fireEvent.change(await screen.findByLabelText("Nom de l’organisation"),{target:{value:"Studio test"}});
 fireEvent.change(screen.getByLabelText("Présentation"),{target:{value:"Bio"}});fireEvent.change(screen.getByLabelText("Activités et prestations"),{target:{value:"Mixage"}});
 expect(screen.getByRole("button",{name:"Envoyer la demande"})).toBeDisabled();
 fireEvent.click(screen.getByLabelText("Je confirme être autorisé à représenter cette organisation."));
 fireEvent.click(screen.getByRole("button",{name:"Envoyer la demande"}));
 expect(api).toHaveBeenLastCalledWith({action:"SUBMIT",name:"Studio test",countryCode:"CI",category:"RECORD_LABEL",authorityConfirmed:true,biography:"Bio",serviceSummary:"Mixage"},expect.anything());
 expect(await screen.findByText("Demande en attente")).toBeInTheDocument();expect(screen.queryByText("Enregistrer la structure")).not.toBeInTheDocument();
});
test("approved organization edits only private profile and service summary",async()=>{
 api.mockResolvedValueOnce({application:approved}).mockResolvedValueOnce({application:{...approved,serviceSummary:"Production"}});
 render(<Page/>);fireEvent.click(await screen.findByRole("button",{name:"Ma structure"}));fireEvent.change(await screen.findByLabelText("Activités et prestations"),{target:{value:"Production"}});
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer la structure"}));
 expect(api).toHaveBeenLastCalledWith({action:"PROFILE",biography:"Bio",serviceSummary:"Production"},expect.anything());
 expect(await screen.findByText("Profil de la structure mis à jour.")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Finances"}));expect(screen.getByText(/royalties, répartition des droits/)).toBeInTheDocument();
});
test("pending withdrawal requires explicit confirmation",async()=>{
 api.mockResolvedValueOnce({application}).mockResolvedValueOnce({application:null});
 render(<Page/>);fireEvent.click(await screen.findByRole("button",{name:"Retirer la demande"}));
 expect(api).toHaveBeenCalledTimes(1);fireEvent.click(screen.getByRole("button",{name:"Confirmer le retrait"}));
 expect(await screen.findByText("Demande retirée.")).toBeInTheDocument();
});
