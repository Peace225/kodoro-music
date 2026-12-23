import { render,screen } from "@testing-library/react";
import { useListenerAccount,type ListenerAccount } from "@/features/auth/components/ListenerAccountProvider";
import { ArtistDraftAudioPage } from "../ArtistDraftAudioPage";
import { artistAudioRequest } from "../../services/artist-audio-api";
import { parseArtistAudioResponse } from "../../services/artist-audio-contract";
jest.mock("@/features/auth/components/ListenerAccountProvider",()=>({useListenerAccount:jest.fn()}));
jest.mock("../../services/artist-audio-api",()=>({...jest.requireActual("../../services/artist-audio-api"),artistAudioRequest:jest.fn()}));
const account=jest.mocked(useListenerAccount as ()=>Pick<ListenerAccount,"status"|"profile">|null);
const service=jest.mocked(artistAudioRequest);
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", at="2026-12-21T22:00:00Z";
const source={draftId:id,audio:{format:"WAV" as const,sizeBytes:512,uploadedAt:at,rightsAttestedAt:at}};
test("accepts a private verdict, never treats it as a publication decision and strips extra data",()=>{
  const result=parseArtistAudioResponse({action:"READ",draftId:id},{
    ...source,audio:{...source.audio,analysis:{verdict:"TECHNICAL_PASSED",analyzedAt:at,issues:[],publicationAuthorized:true},content:"private"},
  });
  expect(result).toEqual({...source,audio:{...source.audio,analysis:{verdict:"TECHNICAL_PASSED",analyzedAt:at,issues:[]}}});
  expect(parseArtistAudioResponse({action:"READ",draftId:id},{...source,audio:{...source.audio,analysis:{verdict:"PUBLISHED",analyzedAt:at,issues:[]}}})).toBeNull();
});
test("displays the real verdict and leaves publication closed",async()=>{
  account.mockReturnValue({status:"authenticated",profile:{userId:"a"} as ListenerAccount["profile"]});
  service.mockResolvedValue({...source,audio:{...source.audio,analysis:{verdict:"CORRECTION_REQUIRED",analyzedAt:at,issues:[{code:"LOW_SAMPLE_RATE",severity:"CORRECTION"}]}}});
  render(<ArtistDraftAudioPage draftId={id}/>);
  expect(screen.getByRole("region",{name:"Règles d’acceptation des audios"})).toBeInTheDocument();
  expect(screen.getByText(/MP3 natif à 320 kb\/s minimum/)).toBeInTheDocument();
  expect(await screen.findByText("Correction audio nécessaire")).toBeInTheDocument();
  expect(screen.getByText("Fréquence d’échantillonnage inférieure à 44,1 kHz.")).toBeInTheDocument();
  expect(screen.getByText(/fichier privé, non publié/i)).toBeInTheDocument();
});
