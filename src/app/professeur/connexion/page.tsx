"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useLoginReady } from "@/components/auth/use-login-ready";
import { ArrowRight, CheckCircle2, Info, Loader2, Lock, Mail, Phone, ShieldCheck } from "lucide-react";
import { PrivateAccessShell } from "@/components/managed/private-access-shell";
import { PasswordInput } from "@/components/shared/password-input";
import { LoginSpaceLinks } from "@/components/shared/login-space-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TEMPORARY_PASSWORD_TTL_HOURS } from "@/lib/temporary-password-policy";
import { AUTH_FAILURE, loginDestination, loginErrorMessage, loginResultError, readLoginSession, confirmLoginSession } from "@/lib/auth-feedback";

function ProfesseurConnexionContent() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/professeur";
  const denied = searchParams.get("error") === "access";
  const passwordChanged = searchParams.get("passwordChanged") === "1";
  const [loginId, setLoginId] = useState("");
  const ready = useLoginReady();
  const [loading, setLoading] = useState(false);
  const [assistanceOpen, setAssistanceOpen] = useState(searchParams.get("recuperation") === "1");
  const [assistancePhone, setAssistancePhone] = useState("");
  const [assistanceLoading, setAssistanceLoading] = useState(false);
  const [assistanceSent, setAssistanceSent] = useState(false);
  const [assistanceMessage, setAssistanceMessage] = useState<string | null>(null);
  const [assistanceError, setAssistanceError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    denied ? "Accès professeur désactivé ou suspendu. Contactez le service client." : null,
  );

  useEffect(() => {
    let active = true;
    readLoginSession("TEACHER")
      .then((user) => { if (active) window.location.replace(loginDestination("TEACHER", from, user.portalPasswordMustChange)); })
      .catch(() => {});
    return () => { active = false; };
  }, [from]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const fields = new FormData(event.currentTarget);
    const phone = String(fields.get("username") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    setError(null);

    if (!phone.trim() || !password) {
      setError("Saisissez votre téléphone ou votre email et votre mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const result = await signIn("teacher-phone", {
        phone,
        password,
        redirect: false,
      });

      const failure = loginResultError(result, "TEACHER");
      if (failure) {
        setError(failure);
        if (result?.error === AUTH_FAILURE.temporaryExpired) openPasswordAssistance(phone);
        return;
      }
      const user = await confirmLoginSession("TEACHER");
      window.location.replace(loginDestination("TEACHER", from, user.portalPasswordMustChange));
    } catch (err: unknown) {
      setError(loginErrorMessage(err instanceof Error ? err.message : undefined, "TEACHER"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (assistanceOpen && !assistanceSent) document.getElementById("teacher-assistance-phone")?.focus();
  }, [assistanceOpen, assistanceSent]);

  function openPasswordAssistance(identifier = loginId) {
    setAssistanceSent(false);
    setAssistanceOpen(true);
    setAssistanceError(null);
    setAssistancePhone(identifier.trim());
  }

  async function handlePasswordAssistance(event: React.FormEvent) {
    event.preventDefault();
    if (assistanceLoading) return;
    setAssistanceError(null);
    setAssistanceMessage(null);

    if (!assistancePhone.trim()) {
      setAssistanceError("Saisissez le téléphone ou l’email de votre compte professeur.");
      return;
    }

    setAssistanceLoading(true);
    try {
      const response = await fetch("/api/professor/password-assistance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ phone: assistancePhone }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAssistanceError(data.error || "Demande impossible. Vérifiez le numéro saisi.");
        return;
      }

      setAssistanceSent(true);
      setAssistanceMessage(data.message || "Votre demande a été prise en compte.");
    } catch {
      setAssistanceError("Le service est momentanément indisponible. Utilisez le contact email ci-dessous.");
    } finally {
      setAssistanceLoading(false);
    }
  }

  return (
    <PrivateAccessShell>
      <section data-auth-page>
        <div data-private-login-layout>

          <div className="mx-auto w-full max-w-md">
            <div className="mb-5 text-center">
              <div data-auth-icon aria-hidden="true">
                <Phone className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-semibold tracking-normal text-[#111827] sm:text-3xl">
                Connexion professeur
              </h1>
              <p className="mt-2 text-sm font-medium leading-6 text-[#64748B]">
                Utilisez votre numéro de connexion, votre numéro de contact ou votre email personnel.
              </p>
            </div>

            <LoginSpaceLinks active="TEACHER" />
            <div data-auth-surface>
              {passwordChanged && (
                <div
                  data-password-changed-login-state
                  className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold leading-6 text-emerald-800"
                  role="status"
                  aria-live="polite"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>Mot de passe professeur modifié. Reconnectez-vous avec le nouveau mot de passe.</span>
                </div>
              )}
              {error && (
                <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-300 bg-white px-3 py-2.5 text-sm font-semibold text-red-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form method="post" onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="teacher-phone">Téléphone ou email</Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <Input
                      id="teacher-phone"
                      name="username"
                      type="text"
                      autoCapitalize="none"
                      spellCheck={false}
                      autoComplete="username"
                      required
                      value={loginId}
                      onChange={(event) => setLoginId(event.target.value)}
                      placeholder="Téléphone ou email"
                      className="h-12 rounded-lg border-[#DDE6F7] bg-white pl-10 text-sm focus-visible:ring-[#9AAAD0]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="teacher-password">Mot de passe d'accès</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <PasswordInput
                      id="teacher-password"
                      name="password"
                      autoComplete="current-password"
                      required
                      placeholder="••••••••"
                      className="h-12 rounded-lg border-[#DDE6F7] bg-white pl-10 pr-14 text-sm focus-visible:ring-[#9AAAD0]"
                    />
                  </div>
                </div>

                <Button type="submit" data-auth-submit size="lg" className="min-h-12 w-full rounded-lg bg-[#111B4D] text-white hover:bg-[#1E2A78]" disabled={!ready || loading}>
                  {loading ? "Connexion..." : "Entrer dans l'espace professeur"}
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </Button>
                <button
                  type="button"
                  onClick={() => openPasswordAssistance()}
                  className="inline-flex min-h-10 items-center text-left text-sm font-semibold text-[#111B4D] hover:underline"
                >
                  Mot de passe oublié ou accès expiré ?
                </button>
              </form>

              {assistanceOpen && (
                <section className="mt-5 rounded-lg border border-[#CAD7F2] bg-[#F8FAFF] p-4" aria-labelledby="teacher-password-assistance-title">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 id="teacher-password-assistance-title" className="text-sm font-semibold text-[#111827]">
                        Récupération de l'accès professeur
                      </h2>
                      <p className="mt-1 text-xs font-medium leading-5 text-[#64748B]">
                        Indiquez votre téléphone ou votre email. Si votre premier accès a expiré et que vous êtes éligible, demandez un nouveau lien quand vous êtes prêt. Il sera valable une heure. Dans les autres cas, le service client vérifiera votre identité.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAssistanceOpen(false)}
                      className="shrink-0 text-xs font-semibold text-[#64748B] hover:text-[#111B4D] hover:underline"
                    >
                      Fermer
                    </button>
                  </div>

                  {assistanceSent ? (
                    <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-white p-3" aria-live="polite">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <p className="text-sm font-medium leading-6 text-emerald-900">{assistanceMessage}</p>
                    </div>
                  ) : (
                    <form onSubmit={handlePasswordAssistance} className="mt-4 space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="teacher-assistance-phone">Téléphone ou email du professeur</Label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <Input
                            id="teacher-assistance-phone"
                            type="text"
                            autoComplete="username"
                            required
                            value={assistancePhone}
                            onChange={(event) => setAssistancePhone(event.target.value)}
                            placeholder="Téléphone ou email"
                            className="h-11 rounded-lg border-[#DDE6F7] bg-white pl-10 text-sm focus-visible:ring-[#9AAAD0]"
                          />
                        </div>
                      </div>
                      {assistanceError && (
                        <p className="text-sm font-semibold text-red-700" role="alert">{assistanceError}</p>
                      )}
                      <Button type="submit" variant="outline" className="min-h-11 w-full border-[#CAD7F2] bg-white text-[#111B4D]" disabled={assistanceLoading}>
                        {assistanceLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                        {assistanceLoading ? "Transmission..." : "Récupérer mon accès"}
                      </Button>
                    </form>
                  )}

                  <a
                    href="/contact?sujet=compte"
                    className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#111B4D] hover:underline"
                  >
                    <Mail className="h-4 w-4" />
                    Écrire au service client
                  </a>
                </section>
              )}

              <details className="mt-5 rounded-lg border border-[#DDE6F7] bg-white p-3 text-xs leading-5 text-[#64748B]">
                <summary className="cursor-pointer font-semibold">Accès et mot de passe temporaire</summary>
                <p className="font-semibold uppercase tracking-wide text-[#111B4D]">Important</p>
                <p className="mt-1">
                  Si plusieurs professeurs partagent un email ou un numéro de contact, utilisez votre numéro de connexion personnel. Le service client active votre accès.
                </p>
                <p className="mt-2">
                  Un lien d’activation reçu par email est valable une heure. Si le service client vous confie un mot de passe temporaire, il reste valable {TEMPORARY_PASSWORD_TTL_HOURS} heures pour une seule connexion. Vous devrez le remplacer immédiatement.
                </p>
                <p className="mt-2">
                  Avant votre première connexion, lisez et acceptez les conditions présentées par le service client.{" "}
                  <Link href="/conditions-utilisation" className="font-semibold text-[#111B4D] hover:underline">
                    conditions d'utilisation
                  </Link>{" "}
                  et{" "}
                  <Link href="/politique-confidentialite" className="font-semibold text-[#111B4D] hover:underline">
                    politique de confidentialité
                  </Link>
                  .
                </p>
              </details>
            </div>
          </div>
        </div>
      </section>
    </PrivateAccessShell>
  );
}

export default function ProfesseurConnexionPage() {
  return (
    <Suspense fallback={null}>
      <ProfesseurConnexionContent />
    </Suspense>
  );
}
