import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { findTeacherLoginId } from "@/lib/teacher-login";
import { isTemporaryPasswordUsable } from "@/lib/temporary-password-policy";
import { getPasswordEmailProviderForNewJob, type PasswordEmailDispatchSnapshot } from "@/lib/password-email-provider";
import { getPasswordEmailSenderIdentity } from "@/lib/notification-delivery";
import { encryptPasswordEmailPayload, passwordEmailIdentifier } from "@/lib/password-email-outbox-crypto";
import { teacherActivationEmail } from "@/lib/password-email-templates";

type Tx = Prisma.TransactionClient;
export const activationSelect = {
  id: true, email: true, status: true, portalPhone: true, portalAccessEnabled: true,
  portalLastLoginAt: true, portalPasswordMustChange: true, portalTemporaryPasswordIssuedAt: true,
  sessionVersion: true,
} as const;
type Teacher = Prisma.TeacherGetPayload<{ select: typeof activationSelect }>;
const sha = (input: string) => createHash("sha256").update(input).digest("hex");
export const activationTokenHash = (token: string) => sha("teacher-activation:v1:" + token);

// One import contained a field separator before the mailbox. Never guess a
// missing character or domain. Use the same normalization as teacher login.
export function activationEmail(raw: string | null) {
  const email = raw?.trim().replace(/^: +/, "").toLowerCase();
  return email && z.string().email().safeParse(email).success ? email : null;
}

// The recovery grant is pinned to the original, never-used invitation.
// A new password, changed address, phone or session version retires it.
export function activationFingerprint(t: Teacher) {
  return sha(JSON.stringify([t.id, activationEmail(t.email), t.portalPhone, t.sessionVersion,
    t.portalTemporaryPasswordIssuedAt?.toISOString()]));
}

export async function activationTarget(tx: Tx, t: Teacher, now = new Date()) {
  if (t.status !== "ACTIVE" || !t.portalAccessEnabled || !t.portalPhone || t.portalLastLoginAt ||
      !t.portalPasswordMustChange || !t.portalTemporaryPasswordIssuedAt ||
      isTemporaryPasswordUsable(t.portalTemporaryPasswordIssuedAt, now)) return null;
  const grants = process.env.TEACHER_ACTIVATION_GRANTS?.split(",") ?? [];
  if (!grants.includes(activationFingerprint(t))) return null;
  const email = activationEmail(t.email);
  if (!email || await findTeacherLoginId(tx, email) !== t.id) return null;
  const other = await tx.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } });
  return other ? null : email;
}

export type ActivationPayload = {
  version: 3;
  accountType: "PROFESSOR";
  kind: "PASSWORD_RESET";
  teacherId: string;
  userId: null;
  recipientEmail: string;
  recipientName: string;
  tokenRecordId: string;
  tokenExpiresAt: string;
  emailSnapshot: PasswordEmailDispatchSnapshot;
};

export async function reserveTeacherActivation(tx: Tx, teacher: Teacher, auditId: string, now: Date) {
  const email = await activationTarget(tx, teacher, now);
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  const provider = getPasswordEmailProviderForNewJob();
  const senderIdentity = provider && getPasswordEmailSenderIdentity(provider);
  if (!email || !secret || !provider || !senderIdentity) return null;
  const accountHash = passwordEmailIdentifier("teacher-activation:" + teacher.id, secret);
  const routingHash = passwordEmailIdentifier("activation-route:" + activationFingerprint(teacher), secret);
  const existing = await tx.passwordEmailOutbox.findFirst({
    where: { routingHash, status: { in: ["PENDING", "RETRY", "PROCESSING"] }, expiresAt: { gt: now } },
    select: { id: true },
  });
  if (existing) return { jobId: existing.id, reused: true };
  // Phone, contact and email aliases must share the same cooldown.
  const recent = await tx.teacherPasswordResetToken.findMany({
    where: { teacherId: teacher.id, createdAt: { gte: new Date(now.getTime() - 900_000) } },
    orderBy: { createdAt: "desc" }, select: { createdAt: true }, take: 3,
  });
  if (recent.length >= 3 || (recent[0] && now.getTime() - recent[0].createdAt.getTime() < 120_000)) {
    return { jobId: null, reused: true };
  }
  const token = randomBytes(32).toString("hex");
  const tokenHash = activationTokenHash(token);
  const expiresAt = new Date(now.getTime() + 3_600_000);
  const record = await tx.teacherPasswordResetToken.create({
    data: { teacherId: teacher.id, tokenHash, expiresAt }, select: { id: true },
  });
  // The fragment is not part of an HTTP request, including mail previews.
  const content = teacherActivationEmail("https://www.competence.ci/professeur/activation#" + token);
  const payload: ActivationPayload = {
    version: 3, kind: "PASSWORD_RESET", accountType: "PROFESSOR", teacherId: teacher.id, userId: null,
    recipientEmail: email, recipientName: "Professeur", tokenRecordId: record.id, tokenExpiresAt: expiresAt.toISOString(),
    emailSnapshot: { provider, senderIdentity, ...content },
  };
  const dedupeKey = passwordEmailIdentifier("teacher-activation:" + tokenHash, secret);
  const job = await tx.passwordEmailOutbox.create({
    data: { requestAuditId: auditId, kind: payload.kind, accountHash, routingHash, dedupeKey, expiresAt,
      ...encryptPasswordEmailPayload(payload, secret, dedupeKey) },
    select: { id: true },
  });
  return { jobId: job.id, reused: false };
}

export async function checkActivationDelivery(tx: Tx, payload: ActivationPayload, now: Date, accepted = false) {
  const record = await tx.teacherPasswordResetToken.findUnique({
    where: { id: payload.tokenRecordId },
    include: { teacher: { select: activationSelect } },
  });
  if (!record || record.teacherId !== payload.teacherId || record.expiresAt <= now) return false;
  if (record.deliveredAt) return accepted;
  if (record.usedAt || await activationTarget(tx, record.teacher, now) !== payload.recipientEmail) return false;
  if (!accepted) return true;
  const marked = await tx.teacherPasswordResetToken.updateMany({
    where: { id: record.id, usedAt: null, deliveredAt: null, expiresAt: { gt: now } },
    data: { deliveredAt: now },
  });
  if (marked.count !== 1) return false;
  await tx.teacherPasswordResetToken.updateMany({
    where: { teacherId: record.teacherId, id: { not: record.id }, usedAt: null, deliveredAt: { not: null } },
    data: { usedAt: now },
  });
  return true;
}
