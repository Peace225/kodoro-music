import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {ReleaseReviewPage} from "@/features/artist-studio/components/ReleaseReviewPage";
import {reviewId} from "@/features/artist-studio/services/release-review-contract";
export const metadata:Metadata={title:"Déclarations de droits | Artist Studio",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{releaseId:string}>}){
 const {releaseId}=await params;
 if(!reviewId(releaseId))notFound();
 return <ReleaseReviewPage releaseId={releaseId.toLowerCase()}/>;
}
