import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {StaffDashboardPage} from "@/features/admin/components/StaffDashboard";
export const metadata:Metadata={title:"Administration locale | Ködörö Music",robots:{index:false,follow:false}};
export default function Page(){
 if(process.env.NODE_ENV!=="development"||process.env.KODORO_LOCAL_STAFF!=="1")notFound();
 return <StaffDashboardPage/>;
}
