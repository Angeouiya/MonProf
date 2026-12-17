import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { MANAGED_PARENT_TERMS } from "./managed-courses-core";
import { ManagedCourseError } from "./managed-course-error";
import { isManagedSubject, managedSubjectWhere } from "./managed-subjects";
import { validateManagedRequest } from "./managed-request-validation";

type D1Value = string | number | null;
interface D1Statement {
  bind(...values: D1Value[]): D1Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}
export interface ManagedIntakeDatabase {
  prepare(sql: string): D1Statement;
}
type IntakeEnvironment = {
  MANAGED_INTAKE_MODE?: string;
  MANAGED_INTAKE_D1?: ManagedIntakeDatabase;
  NEXTAUTH_SECRET?: string;
  CLOUDFLARE_INTERNAL_SECRET?: string;
};

function intakeEnvironment(): IntakeEnvironment {
  try {
    return getCloudflareContext().env as IntakeEnvironment;
  } catch {
    return {};
  }
}

export function managedD1IntakeEnabled() {
  return intakeEnvironment().MANAGED_INTAKE_MODE === "d1";
}

function intakeDatabase() {
  const database = intakeEnvironment().MANAGED_INTAKE_D1;
  if (!database) throw new ManagedCourseError("L’enregistrement est temporairement indisponible.", 503);
  return database;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const subjectById = new Map(managedSubjectWhere.name.in.map((name) => [
  `catalogue-${sha256(name.toLowerCase()).slice(0, 24)}`, name,
]));
const subjectRows = [...subjectById].map(([id, name]) => ({ id, name }));

export function managedD1Subjects() {
  return subjectRows;
}

function requestLink(token: string) {
  return `/demande-cours/accord#${token}`;
}

const maxAge = 7 * 86_400_000;
const hour = 3_600_000;
type FollowupAction = "CANCELLATION" | "DISPUTE";

export async function createD1ManagedRequest(raw: unknown) {
  const env = intakeEnvironment();
  const secret = env.NEXTAUTH_SECRET || env.CLOUDFLARE_INTERNAL_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new ManagedCourseError("L’enregistrement est temporairement indisponible.", 503);
  }
  return storeD1ManagedRequest(intakeDatabase(), secret, raw);
}

