import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notification-delivery";
import { z } from "zod";
import { managedD1IntakeEnabled, recordD1Contact } from "@/lib/managed-d1-intake";
import { managedBody, managedError, managedGuard } from "@/lib/managed-courses-http";

const schema = z.object({
  name: z.string().trim().min(2, "Le nom doit comporter au moins 2 caractères").max(100),
  email: z.string().trim().email("Email invalide").max(254),
  phone: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(2, "Le sujet est requis").max(200),
  message: z.string().trim().min(10, "Le message doit comporter au moins 10 caractères").max(5_000),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    managedGuard(req);
    body = await managedBody(req);
  } catch (error) {
    return managedError(error);
  }
  if (!body) {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Données invalides" },
      { status: 400 }
    );
  }

  const { name, email, phone, subject, message } = parsed.data;

  if (managedD1IntakeEnabled()) {
    try {
      await recordD1Contact({ name, email: email.toLowerCase(), phone: phone || null, subject, message });
      return NextResponse.json({ ok: true });
    } catch (error) {
      return managedError(error);
    }
  }

  try {
    const contactMessage = await db.contactMessage.create({
      data: {
        name,
        email: email.toLowerCase().trim(),
        phone: phone?.trim() || null,
        subject,
        message,
      },
    });

    const supportEmail = await getSupportEmail();
    const delivery = supportEmail
      ? await sendEmail({
          to: supportEmail,
          subject: `Nouveau message contact - ${subject}`,
          text: [
            "Nouveau message reçu depuis la page contact Compétence.",
            "",
            `Nom : ${name}`,
            `Email : ${email.toLowerCase().trim()}`,
            phone?.trim() ? `Téléphone : ${phone.trim()}` : "Téléphone : non renseigné",
            `Sujet : ${subject}`,
            "",
            "Message :",
            message,
            "",
            "Ce message est également enregistré dans Admin > Messages.",
          ].join("\n"),
        })
      : {
          ok: false,
          configured: false,
          message: "Email service client non configuré.",
        };

    await db.notification.create({
      data: {
        title: "Nouveau message contact",
        message: `${name} a envoyé un message: ${subject}. ${delivery.ok ? "Email service client envoyé." : delivery.message}`,
        type: "CONTACT_MESSAGE",
        recipientType: "ADMIN",
        channel: "INTERNAL",
        status: "CREATED",
        priority: "IMPORTANT",
        sentAt: new Date(),
        link: "/admin/messages",
        actionLabel: "Voir messages",
        response: `contactMessageId=${contactMessage.id}`,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api/contact] error:", e);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre message. Réessayez." },
      { status: 500 }
    );
  }
}

async function getSupportEmail() {
  const setting = await db.setting.findUnique({ where: { key: "support_email" } });
  return setting?.value?.trim() || process.env.SUPPORT_EMAIL || "contact@competence.ci";
}
