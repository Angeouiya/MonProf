import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { activationSelect, activationTarget, activationTokenHash } from "@/lib/teacher-activation";
import { passwordHashRounds, validatePasswordForAccount } from "@/lib/password-policy";
import { TEACHER_PASSWORD_ASSISTANCE_NOTIFICATION_TYPE } from "@/lib/teacher-password-assistance";

const invalid = () => NextResponse.json(
  { error: "Ce lien est expiré ou a déjà été utilisé. Demandez un nouveau lien ou connectez-vous avec votre mot de passe personnel." },
  { status: 400 },
);

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (typeof body?.token !== "string" || !/^[a-f0-9]{64}$/.test(body.token) ||
      typeof body.password !== "string") return invalid();
  const password: string = body.password;
  const policy = validatePasswordForAccount(password, { role: "TEACHER" });
  if (!policy.ok) return NextResponse.json({ error: policy.error }, { status: 400 });
  if (Buffer.byteLength(password, "utf8") > 72) {
    return NextResponse.json({ error: "Mot de passe trop long. Choisissez un mot de passe plus court." }, { status: 400 });
  }

  const tokenHash = activationTokenHash(body.token);
  const record = await db.teacherPasswordResetToken.findUnique({
    where: { tokenHash },
    include: { teacher: { select: { ...activationSelect, portalPasswordHash: true } } },
  });
  if (!record?.deliveredAt || record.usedAt || record.expiresAt <= new Date() ||
      !record.teacher.portalPasswordHash || !await activationTarget(db, record.teacher)) return invalid();
  if (await bcrypt.compare(password, record.teacher.portalPasswordHash)) {
    return NextResponse.json({ error: "Choisissez un mot de passe différent de votre accès temporaire." }, { status: 400 });
  }
  const hash = await bcrypt.hash(password, passwordHashRounds({ role: "TEACHER" }));
  const teacherId = record.teacherId;
  try {
    await db.$transaction(async (tx) => {
      const now = new Date();
      const claimed = await tx.teacherPasswordResetToken.updateMany({
        where: { id: record.id, teacherId, tokenHash, deliveredAt: { not: null }, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) throw new Error("ACTIVATION_INVALID");
      const t = record.teacher;
      const email = await activationTarget(tx, t, now);
      if (!email) throw new Error("ACTIVATION_INVALID");
      const updated = await tx.teacher.updateMany({
        where: {
          id: teacherId, email: t.email, status: "ACTIVE", portalAccessEnabled: true, portalPhone: t.portalPhone,
          portalLastLoginAt: null, portalPasswordMustChange: true, portalPasswordHash: t.portalPasswordHash,
          portalTemporaryPasswordIssuedAt: t.portalTemporaryPasswordIssuedAt, sessionVersion: t.sessionVersion,
        },
        data: {
          email, portalPasswordHash: hash, portalPasswordMustChange: false, portalTemporaryPasswordIssuedAt: null,
          sessionVersion: { increment: 1 }, lastActivityAt: now,
        },
      });
      if (updated.count !== 1) throw new Error("ACTIVATION_INVALID");
      await tx.teacherPasswordResetToken.updateMany({
        where: { teacherId, usedAt: null }, data: { usedAt: now },
      });
      await tx.notification.updateMany({
        where: { teacherId, type: TEACHER_PASSWORD_ASSISTANCE_NOTIFICATION_TYPE, read: false },
        data: { read: true, readAt: now, confirmedAt: now, status: "CONFIRMED", response: "Accès activé par lien personnel." },
      });
      await tx.adminActionLog.create({
        data: { action: "Activation de l’espace professeur", entityType: "Teacher", entityId: teacherId,
          detail: "Premier mot de passe personnel défini par lien à usage unique.", newStatus: "TEACHER_PASSWORD_UPDATED" },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if ((error instanceof Error && error.message === "ACTIVATION_INVALID") ||
        (typeof error === "object" && error && "code" in error && error.code === "P2034")) return invalid();
    return NextResponse.json({ error: "Activation interrompue. Réessayez dans quelques instants." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, redirectTo: "/professeur/connexion" });
}