export async function storeD1ManagedRequest(database: ManagedIntakeDatabase, secret: string, raw: unknown, now = Date.now()) {
  const { input, phone, price, slots } = validateManagedRequest(raw);
  const subjectName = subjectById.get(input.subjectId);
  if (!subjectName || !isManagedSubject(subjectName, input.journey, input.className)) {
    throw new ManagedCourseError("Choisissez une matière ou compétence du parcours sélectionné.", 400);
  }
  const token = `d1_${createHmac("sha256", secret).update(`competence/course-intake/v1/${input.clientKey}`).digest("base64url")}`;
  const reference = `AC-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
  const atHome = input.courseFormat === "HOME";
  const course = {
    parentName: input.parentName,
    journey: input.journey,
    className: input.className,
    subjectName,
    courseFormat: input.courseFormat,
    commune: atHome ? input.commune : null,
    quartier: atHome ? input.quartier : null,
    addressHint: atHome ? input.addressHint : null,
    objective: input.objective,
    cadence: input.cadence,
    schedule: input.schedule ?? { mode: "DATES" },
    termsVersion: input.termsVersion,
    parentTerms: MANAGED_PARENT_TERMS,
    totalPrice: price.total,
    sessions: slots.map((slot, index) => ({
      id: String(index + 1),
      date: slot.scheduledDate.toISOString().slice(0, 10),
      time: slot.scheduledTime,
      amount: price.perSession,
      status: "PLANNED",
      parentConfirmed: false,
    })),
  };
  const contactPhone = `+225${phone}`;
  const digest = sha256(token);
  const serialized = JSON.stringify(course);
  const fingerprint = sha256(`${contactPhone}\n${serialized}`);
  // The quota and write run as one SQLite statement, including concurrent requests.
  const inserted = await database.prepare(`INSERT INTO course_intake
    (request_key, reference, token_digest, fingerprint, contact_phone, received_at, expires_at, course_json)
    SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE (
      SELECT COUNT(*) FROM course_intake WHERE contact_phone = ? AND received_at >= ?
    ) < 3 ON CONFLICT(request_key) DO NOTHING RETURNING reference`)
    .bind(input.clientKey, reference, digest, fingerprint, contactPhone, now, now + maxAge, serialized, contactPhone, now - hour)
    .first<{ reference: string }>();
  if (inserted) return { reference: inserted.reference, path: requestLink(token) };

  const previous = await database.prepare("SELECT reference, fingerprint, token_digest FROM course_intake WHERE request_key = ?")
    .bind(input.clientKey).first<{ reference: string; fingerprint: string; token_digest: string }>();
  if (!previous) throw new ManagedCourseError("Plusieurs demandes sont déjà enregistrées. Contactez Compétence.", 429);
  if (previous.fingerprint !== fingerprint || previous.token_digest !== digest) {
    throw new ManagedCourseError("Ce formulaire a déjà été envoyé avec d’autres informations. Consultez la demande reçue.", 409);
  }
  return { reference: previous.reference, path: requestLink(token) };
}

export async function readD1ManagedContract(token: string, followup?: { action: FollowupAction; reason: string }) {
  return readD1ManagedRequest(intakeDatabase(), token, followup);
}

export async function readD1ManagedRequest(database: ManagedIntakeDatabase, token: string, followup?: { action: FollowupAction; reason: string }, now = Date.now()) {
  const row = await database.prepare("SELECT request_key, reference, course_json, expires_at FROM course_intake WHERE token_digest = ?")
    .bind(sha256(token)).first<{ request_key: string; reference: string; course_json: string; expires_at: number }>();
  if (!row || row.expires_at < now) throw new ManagedCourseError("Lien privé invalide ou expiré.", 404);
  if (followup) {
    const id = sha256(JSON.stringify([row.request_key, followup.action, followup.reason]));
    const inserted = await database.prepare(`INSERT INTO course_followup (id, request_key, kind, message, received_at)
      SELECT ?, ?, ?, ?, ? WHERE (
        SELECT COUNT(*) FROM course_followup WHERE request_key = ? AND received_at >= ?
      ) < 3 ON CONFLICT(id) DO NOTHING RETURNING id`)
      .bind(id, row.request_key, followup.action, followup.reason, now, row.request_key, now - hour).first<{ id: string }>();
    if (!inserted && !await database.prepare("SELECT id FROM course_followup WHERE id = ?").bind(id).first<{ id: string }>()) {
      throw new ManagedCourseError("Votre demande est déjà transmise. Contactez Compétence pour tout complément.", 429);
    }
    return { ok: true };
  }
  const { addressHint: _addressHint, objective: _objective, schedule: _schedule, ...course } = JSON.parse(row.course_json);
  const latest = await database.prepare("SELECT kind FROM course_followup WHERE request_key = ? ORDER BY received_at DESC LIMIT 1")
    .bind(row.request_key).first<{ kind: FollowupAction }>();
  return {
    ...course, reference: row.reference, revision: 1, accepted: true,
    receivedAmount: 0, cancelledAmount: 0, onHold: latest?.kind === "DISPUTE", intakeOnly: true,
    followupStatus: latest?.kind ?? null,
  };
}

export async function recordD1Contact(contact: { name: string; email: string; phone: string | null; subject: string; message: string }) {
  const now = Date.now();
  const id = sha256(JSON.stringify([Math.floor(now / 900_000), contact]));
  await intakeDatabase().prepare(`INSERT INTO contact_intake (id, received_at, name, email, phone, subject, message)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
    .bind(id, now, contact.name, contact.email, contact.phone, contact.subject, contact.message).run();
}
