"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Info, Lock, Mail, ShieldCheck, UserRound } from "lucide-react";
import { signIn } from "next-auth/react";
import { PublicLayout } from "@/components/layouts/public-layout";
import { PasswordInput } from "@/components/shared/password-input";
import { LoginSpaceLinks } from "@/components/shared/login-space-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSafeInternalReturnPath } from "@/lib/safe-return-path";
import { loginDestination, loginErrorMessage, loginResultError, readLoginSession } from "@/lib/auth-feedback";

const FIELD_CLASS = "h-12 rounded-lg border-[#DDE6F7] bg-white pl-10 text-sm focus-visible:ring-[#9AAAD0]";
const PASSWORD_FIELD_CLASS = "h-12 rounded-lg border-[#DDE6F7] bg-white pl-10 pr-14 text-sm focus-visible:ring-[#9AAAD0]";

function ConnexionContent() {
  const searchParams = useSearchParams();
  const from = getSafeInternalReturnPath(searchParams.get("from"));
  const isAdminAuth = /^\/admin(?:\/|\?|$)/.test(from ?? "");
  const expectedRole = isAdminAuth ? "ADMIN" : "CLIENT";
  const passwordChanged = searchParams.get("passwordChanged") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si déjà connecté, rediriger selon le rôle
  useEffect(() => {
    let active = true;
    readLoginSession(expectedRole)
      .then((user) => {
        if (active) window.location.replace(loginDestination(expectedRole, from, user.passwordMustChange));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [from, expectedRole]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (!email || !password) {
      setError(isAdminAuth
        ? "Veuillez saisir votre email administrateur et votre mot de passe."
        : "Veuillez saisir votre email ou votre téléphone et votre mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        accountRole: expectedRole,
        redirect: false,
      });
      const failure = loginResultError(res, expectedRole);
      if (failure) {
        setError(failure);
        return;
      }
      const user = await readLoginSession(expectedRole);
      // Fresh document request: do not reuse an anonymous protected RSC prefetch.
      window.location.replace(loginDestination(expectedRole, from, user.passwordMustChange));
    } catch (err: unknown) {
      setError(loginErrorMessage(err instanceof Error ? err.message : undefined, expectedRole));
    } finally {
      setLoading(false);
    }
  }

  const formTitle = isAdminAuth ? "Connexion administrateur" : "Connexion client";
  const formDescription = isAdminAuth
    ? "Retrouvez les demandes, les professeurs et la comptabilité."
    : "Retrouvez vos demandes, vos cours et vos paiements.";

  return (
    <PublicLayout>
      <section data-auth-page>
        <div className="mx-auto max-w-xl px-4 py-7 sm:px-6 sm:py-12">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-5 text-center">
              <div data-auth-icon aria-hidden="true">
                {isAdminAuth ? <ShieldCheck className="h-6 w-6" /> : <UserRound className="h-6 w-6" />}
              </div>
              <h1 className="mt-4 text-2xl font-semibold tracking-normal text-[#111827] sm:text-3xl">
                {formTitle}
              </h1>
              <p className="mt-2 text-sm font-medium leading-6 text-[#64748B]">
                {formDescription}
              </p>
            </div>
            <LoginSpaceLinks active={expectedRole} />

            <div data-auth-surface>
              {passwordChanged && (
                <div
                  data-password-changed-login-state
                  className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold leading-6 text-emerald-800"
                  role="status"
                  aria-live="polite"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>Mot de passe modifié. Reconnectez-vous avec votre nouveau mot de passe.</span>
                </div>
              )}
              {error && (
                <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-300 bg-white px-3 py-2.5 text-sm text-red-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">{isAdminAuth ? "Email administrateur" : "Email ou téléphone"}</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <Input
                      id="email"
                      name="username"
                      type={isAdminAuth ? "email" : "text"}
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isAdminAuth ? "admin@exemple.ci" : "vous@exemple.ci ou +225..."}
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Mot de passe</Label>
                    {!isAdminAuth && (
                      <Link href="/mot-de-passe-oublie?compte=client" className="inline-flex min-h-11 items-center text-xs font-semibold text-[#111B4D] underline-offset-4 hover:underline">
                        Mot de passe oublié ?
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <PasswordInput
                      id="password"
                      name="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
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

              {!isAdminAuth && (
                <p className="mt-5 flex flex-col items-center justify-center gap-2 text-center text-sm font-medium text-[#64748B] min-[420px]:flex-row">
                  <span>Pas encore de compte ?</span>
                  <Link
                    href={from ? `/inscription?from=${encodeURIComponent(from)}` : "/inscription"}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DDE6F7] bg-white px-4 font-semibold text-[#111B4D] transition hover:bg-white"
                  >
                    Créer un compte
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export default function ConnexionPage() {
  return (
    <Suspense fallback={null}>
      <ConnexionContent />
    </Suspense>
  );
}
