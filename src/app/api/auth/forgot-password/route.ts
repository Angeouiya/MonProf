import { after, NextRequest, NextResponse } from "next/server";
import {
  flushPasswordEmailOutbox,
  requestPasswordResetAssistanceByPhone,
  requestPasswordResetEmail,
} from "@/lib/password-email-outbox";
import { normalizeLoginPhone } from "@/lib/account-phone";
import { getPublicAppOrigin } from "@/lib/public-url";
import { publishPasswordEmailJob } from "@/lib/password-email-queue";

export const maxDuration = 30;

const GENERIC_RESPONSE = {
  ok: true,
  message: "Si un compte Compétence existe avec cet email, un lien de réinitialisation sera envoyé.",
};
const GENERIC_PHONE_RESPONSE = {
  ok: true,
  message: "Si ce numéro correspond à un compte, vérifiez votre email. Sans email enregistré, le service client recevra votre demande.",
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  let email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const result = !email && phone ? GENERIC_PHONE_RESPONSE : GENERIC_RESPONSE;

  if (!email && phone) {
    const normalized = normalizeLoginPhone(phone);
    if (!normalized) {
      return NextResponse.json({ error: "Numéro de téléphone invalide." }, { status: 400 });
    }
    const assistance = await requestPasswordResetAssistanceByPhone({
      phone: normalized,
      clientIdentifier: getClientIdentifier(req),
    });
    if (!("resetEmail" in assistance) || !assistance.resetEmail) return NextResponse.json(result);
    email = assistance.resetEmail;
  }

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Adresse email ou téléphone invalide." }, { status: 400 });
  }

  const request = await requestPasswordResetEmail({
    email,
    clientIdentifier: getClientIdentifier(req),
    appOrigin: getPublicAppOrigin(req),
  });

  // Une demande répétée doit aussi réveiller un job encore actif. La
  // file répond vite et l'outbox garde l'idempotence si plusieurs messages
  // arrivent pour le même job.
  if (request.jobId) {
    const dispatch = await publishPasswordEmailJob(request.jobId);
    if (dispatch.queued) {
      return NextResponse.json(result);
    }

    // Secours hors Cloudflare ou si la file est momentanément indisponible.
    after(async () => {
      try {
        await flushPasswordEmailOutbox({ jobIds: [request.jobId!], limit: 1 });
      } catch (error) {
        console.error(
          "[password-reset] Immediate outbox flush failed; the cron will retry.",
          error instanceof Error ? error.message : error,
        );
      }
    });
  }

  return NextResponse.json(result);
}

function getClientIdentifier(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const direct = req.headers.get("x-real-ip")?.trim();
  if (forwarded || direct) return forwarded || direct || "unknown";
  return `unknown:${(req.headers.get("user-agent") || "unknown").slice(0, 200)}`;
}
