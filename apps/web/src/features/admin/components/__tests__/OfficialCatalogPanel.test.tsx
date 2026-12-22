import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {OfficialCatalogPanel} from "../OfficialCatalogPanel";
const native=globalThis.fetch,backend=jest.fn();const report={publisher:"KÖDÖRÖ MUSIC OFFICIEL",publicationEnabled:false,tracks:[]};
const id="00000000-0000-4000-8000-000000000001",track={id,title:"Test officiel",artistCredit:"Artiste QA",rightsHolder:"Entreprise QA",authorizationRef:"QA-001",status:"DRAFT",featured:false,submissionVersion:null,review:null,audio:null};
const response=(value:unknown)=>({ok:true,status:200,json:async()=>value});
beforeEach(()=>{backend.mockReset();globalThis.fetch=backend as typeof fetch;});afterEach(()=>{globalThis.fetch=native;});
test("creates an enterprise draft with artist credits and explicit authorization, never publishes",async()=>{
 backend.mockResolvedValueOnce(response(report)).mockResolvedValueOnce(response({...report,tracks:[track]}));
 render(<OfficialCatalogPanel role="SUPER_ADMIN"/>);
 await screen.findByText("Aucun titre officiel.");
 fireEvent.click(screen.getByRole("button",{name:/Ajouter un titre officiel/}));
 fireEvent.change(screen.getByLabelText("Titre du morceau"),{target:{value:track.title}});
 fireEvent.change(screen.getByLabelText("Artiste crédité"),{target:{value:track.artistCredit}});
 fireEvent.change(screen.getByLabelText("Titulaire des droits"),{target:{value:track.rightsHolder}});
 fireEvent.change(screen.getByLabelText("Référence de l’autorisation"),{target:{value:track.authorizationRef}});
 expect(screen.getByRole("button",{name:"Créer le brouillon officiel"})).toBeDisabled();
 fireEvent.click(screen.getByRole("checkbox"));
 fireEvent.click(screen.getByRole("button",{name:"Créer le brouillon officiel"}));
 expect(await screen.findByText(track.title)).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Soumettre à la revue"})).toBeDisabled();
 expect(screen.queryByRole("button",{name:/Publier maintenant/})).not.toBeInTheDocument();
 expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"CREATE",title:track.title,artistCredit:track.artistCredit,rightsHolder:track.rightsHolder,authorizationRef:track.authorizationRef,rightsAttested:true});
});
test("audio role can deposit but cannot create or select official titles",async()=>{
 backend.mockResolvedValueOnce(response({...report,tracks:[track]}));
 render(<OfficialCatalogPanel role="AUDIO_MANAGER"/>);
 await screen.findByText(track.title);
 expect(screen.getByLabelText("Déposer audio "+track.title)).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:/Ajouter un titre officiel|Sélectionner|Soumettre à la revue/})).not.toBeInTheDocument();
});
test("shows acoustic measurements and blocks submission when quality is pending or poor",async()=>{
 const poor={verdict:"CORRECTION_REQUIRED",analyzedAt:"2026-12-22T00:00:00Z",issues:[{code:"LOUDNESS_LOW",severity:"CORRECTION"}],technical:{sampleRate:44100,channels:2,bitDepth:16,bitrate:1411200,durationSeconds:180},acoustic:{integratedLufs:-32,truePeakDbtp:-12,loudnessRangeLu:4,longSilenceSeconds:0}};
 backend.mockResolvedValueOnce(response({...report,tracks:[{...track,audio:{format:"WAV",sizeBytes:256,quality:poor}}]}));
 render(<OfficialCatalogPanel role="SUPER_ADMIN"/>);
 expect(await screen.findByText("Correction sonore nécessaire")).toBeInTheDocument();
 expect(screen.getByText("Volume trop faible (sous −24 LUFS)")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Soumettre à la revue"})).toBeDisabled();
});
test("a technically conforming file may be submitted to private review",async()=>{
 const quality={verdict:"TECHNICAL_PASSED",analyzedAt:"2026-12-22T00:00:00Z",issues:[],technical:{sampleRate:44100,channels:2,bitDepth:16,bitrate:1411200,durationSeconds:180},acoustic:{integratedLufs:-14,truePeakDbtp:-2,loudnessRangeLu:4,longSilenceSeconds:0}};
 backend.mockResolvedValueOnce(response({...report,tracks:[{...track,audio:{format:"WAV",sizeBytes:256,quality}}]}));
 render(<OfficialCatalogPanel role="SUPER_ADMIN"/>);
 expect(await screen.findByText("Contrôle sonore réussi")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Soumettre à la revue"})).toBeEnabled();
});
test("private listening and review require both attestations",async()=>{
 const quality={verdict:"TECHNICAL_PASSED",analyzedAt:"2026-12-22T00:00:00Z",issues:[],technical:{sampleRate:44100,channels:2,bitDepth:16,bitrate:1411200,durationSeconds:180},acoustic:{integratedLufs:-14,truePeakDbtp:-2,loudnessRangeLu:4,longSilenceSeconds:0}};
 const submitted={...track,status:"SUBMITTED",submissionVersion:id,review:null,audio:{format:"WAV",sizeBytes:256,quality}};
 const reviewed={...submitted,review:{decision:"APPROVED",reason:"RIGHTS_AND_SOUND_VERIFIED",listened:true,rightsVerified:true,reviewedAt:"2026-12-22T01:00:00Z"}};
 backend.mockResolvedValueOnce(response({...report,tracks:[submitted]})).mockResolvedValueOnce(response({...report,tracks:[reviewed]}));
 const confirm=jest.spyOn(window,"confirm").mockReturnValue(true);
 try{
  render(<OfficialCatalogPanel role="SUPER_ADMIN"/>);
  expect(await screen.findByLabelText("Écoute privée "+track.title)).toHaveAttribute("src","/api/local-staff/official-preview?trackId="+id);
  expect(screen.getByRole("button",{name:"Valider la revue"})).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/J’ai écouté le morceau/));
  expect(screen.getByRole("button",{name:"Valider la revue"})).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/J’ai examiné le justificatif/));
  fireEvent.click(screen.getByRole("button",{name:"Valider la revue"}));
  expect(await screen.findByText("Revue éditoriale validée")).toBeInTheDocument();
  expect(JSON.parse(backend.mock.calls[1][1].body)).toEqual({action:"REVIEW",trackId:id,submissionVersion:id,decision:"APPROVED",reason:"RIGHTS_AND_SOUND_VERIFIED",listened:true,rightsVerified:true});
 }finally{confirm.mockRestore();}
});
