import type {Metadata} from "next";
import {ArtistRevenuePage} from "@/features/artist-studio/components/ArtistRevenuePage";
export const metadata:Metadata={title:"Revenus artiste | Ködörö Music",robots:{index:false,follow:false}};
export default function Page(){return <ArtistRevenuePage/>;}
