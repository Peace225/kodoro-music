import {fireEvent,render,screen} from "@testing-library/react";
import {StaffOrganizationPanel} from "../StaffOrganizationPanel";
import {reviewOrganization} from "@/features/music-business/services/organization-workspace-api";
jest.mock("@/features/music-business/services/organization-workspace-api",()=>({...jest.requireActual("@/features/music-business/services/organization-workspace-api"),reviewOrganization:jest.fn()}));
const api=jest.mocked(reviewOrganization),requestId="00000000-0000-4000-8000-000000000001";
const item={requestId,name:"Studio test",countryCode:"CI",category:"RECORD_LABEL" as const,authorityConfirmed:true as const,biography:"Bio",serviceSummary:"Mixage",status:"PENDING" as const,reviewReason:null,reviewedAt:null,submittedAt:"2026-12-26T10:00:00Z",accountStatus:"ACTIVE" as const};
beforeEach(()=>api.mockReset());
test("approval lists private metadata and requires confirmation",async()=>{
 api.mockResolvedValueOnce({items:[item],offset:0,hasMore:false}).mockResolvedValueOnce({action:"APPROVE",requestId,done:true});
 render(<StaffOrganizationPanel/>);fireEvent.click(await screen.findByRole("button",{name:"Approuver"}));expect(api).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole("button",{name:"Confirmer la validation de la représentation"}));expect(api).toHaveBeenLastCalledWith({action:"APPROVE",requestId,reason:"APPLICATION_ACCEPTED"},expect.anything());
 expect(await screen.findByText(/Décision enregistrée/)).toBeInTheDocument();
});
test("suspended listener cannot be approved",async()=>{api.mockResolvedValue({items:[{...item,accountStatus:"SUSPENDED"}],offset:0,hasMore:false});render(<StaffOrganizationPanel/>);await screen.findByText(/Studio test/);expect(screen.queryByRole("button",{name:"Approuver"})).not.toBeInTheDocument();});
