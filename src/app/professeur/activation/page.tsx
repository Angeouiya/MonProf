import { Suspense } from "react";
import Link from "next/link";
import { RecoveryPanel } from "@/components/auth/recovery-panel";
import { ResetPasswordForm } from "@/app/reinitialiser-mot-de-passe/reset-password-form";

export const metadata = { title: "Activation professeur", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function ActivationPage() {
  return (
    <RecoveryPanel title="Activer mon espace professeur" description="Choisissez un mot de passe personnel. Vous pourrez ensuite vous connecter avec votre email ou votre téléphone.">
      <Suspense fallback={<p role="status">Chargement du lien…</p>}>
        <ResetPasswordForm teacher loginHref="/professeur/connexion" />
      </Suspense>
      <Link className="mt-4 block py-3 text-center text-sm font-semibold underline" href="/professeur/connexion?recuperation=1">Demander un nouveau lien</Link>
      <Link className="block py-3 text-center text-sm font-semibold" href="/professeur/connexion">Retour à la connexion</Link>
    </RecoveryPanel>
  );
}
