import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const {
  activationEmail, activationFingerprint, activationTarget, activationTokenHash,
  checkActivationDelivery, reserveTeacherActivation,
} = await jiti.import("../src/lib/teacher-activation.ts");
const { decryptPasswordEmailPayload } = await jiti.import("../src/lib/password-email-outbox-crypto.ts");

const now = new Date("2026-01-04T12:00:00Z");
const teacher = {
  id: "test-teacher", email: ": Teacher@example.invalid", portalPhone: "+2250700000000",
  status: "ACTIVE", portalAccessEnabled: true, portalPasswordMustChange: true,
  portalTemporaryPasswordIssuedAt: new Date("2026-01-01T10:00:00Z"), portalLastLoginAt: null, sessionVersion: 1,
};
const email = "teacher@example.invalid";
let record;
let job;
let lookups = 0;
const tx = {
  $queryRaw: async () => { lookups++; return [{ id: teacher.id }]; },
  user: { findFirst: async () => null },
  teacherPasswordResetToken: {
    findMany: async () => record ? [record] : [],
    findUnique: async () => record,
    create: async ({ data }) => (record = { ...data, id: "token-id", teacher, createdAt: now }),
    updateMany: async ({ where, data }) => {
      if (where.id === record.id && !record.deliveredAt) {
        Object.assign(record, data);
        return { count: 1 };
      }
      return { count: 0 };
    },
  },
  passwordEmailOutbox: {
    findFirst: async () => null,
    create: async ({ data }) => (job = { ...data, id: "job-id" }),
  },
};

process.env.TEACHER_ACTIVATION_GRANTS = "";
assert.equal(await activationTarget(tx, teacher, now), null);
assert.equal(lookups, 0);
assert.equal(activationEmail(teacher.email), email);
for (const invalid of [":: a@example.org", ":bad@example.org", "broken", null, "a@b.fr,b@c.fr"]) {
  assert.equal(activationEmail(invalid), null);
}
Object.assign(process.env, {
  TEACHER_ACTIVATION_GRANTS: activationFingerprint(teacher),
  NEXTAUTH_SECRET: randomBytes(32).toString("hex"),
  PASSWORD_EMAIL_PROVIDER: "resend",
  RESEND_FROM_EMAIL: "test@competence.ci",
  RESEND_API_KEY: "re_fake_not_for_delivery",
});
assert.equal(await activationTarget(tx, teacher, now), email);
for (const change of [
  { status: "SUSPENDED" }, { portalAccessEnabled: false }, { portalLastLoginAt: now },
  { id: "another" }, { email: "changed@example.invalid" }, { portalPhone: "+2250700000001" },
  { portalPasswordMustChange: false }, { sessionVersion: 2 }, { portalTemporaryPasswordIssuedAt: null },
  { portalTemporaryPasswordIssuedAt: new Date("2026-01-01T12:00:00Z") },
]) {
  assert.equal(await activationTarget(tx, { ...teacher, ...change }, now), null);
}
assert.equal(await activationTarget(tx, teacher, teacher.portalTemporaryPasswordIssuedAt), null);
assert.equal(await activationTarget({ ...tx, $queryRaw: async () => [{ id: teacher.id }, { id: "other" }] }, teacher, now), null);
assert.equal(await activationTarget({ ...tx, user: { findFirst: async () => ({ id: "client" }) } }, teacher, now), null);

assert.deepEqual(await reserveTeacherActivation(tx, teacher, "audit-id", now), { jobId: "job-id", reused: false });
assert.deepEqual(await reserveTeacherActivation(tx, teacher, "audit-id-2", now), { jobId: null, reused: true });
assert.equal(record.expiresAt.getTime() - now.getTime(), 3600000);
const payload = decryptPasswordEmailPayload(job, process.env.NEXTAUTH_SECRET, job.dedupeKey);
assert.equal(payload.recipientEmail, email);
const token = payload.emailSnapshot.text.match(/\/professeur\/activation#([a-f0-9]{64})/)[1];
assert.ok(payload.emailSnapshot.html.includes("/professeur/activation#" + token));
assert.ok(payload.emailSnapshot.text.includes("/professeur/connexion?recuperation=1"));
assert.equal(activationTokenHash(token), record.tokenHash);
assert.ok(!JSON.stringify(job).includes(email) && !JSON.stringify([job, record]).includes(token));
assert.equal(await checkActivationDelivery(tx, payload, record.expiresAt), false);
assert.equal(await checkActivationDelivery(tx, { ...payload, recipientEmail: "other@example.org" }, now), false);
assert.equal(await checkActivationDelivery(tx, payload, now), true);
assert.equal(await checkActivationDelivery(tx, payload, now, true), true);
assert.equal(record.deliveredAt, now);
assert.equal(await checkActivationDelivery(tx, payload, now), false);
console.log("PASS scoped invitation, unique email, expiry, cooldown, encrypted job, confirmed delivery and reuse protection.");
