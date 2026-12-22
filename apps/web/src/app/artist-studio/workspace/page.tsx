import type { Metadata } from "next";
import { ArtistDraftsPage } from "@/features/artist-studio/components/ArtistDraftsPage";
export const metadata:Metadata={title:"Brouillons privés | Artist Studio"};
export default function Page(){return <ArtistDraftsPage/>;}
