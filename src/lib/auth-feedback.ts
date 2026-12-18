import { getSafeInternalReturnPath } from "@/lib/safe-return-path";

export type LoginRole = "CLIENT" | "ADMIN" | "TEACHER";

export const AUTH_FAILURE = {
  unavailable: "AUTH_SERVICE_UNAVAILABLE",
  wrongSpace: "AUTH_WRONG_SPACE",
  disabled: "AUTH_ACCESS_DISABLED",
  temporaryExpired: "AUTH_TEMPORARY_EXPIRED",
  session: "AUTH_SESSION_UNAVAILABLE",
  limited: "AUTH_RATE_LIMITED",
} as const;

const knownFailures = new Set<string>(Object.values(AUTH_FAILURE));

export async function authenticationBoundary<T>(provider: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof Error && knownFailures.has(error.message)) throw error;
    // Do not propagate ORM diagnostics (which may contain identifiers) into the
    // NextAuth error URL. Keep only a technical code in the private server log.
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "UNKNOWN";
    console.error(JSON.stringify({ scope: "authentication", provider, code: /^[A-Z0-9_]{1,32}$/i.test(code) ? code : "UNKNOWN" }));
    throw new Error(AUTH_FAILURE.unavailable);
  }
}

export function loginErrorMessage(code: unknown, role: LoginRole, status?: number) {
  if (status === 429 || code === AUTH_FAILURE.limited) return "Trop de tentatives rapprochées. Attendez une minute avant de réessayer.";
  switch (code) {
    case AUTH_FAILURE.wrongSpace:
      return "Ces identifiants ne correspondent pas à cet espace. Utilisez l’accès associé à votre compte.";
    case AUTH_FAILURE.disabled:
      return "L’accès de ce compte est désactivé. Contactez Compétence pour le faire vérifier.";
    case AUTH_FAILURE.temporaryExpired:
      if (role === "TEACHER") return "Votre accès temporaire a expiré ou a déjà été utilisé. Récupérez votre accès ci-dessous.";
      return "Ce mot de passe temporaire a expiré ou a déjà été utilisé. Demandez un nouvel accès temporaire à Compétence.";
    case "CredentialsSignin":
      return role === "TEACHER" ? "Identifiants incorrects. Essayez votre numéro de connexion personnel si votre email est partagé." : role === "ADMIN" ? "Vérifiez votre email et votre mot de passe. Si votre accès privé a expiré, rouvrez le lien d’origine." : "Identifiants incorrects. Si aucun téléphone n’est associé au compte, utilisez votre email.";
    case AUTH_FAILURE.session:
      return "La connexion n’a pas pu être finalisée. Autorisez les cookies du site puis réessayez.";
    default:
      return "Le service de connexion est momentanément indisponible. Vos identifiants n’ont pas été modifiés. Réessayez dans quelques instants.";
  }
}

export function loginResultError(result: { error?: string | null; ok?: boolean; status?: number; url?: string | null } | undefined, role: LoginRole) {
  if (!result) return loginErrorMessage(AUTH_FAILURE.unavailable, role);
  if (result.error || result.ok !== true || result.status === 429) return loginErrorMessage(result.error, role, result.status);
  try {
    if (!result.url || new URL(result.url, "https://competence.local").searchParams.has("csrf")) return loginErrorMessage(AUTH_FAILURE.session, role);
  } catch { return loginErrorMessage(AUTH_FAILURE.session, role); }
  return null;
}

export async function readLoginSession(role: LoginRole) {
  const response = await fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" });
  if (response.status === 429) throw new Error(AUTH_FAILURE.limited);
  if (!response.ok) throw new Error(AUTH_FAILURE.unavailable);
  const data = await response.json().catch(() => null);
  if (!data?.user) throw new Error(AUTH_FAILURE.session);
  if (data.user.role !== role) throw new Error(AUTH_FAILURE.wrongSpace);
  return data.user as { role: LoginRole; passwordMustChange?: boolean; portalPasswordMustChange?: boolean };
}

// Retry only the session read. Replaying a sign-in could consume a temporary
// password twice. A different role or a rate limit must stop immediately.
export async function confirmLoginSession(role: LoginRole) {
  for (const delay of [0, 350, 1000]) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      return await readLoginSession(role);
    } catch (error) {
      if (error instanceof Error && (error.message === AUTH_FAILURE.wrongSpace || error.message === AUTH_FAILURE.limited)) throw error;
      if (delay === 1000) throw error;
    }
  }
  throw new Error(AUTH_FAILURE.unavailable);
}

export function loginDestination(role: LoginRole, from?: string | null, mustChangePassword = false) {
  if (mustChangePassword) return role === "TEACHER" ? "/professeur/parametres?motDePasseTemporaire=1" : "/client/parametres?motDePasseTemporaire=1";
  const safe = getSafeInternalReturnPath(from);
  const pathname = safe ? new URL(safe, "https://competence.local").pathname : "";
  const admin = /^\/admin(?:\/|$)/.test(pathname);
  const teacher = /^\/professeur(?:\/|$)/.test(pathname);
  if (role === "ADMIN") return safe && admin && pathname !== "/admin/connexion" ? safe : "/admin";
  if (role === "TEACHER") return safe && teacher && pathname !== "/professeur/connexion" ? safe : "/professeur";
  return safe && !admin && !teacher && !["/connexion", "/inscription"].includes(pathname) ? safe : "/client";
}
