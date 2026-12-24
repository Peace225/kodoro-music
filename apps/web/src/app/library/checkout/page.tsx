import type {Metadata} from "next";
import Link from "next/link";
import {LocalCartPage} from "@/features/library/components/LocalCartPage";
import {cartId} from "@/features/library/services/local-cart-contract";
export const metadata:Metadata={title:"Finaliser ma commande | Ködörö Music",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{only?:string|string[]}>}){
 const {only}=await searchParams;
 if(only!==undefined&&!cartId(only))return <main className="p-6"><h1>Commande indisponible</h1><Link href="/library/cart">Retour au panier</Link></main>;
 return <LocalCartPage mode="checkout" only={only}/>;
}
