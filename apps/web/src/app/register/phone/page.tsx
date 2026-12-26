import Link from "next/link";
import AuthLayout from "../../../features/auth/components/AuthLayout";
import ListenerExpressForm from "../../../features/auth/components/ListenerExpressForm";
import { getLocalPhoneRegistrationConfig } from "../../../features/auth/data/local-phone-registration";

import {safeSignupRole} from "../../../features/auth/data/workspace-signup";
import {safePurchaseReturn} from "../../../features/auth/data/purchase-return";

export const dynamic = "force-dynamic";

export default async function PhoneRegistrationPage({searchParams}:{searchParams:Promise<{returnTo?:string|string[];role?:string|string[]}>}) {
  const params=await searchParams;
  const returnTo=safePurchaseReturn(params.returnTo);
  const role=safeSignupRole(params.role);
  const config = getLocalPhoneRegistrationConfig();

  return (
    <AuthLayout compact>
      {config ? (
        <ListenerExpressForm config={{testPhone:config.testPhone,terms:config.terms,privacy:config.privacy}} returnTo={returnTo??undefined} role={role??undefined} />
      ) : (
        <div className="space-y-4">
          <h1 className="text-3xl font-black">Inscription téléphonique indisponible</h1>
          <p className="text-sm text-zinc-400">
            Ce parcours est actuellement réservé aux tests locaux du simulateur KÖDÖRÖ MUSIC.
          </p>
          <Link href="/register" className="inline-flex rounded-xl bg-[#ff783e] px-5 py-3 font-bold text-black">
            Retour aux profils
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
