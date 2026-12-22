import type {Metadata} from "next";
import {ArtistAccountPage} from "@/features/artist-studio/components/ArtistAccountPage";
export const metadata:Metadata={title:"Profil et sorties | Artist Studio",robots:{index:false,follow:false}};
export default function Page(){return <ArtistAccountPage/>;}
