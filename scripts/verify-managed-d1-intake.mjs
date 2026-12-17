import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { managedD1Subjects, storeD1ManagedRequest, readD1ManagedRequest } =
  await jiti.import("../src/lib/managed-d1-intake.ts");
const { MANAGED_TERMS_VERSION } = await jiti.import("../src/lib/managed-courses-core.ts");

const sql = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
sql.exec(await readFile(new URL("../cloudflare/demandes/001_initial.sql", import.meta.url), "utf8"));
const database = {
  prepare(query) {
    return {
      bind(...values) {
        const statement = sql.prepare(query);
        return { first: async () => statement.get(...values) ?? null };
      },
    };
  },
};
const now = Date.now();
const secret = "synthetic-test-secret-for-the-d1-request-flow";
const subject = managedD1Subjects().find(({ name }) => name === "Microsoft Excel avancé");
assert.ok(subject, "Le catalogue de secours contient les compétences professionnelles");
const input = {
  termsVersion: MANAGED_TERMS_VERSION,
  clientKey: randomUUID(),
  parentName: "Test technique",
  phone: "0700000001",
  journey: "professionnel",
  className: "Professionnel",
  subjectId: subject.id,
  courseFormat: "HOME",
  commune: "Cocody",
  quartier: "Riviera",
  addressHint: "Adresse de test privée",
  objective: "Objectif de test privé",
  cadence: "WEEKLY",
  schedule: { mode: "DATES" },
  sessions: [{ date: new Date(now + 45 * 86_400_000).toISOString().slice(0, 10), time: "10:00" }],
  accepted: true,
  quotedTotal: 40_000,
};
const create = (changes = {}) => storeD1ManagedRequest(database, secret, { ...input, ...changes }, now);
const [receipt, retry] = await Promise.all([create(), create()]);
assert.deepEqual(retry, receipt);
assert.match(receipt.reference, /^AC-[A-F0-9]{12}$/);
const token = new URL(receipt.path, "https://www.competence.ci").hash.slice(1);
assert.match(token, /^d1_[A-Za-z0-9_-]{43}$/);

const recap = await readD1ManagedRequest(database, token, undefined, now);
assert.equal(recap.reference, receipt.reference);
assert.equal(recap.totalPrice, 40_000);
assert.equal(recap.sessions.length, 1);
assert.equal(recap.sessions[0].amount, 40_000);
assert.equal(recap.intakeOnly, true);
assert.ok(!("phone" in recap) && !("addressHint" in recap) && !("objective" in recap));
assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM course_intake").get().count, 1);
assert.notEqual(sql.prepare("SELECT token_digest FROM course_intake").get().token_digest, token);

await assert.rejects(create({ quotedTotal: 39_999 }), { status: 409 });
await assert.rejects(create({ subjectId: "catalogue-inexistant" }), { status: 400 });
await assert.rejects(create({ commune: "" }), { status: 400 });
await assert.rejects(create({ parentName: "Autre demande" }), { status: 409 });
const otherRequests = await Promise.allSettled(Array.from({ length: 3 }, () => create({ clientKey: randomUUID() })));
assert.equal(otherRequests.filter(({ status }) => status === "fulfilled").length, 2);
assert.equal(otherRequests.find(({ status }) => status === "rejected").reason.status, 429);
assert.deepEqual(await create(), receipt);

await assert.rejects(readD1ManagedRequest(database, "invalide", undefined, now), { status: 404 });
await assert.rejects(readD1ManagedRequest(database, token, undefined, now + 8 * 86_400_000), { status: 404 });
const cancellation = { action: "CANCELLATION", reason: "Annulation de la demande de test" };
await Promise.all([
  readD1ManagedRequest(database, token, cancellation, now),
  readD1ManagedRequest(database, token, cancellation, now),
]);
assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM course_followup").get().count, 1);
const operatorRow = sql.prepare("SELECT montant_fcfa, parcours, dernier_message FROM demandes_a_traiter WHERE reference = ?")
  .get(receipt.reference);
assert.equal(operatorRow.montant_fcfa, 40_000);
assert.equal(operatorRow.parcours, "professionnel");
assert.match(operatorRow.dernier_message, /^CANCELLATION/);
sql.close();
console.log("D1 OK — tarif, enregistrement concurrent, récapitulatif privé, quota et annulation.");

const { db, runWithDatabaseRequestContext } = await jiti.import("../src/lib/db.ts");
const originalPlatform = process.env.APP_DEPLOYMENT_PLATFORM;
const originalCloudflareEnv = process.env.CLOUDFLARE_ENV;
const originalDatabase = process.env.DATABASE_URL;
const cloudflareContext = Symbol.for("__cloudflare-context__");
const originalContext = globalThis[cloudflareContext];
process.env.APP_DEPLOYMENT_PLATFORM = "cloudflare";
delete process.env.DATABASE_URL;
try {
  const result = await runWithDatabaseRequestContext(async () =>
    runWithDatabaseRequestContext(() => "aucun accès PostgreSQL"));
  assert.equal(result, "aucun accès PostgreSQL");
  assert.throws(() => runWithDatabaseRequestContext(() => db.subject), /DATABASE_URL est obligatoire/);
  delete process.env.APP_DEPLOYMENT_PLATFORM;
  delete process.env.CLOUDFLARE_ENV;
  globalThis[cloudflareContext] = { env: { DATABASE_URL: "invalid-url" } };
  assert.throws(() => runWithDatabaseRequestContext(() => db.subject), { code: "ERR_INVALID_URL" });
  globalThis[cloudflareContext] = { env: { DATABASE_URL: "postgresql://qa:qa@127.0.0.1:9/qa" } };
  assert.ok(runWithDatabaseRequestContext(() => db.subject));
} finally {
  if (originalPlatform === undefined) delete process.env.APP_DEPLOYMENT_PLATFORM;
  else process.env.APP_DEPLOYMENT_PLATFORM = originalPlatform;
  if (originalDatabase === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabase;
  if (originalCloudflareEnv === undefined) delete process.env.CLOUDFLARE_ENV;
  else process.env.CLOUDFLARE_ENV = originalCloudflareEnv;
  if (originalContext === undefined) delete globalThis[cloudflareContext];
  else globalThis[cloudflareContext] = originalContext;
}
console.log("Contexte Worker OK — D1 autonome et PostgreSQL sélectionné depuis la liaison Worker.");
