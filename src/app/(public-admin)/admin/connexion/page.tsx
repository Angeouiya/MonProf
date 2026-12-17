"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, Info, Lock, Mail, ShieldCheck } from "lucide-react";
import { PrivateAccessShell } from "@/components/managed/private-access-shell";
import { PasswordInput } from "@/components/shared/password-input";
import { LoginSpaceLinks } from "@/components/shared/login-space-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginDestination, loginErrorMessage, loginResultError, readLoginSession } from "@/lib/auth-feedback";

const FIELD_CLASS = "h-12 rounded-lg border-[#DDE6F7] bg-white pl-10 text-sm focus-visible:ring-[#9AAAD0]";
const PASSWORD_FIELD_CLASS = "h-12 rounded-lg border-[#DDE6F7] bg-white pl-10 pr-14 text-sm focus-visible:ring-[#9AAAD0]";

function AdminConnexionContent() {
  const searchParams = useSearchParams();
  const passwordChanged = searchParams.get("passwordChanged") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    readLoginSession("ADMIN")
      .then(() => { if (active) window.location.replace("/admin"); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);

    if (!email.trim() || !password) {
      setError("Veuillez saisir l'email administrateur et le mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        accountRole: "ADMIN",
        redirect: false,
      });

      const failure = loginResultError(result, "ADMIN");
      if (failure) {
        setError(failure);
        return;
      }
      await readLoginSession("ADMIN");
      window.location.replace(loginDestination("ADMIN"));
    } catch (err: unknown) {
      setError(loginErrorMessage(err instanceof Error ? err.message : undefined, "ADMIN"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <PrivateAccessShell>
      <section data-auth-page>
        <div data-private-login-layout>

          <div className="mx-auto w-full max-w-md">
            <div className="mb-5 text-center">
              <div data-auth-icon aria-hidden="true">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-semibold tracking-normal text-[#111827] sm:text-3xl">
                Connexion administrateur
              </h1>
              <p className="mt-2 text-sm font-medium leading-6 text-[#64748B]">
                Retrouvez les demandes, les professeurs et la comptabilité.
              </p>
            </div>

            <LoginSpaceLinks active="ADMIN" />
            <div data-auth-surface>
              {passwordChanged && (
                <div
                  data-password-changed-login-state
                  className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold leading-6 text-emerald-800"
                  role="status"
                  aria-live="polite"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>Mot de passe administrateur modifié. Reconnectez-vous avec le nouveau mot de passe.</span>
                </div>
              )}
              {error && (
                <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-300 bg-white px-3 py-2.5 text-sm font-semibold text-red-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-email">Email administrateur</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <Input
                      id="admin-email"
                      name="username"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="admin@competence.ci"
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="admin-password">Mot de passe</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <PasswordInput
                      id="admin-password"
                      name="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Mot de passe administrateur"
                      className={PASSWORD_FIELD_CLASS}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  data-auth-submit
                  size="lg"
                  className="min-h-12 w-full rounded-lg bg-[#111B4D] text-white hover:bg-[#1E2A78]"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#CAD7F2] border-t-white" />
                      Connexion...
                    </>
                  ) : (
                    <>
                      Se connecter
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

              <p className="mt-4 rounded-lg border border-[#DDE6F7] bg-white px-3 py-2 text-xs font-medium leading-5 text-[#64748B]">
                En cas d'oubli, contactez le propriétaire de la plateforme. La récupération publique par email est réservée aux clients.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PrivateAccessShell>
  );
}

export default function AdminConnexionPage() {
  return (
    <Suspense fallback={null}>
      <AdminConnexionContent />
    </Suspense>
  );
}
