import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {ArtistPromotionPage} from "@/features/artist-studio/components/ArtistPromotionPage";
export const metadata:Metadata={title:"Promotion artiste | Ködörö Music",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{releaseId:string}>}){
 const {releaseId}=await params;
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(releaseId))notFound();
 return <ArtistPromotionPage releaseId={releaseId.toLowerCase()}/>;
}
