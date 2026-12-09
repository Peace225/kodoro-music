import type { Metadata } from "next";

import AuthLayout from "../../features/auth/components/AuthLayout";
import LoginForm from "../../features/auth/components/LoginForm";

export const metadata: Metadata = {
  title: "Connexion | KÖDÖRÖ MUSIC",
  description: "Connectez-vous à votre espace KÖDÖRÖ MUSIC."
};

export default function LoginPage() {
  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
}
