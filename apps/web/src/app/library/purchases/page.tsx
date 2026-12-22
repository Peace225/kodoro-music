import type {Metadata} from "next";
import {ListenerPurchasesPage} from "@/features/library/components/ListenerPurchasesPage";

export const metadata: Metadata = { title:"Mes achats | Ködörö Music", robots:{index:false,follow:false} };

export default function Page() {
  return <ListenerPurchasesPage/>;
}
