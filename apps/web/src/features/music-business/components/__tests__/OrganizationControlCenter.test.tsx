import {fireEvent,render,screen,within} from "@testing-library/react";
import {OrganizationControlCenter} from "../OrganizationControlCenter";
import {organizationBusinessRequest,OrganizationBusinessError} from "../../services/organization-business-api";
import type {OrganizationApplication} from "../../services/organization-workspace-contract";
import type {Entry} from "../../services/organization-business-contract";
jest.mock("../../services/organization-business-api",()=>({...jest.requireActual("../../services/organization-business-api"),organizationBusinessRequest:jest.fn()}));
const api=jest.mocked(organizationBusinessRequest),profile:OrganizationApplication={requestId:"00000000-0000-4000-8000-000000000001",name:"Label test",countryCode:"CI",category:"RECORD_LABEL",authorityConfirmed:true,biography:"Bio",serviceSummary:"Mixage",status:"APPROVED",reviewReason:"APPLICATION_ACCEPTED",reviewedAt:"2026-12-26T10:01:00Z",submittedAt:"2026-12-26T10:00:00Z"};
const row:Entry={id:"00000000-0000-4000-8000-000000000002",version:"00000000-0000-4000-8000-000000000003",kind:"TEAM",title:"Chargé de production",description:"Coordination interne",status:"DRAFT",priceMode:null,amount:null,currency:null,updatedAt:"2026-12-26T10:01:00Z"};
const snapshot=(entries:Entry[]=[],changedId:string|null=null)=>({countryCode:"CI",entries,changedId,publicationEnabled:false as const,paymentsEnabled:false as const});
const renderCenter=()=>render(<OrganizationControlCenter application={profile} profileBusy={false} saveProfile={jest.fn()} refreshAccess={jest.fn()}/>);
const nav=()=>within(screen.getByRole("navigation",{name:"Navigation organisation"}));
beforeEach(()=>api.mockReset());
test("organization sees all eleven dedicated tabs and actual private counts",async()=>{
 api.mockResolvedValue(snapshot([row]));renderCenter();await screen.findByText(row.title);
 for(const name of ["Vue d’ensemble","Ma structure","Équipe (registre)","Artistes & mandats","Projets catalogue","Prestations & tarifs","Événements","Partenariats","Finances","Formation","Paramètres"])expect(nav().getByRole("button",{name})).toBeInTheDocument();
 fireEvent.click(nav().getByRole("button",{name:"Paramètres"}));expect(screen.getByText(/invitations et autorisations d’équipe sont désactivées/)).toBeInTheDocument();
});
test("team registry creates private record without granting access and delete requires confirmation",async()=>{
 api.mockResolvedValueOnce(snapshot()).mockResolvedValueOnce(snapshot([row],row.id)).mockResolvedValueOnce(snapshot([],row.id));
 renderCenter();await screen.findByText("Aucune activité enregistrée.");
 fireEvent.click(nav().getByRole("button",{name:"Équipe (registre)"}));
 expect(screen.getByText(/ne créent ni compte, ni invitation, ni permission/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Ajouter une fiche membre"}));
 fireEvent.change(screen.getByLabelText("Nom ou alias (privé)"),{target:{value:row.title}});
 fireEvent.change(screen.getByLabelText("Description / notes"),{target:{value:row.description}});expect(screen.queryByLabelText("Tarification")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer la fiche"}));
 expect(api).toHaveBeenLastCalledWith({action:"CREATE",kind:"TEAM",title:row.title,description:row.description,status:"DRAFT",priceMode:null,amount:null,currency:null},expect.anything());
 await screen.findByRole("heading",{name:row.title});fireEvent.click(screen.getByRole("button",{name:"Supprimer "+row.title}));
 expect(api).toHaveBeenCalledTimes(2);fireEvent.click(screen.getByRole("button",{name:"Confirmer la suppression"}));
 expect(api).toHaveBeenLastCalledWith({action:"DELETE",id:row.id,version:row.version,confirm:true},expect.anything());
 expect(await screen.findByText("Fiche supprimée.")).toBeInTheDocument();
});
test("artist and mandate planning cannot grant any rights",async()=>{
 api.mockResolvedValue(snapshot());renderCenter();await screen.findByText("Aucune activité enregistrée.");
 fireEvent.click(nav().getByRole("button",{name:"Artistes & mandats"}));
 expect(screen.getByText(/sans rattachement réel, accès aux catalogues ou transfert de droits/)).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/envoyer|publier|inviter/i})).not.toBeInTheDocument();
});
test("forbidden organization access hides all private data",async()=>{
 api.mockRejectedValue(new OrganizationBusinessError(403));renderCenter();expect(await screen.findByRole("alert")).toHaveTextContent("Accès organisation non confirmé");
 expect(screen.queryByRole("navigation",{name:"Navigation organisation"})).not.toBeInTheDocument();
});
