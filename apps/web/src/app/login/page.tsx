import type { Metadata } from "next";
import {ExpressRoleChooser} from "../../features/auth/components/ExpressRoleChooser";
import {getLocalPhoneRegistrationConfig} from "../../features/auth/data/local-phone-registration";
import {safeSignupRole} from "../../features/auth/data/workspace-signup";

import AuthLayout from "../../features/auth/components/AuthLayout";
import LoginForm from "../../features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: "Connexion | KÖDÖRÖ MUSIC",
  description: "Connectez-vous à votre espace KÖDÖRÖ MUSIC."
};

export default async function LoginPage({searchParams}:{searchParams:Promise<{role?:string|string[]}>}) {
  if(getLocalPhoneRegistrationConfig())return <AuthLayout compact><ExpressRoleChooser initialRole={safeSignupRole((await searchParams).role)??undefined} mode="login"/></AuthLayout>;
  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
}
