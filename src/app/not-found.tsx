import Link from "next/link";
import { Compass } from "lucide-react";
import { PrivateAccessShell } from "@/components/managed/private-access-shell";

export default function NotFound() {
  return (
    <PrivateAccessShell>
      <section data-auth-page>
        <div data-private-login-layout>
          <div data-auth-surface className="text-center">
            <div data-auth-icon aria-hidden="true"><Compass /></div>
            <h1 className="my-4 text-2xl">Page introuvable</h1>
            <p className="text-sm leading-6 text-slate-600">Vérifiez le lien reçu ou revenez à l’accueil pour poursuivre votre visite.</p>
            <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#17395e] px-5 font-semibold text-white">Retour à l’accueil</Link>
            <p><Link href="/aide" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#17395e] underline underline-offset-4">Consulter le centre d’aide</Link></p>
          </div>
        </div>
      </section>
    </PrivateAccessShell>
  );
}
