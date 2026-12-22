import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {ReleaseCommercePage} from "@/features/artist-studio/components/ReleaseCommercePage";
import {commerceId} from "@/features/artist-studio/services/release-commerce-contract";
export const metadata:Metadata={title:"Prix prévu et préparation | Artist Studio",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{releaseId:string}>}){
 const {releaseId}=await params;
 if(!commerceId(releaseId))notFound();
 return <ReleaseCommercePage releaseId={releaseId.toLowerCase()}/>;
}
