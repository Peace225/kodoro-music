import type {Metadata} from "next";
import {ArtistMobileMoneyPage} from "@/features/artist-studio/components/ArtistMobileMoneyPage";
export const metadata:Metadata={title:"Mobile Money artiste | Ködörö Music",robots:{index:false,follow:false}};
export default function Page(){return <ArtistMobileMoneyPage/>;}
