import type { Metadata } from "next";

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

  const role = params.role?.toLowerCase();

  const initialType: AccountType =
    role === "artist" ? "ARTIST" :
    role === "professional" ? "PROFESSIONAL" :
    role === "organization" ? "ORGANIZATION" :
    "FAN";

  return (
    <AuthLayout>
      <RegisterForm initialType={initialType} phoneRegistrationEnabled={Boolean(getLocalPhoneRegistrationConfig())} />
    </AuthLayout>
  );
}
