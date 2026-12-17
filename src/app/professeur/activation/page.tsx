import { Suspense } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { PrivateAccessShell } from "@/components/managed/private-access-shell";
import { ResetPasswordForm } from "@/app/reinitialiser-mot-de-passe/reset-password-form";

export const metadata = { title: "Activation professeur", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function ActivationPage() {
  return (
    <PrivateAccessShell>
      <section data-auth-page>
        <div data-private-login-layout>
          <div className="mx-auto w-full max-w-md">
            <div data-auth-icon aria-hidden="true"><LockKeyhole /></div>
            <h1 className="my-4 text-center text-2xl font-semibold">Activer mon espace professeur</h1>
            <div data-auth-surface>
              <p className="text-sm leading-6 text-slate-600">
                Choisissez un mot de passe personnel. Vous pourrez ensuite vous connecter avec votre email ou votre téléphone.
              </p>
              <Suspense fallback={<p role="status">Chargement du lien…</p>}>
                <ResetPasswordForm teacher loginHref="/professeur/connexion" />
              </Suspense>
              <Link className="mt-4 block py-3 text-center text-sm font-semibold text-[#17395e] underline" href="/professeur/connexion?recuperation=1">
                Demander un nouveau lien
              </Link>
              <Link className="block py-3 text-center text-sm font-semibold text-[#17395e]" href="/professeur/connexion">
                Retour à la connexion
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PrivateAccessShell>
  );
}
