import {fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {ProfessionalControlCenter} from "../ProfessionalControlCenter";
import {businessRequest,BusinessError} from "../../services/professional-business-api";
import type {ProfessionalApplication} from "../../services/professional-workspace-contract";
import type {Entry} from "../../services/professional-business-contract";
jest.mock("../../services/professional-business-api",()=>({...jest.requireActual("../../services/professional-business-api"),businessRequest:jest.fn()}));
const api=jest.mocked(businessRequest),profile:ProfessionalApplication={requestId:"00000000-0000-4000-8000-000000000001",name:"Pro test",countryCode:"CI",profession:"PRODUCER",biography:"Bio",serviceSummary:"Mixage",status:"APPROVED",reviewReason:"APPLICATION_ACCEPTED",reviewedAt:"2026-12-26T10:01:00Z",submittedAt:"2026-12-26T10:00:00Z"};
const row:Entry={id:"00000000-0000-4000-8000-000000000002",version:"00000000-0000-4000-8000-000000000003",kind:"SERVICE",title:"Mixage studio",description:"Une piste",status:"DRAFT",priceMode:"FIXED",amount:1500,currency:"XOF",updatedAt:"2026-12-26T10:01:00Z"};
const snapshot=(entries:Entry[]=[],changedId:string|null=null)=>({countryCode:"CI",entries,changedId,publicationEnabled:false as const,paymentsEnabled:false as const});
const renderCenter=()=>render(<ProfessionalControlCenter application={profile} profileBusy={false} saveProfile={jest.fn()} refreshAccess={jest.fn()}/>);
const nav=()=>within(screen.getByRole("navigation",{name:"Navigation professionnelle"}));
beforeEach(()=>api.mockReset());
test("approved workspace shows all dedicated tabs and only actual private counts",async()=>{
 api.mockResolvedValue(snapshot([row]));renderCenter();
 await screen.findByText("Mixage studio");
 for(const name of ["Vue d’ensemble","Mon profil","Mes prestations","Projets & portfolio","Collaborations","Opportunités","Finances","Formation","Paramètres"])expect(nav().getByRole("button",{name})).toBeInTheDocument();
 fireEvent.click(nav().getByRole("button",{name:"Finances"}));
 expect(screen.getByText(/Aucun revenu ni solde n’est estimé/)).toBeInTheDocument();
 expect(screen.queryByText(/1500 FCFA/)).not.toBeInTheDocument();
});
test("create a private fixed-price XOF service, and explicit deletion confirmation",async()=>{
 api.mockResolvedValueOnce(snapshot()).mockResolvedValueOnce(snapshot([row],row.id)).mockResolvedValueOnce(snapshot([],row.id));
 renderCenter();await screen.findByText("Aucune activité enregistrée.");
 fireEvent.click(nav().getByRole("button",{name:"Mes prestations"}));
 fireEvent.click(screen.getByRole("button",{name:"Ajouter prestation"}));
 fireEvent.change(screen.getByLabelText("Titre"),{target:{value:row.title}});fireEvent.change(screen.getByLabelText("Description / notes"),{target:{value:row.description}});
 fireEvent.change(screen.getByLabelText("Tarification"),{target:{value:"FIXED"}});
 fireEvent.change(screen.getByLabelText("Prix indicatif en FCFA XOF"),{target:{value:"1500"}});
 fireEvent.click(screen.getByRole("button",{name:"Enregistrer la fiche"}));
 expect(api).toHaveBeenLastCalledWith({action:"CREATE",kind:"SERVICE",title:row.title,description:row.description,status:"DRAFT",priceMode:"FIXED",amount:1500,currency:"XOF"},expect.anything());
 await screen.findByRole("heading",{name:row.title});fireEvent.click(screen.getByRole("button",{name:"Supprimer "+row.title}));
 expect(api).toHaveBeenCalledTimes(2);fireEvent.click(screen.getByRole("button",{name:"Confirmer la suppression"}));
 expect(api).toHaveBeenLastCalledWith({action:"DELETE",id:row.id,version:row.version,confirm:true},expect.anything());
 expect(await screen.findByText("Fiche supprimée.")).toBeInTheDocument();
});
test("private portfolio records have no payment fields",async()=>{
 const project={...row,kind:"PROJECT" as const,title:"Projet musique",priceMode:null,amount:null,currency:null};
 api.mockResolvedValueOnce(snapshot()).mockResolvedValueOnce(snapshot([project],project.id));
 renderCenter();await screen.findByText("Aucune activité enregistrée.");fireEvent.click(nav().getByRole("button",{name:"Projets & portfolio"}));fireEvent.click(screen.getByRole("button",{name:"Ajouter projet"}));
 fireEvent.change(screen.getByLabelText("Titre"),{target:{value:project.title}});expect(screen.queryByLabelText("Tarification")).not.toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Enregistrer la fiche"}));
 expect(api).toHaveBeenLastCalledWith({action:"CREATE",kind:"PROJECT",title:project.title,description:"",status:"DRAFT",priceMode:null,amount:null,currency:null},expect.anything());
 await screen.findByText(project.title);
});
test("forbidden access removes all private dashboard content",async()=>{
 api.mockRejectedValue(new BusinessError(403));renderCenter();
 expect(await screen.findByRole("alert")).toHaveTextContent("Accès professionnel non confirmé");
 expect(screen.queryByRole("navigation",{name:"Navigation professionnelle"})).not.toBeInTheDocument();
});
