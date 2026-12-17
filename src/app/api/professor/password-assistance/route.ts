import { NextRequest, NextResponse } from "next/server";
import { teacherIdentifier } from "@/lib/teacher-login";
import { requestTeacherPasswordAssistance } from "@/lib/teacher-password-assistance";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

const GENERIC_RESPONSE = {
  ok: true,
  message: "Si un accès professeur correspond, le service client vous contactera après vérification. Si votre email est partagé, utilisez votre numéro de connexion.",
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";

  if (!teacherIdentifier(phone)) {
    return NextResponse.json(
      { error: "Numéro de téléphone ou email invalide." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  await requestTeacherPasswordAssistance({
    phone,
    clientIdentifier: getClientIdentifier(req),
  });

  return NextResponse.json(GENERIC_RESPONSE, { headers: NO_STORE_HEADERS });
}

function getClientIdentifier(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const direct = req.headers.get("x-real-ip")?.trim();
  if (forwarded || direct) return (forwarded || direct || "unknown").slice(0, 200);
  return `unknown:${(req.headers.get("user-agent") || "unknown").slice(0, 200)}`;
}
