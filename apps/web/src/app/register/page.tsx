import type { Metadata } from "next";
import {ExpressRoleChooser} from "../../features/auth/components/ExpressRoleChooser";
import {safeSignupRole} from "../../features/auth/data/workspace-signup";

import AuthLayout from "../../features/auth/components/AuthLayout";
import RegisterForm from "../../features/auth/components/RegisterForm";
import { getLocalPhoneRegistrationConfig } from "../../features/auth/data/local-phone-registration";

import type {
  AccountType
} from "../../features/auth/data/accountTypes";

export const metadata: Metadata = {
  title: "Inscription | KÖDÖRÖ MUSIC",
  description: "Rejoignez l'écosystème musical KÖDÖRÖ MUSIC."
};

export default async function RegisterPage({
  searchParams
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const params = await searchParams;

  const role = safeSignupRole(params.role);
  const local = getLocalPhoneRegistrationConfig();
  if(local)return <AuthLayout compact><ExpressRoleChooser initialRole={role??undefined}/></AuthLayout>;

  const initialType: AccountType =
    role === "artist" ? "ARTIST" :
    role === "professional" ? "PROFESSIONAL" :
    role === "organization" ? "ORGANIZATION" :
    "FAN";

  return (
    <AuthLayout>
      <RegisterForm initialType={initialType} phoneRegistrationEnabled={false} />
    </AuthLayout>
  );
}
