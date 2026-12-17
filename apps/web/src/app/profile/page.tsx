import { notFound } from "next/navigation";
import { getLocalPhoneRegistrationConfig } from "../../features/auth/data/local-phone-registration";
import ListenerProfilePage from "../../features/auth/components/ListenerProfilePage";

export const dynamic="force-dynamic";
export default function ProfilePage(){
  if(!getLocalPhoneRegistrationConfig())notFound();
  return <ListenerProfilePage/>;
}
