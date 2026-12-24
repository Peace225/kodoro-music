import type {Metadata} from "next";
import {LocalCartPage} from "@/features/library/components/LocalCartPage";
export const metadata:Metadata={title:"Mon panier | Ködörö Music",robots:{index:false,follow:false}};
export default function Page(){return <LocalCartPage/>;}
