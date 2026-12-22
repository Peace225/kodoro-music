import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArtistDraftAudioPage } from "@/features/artist-studio/components/ArtistDraftAudioPage";
import { parseArtistAudioRequest } from "@/features/artist-studio/services/artist-audio-contract";
export const metadata:Metadata={title:"Dépôt audio privé | Artist Studio",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{draftId:string}>}){
  const {draftId}=await params;
  const action=parseArtistAudioRequest({action:"READ",draftId});
  if(!action)notFound();
  return <ArtistDraftAudioPage draftId={action.draftId}/>;
}
