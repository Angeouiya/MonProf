import { Suspense } from "react";
import Link from "next/link";
import { RecoveryPanel } from "@/components/auth/recovery-panel";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = { title: "Nouveau mot de passe", robots: { index: false }, referrer: "no-referrer" as const };

export default function ResetPasswordPage() {
  const loginHref = "/connexion";
  return (
    <RecoveryPanel title="Nouveau mot de passe" description="Choisissez un mot de passe personnel pour retrouver votre espace client.">
      <Suspense fallback={<p role="status">Chargement du lien…</p>}>
        <ResetPasswordForm loginHref={loginHref} />
      </Suspense>
      <Link href="/mot-de-passe-oublie" className="mt-4 block py-3 text-center text-sm font-semibold underline">Demander un nouveau lien</Link>
      <Link href={loginHref} className="block py-3 text-center text-sm font-semibold">Retour à la connexion</Link>
    </RecoveryPanel>
  );
}
