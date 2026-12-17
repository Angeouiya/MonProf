import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const checks = [];
const read = (filePath) => fs.readFileSync(path.join(root, filePath), "utf8");
const record = (label, ok) => checks.push({ label, ok: Boolean(ok) });

const packageJson = JSON.parse(read("package.json"));
const envExample = read(".env.example");
const database = read("src/lib/db.ts");
const realtime = read("src/components/shared/web-push-realtime.tsx");
const webPush = read("src/lib/web-push.ts");
const webPushQueue = read("src/lib/web-push-queue.ts");
const session = read("src/lib/session.ts");
const teacherAuth = read("src/lib/teacher-auth.ts");
const clientLayout = read("src/app/client/layout.tsx");
const publicHome = read("src/app/page.tsx");
const teacherSearch = read("src/app/professeurs/page.tsx");
const settings = read("src/lib/platform-settings.ts");
const workerConfig = ts.parseConfigFileTextToJson("wrangler.jsonc", read("wrangler.jsonc"));
if (workerConfig.error) throw new Error("Invalid Cloudflare configuration");

record("Objectif de charge versionné", fs.existsSync(path.join(root, "docs", "SCALE_100K.md")));
record("Profil k6 distribué 100k versionné", fs.existsSync(path.join(root, "load", "100k-active.k6.js")));
record("Protocole 500k et profil distincts de la certification", fs.existsSync(path.join(root, "docs", "SCALE_500K.md")) && fs.existsSync(path.join(root, "load", "500k-active.k6.js")));
record("Contrôle de capacité inclus dans build:quality", packageJson.scripts?.["build:quality"]?.includes("verify:scale-readiness"));
record(
  "Prisma est isolé par requête Cloudflare",
  database.includes("Symbol.for('competence.prisma.request-context')")
    && database.includes("new AsyncLocalStorage<DatabaseRequestScope>()")
    && database.includes("scope.client ??= createPrismaClient()")
    && database.includes("runWithDatabaseRequestContext")
    && database.includes("max: 1"),
);
record(
  "Le pool Hyperdrive réutilise les connexions pendant la requête sans attente infinie",
  !database.includes("maxUses: 1")
    && database.includes("connectionTimeoutMillis: 8_000")
    && database.includes("query_timeout: 15_000")
    && database.includes("statement_timeout: 15_000"),
);
record("Connexion runtime via pooler Supabase", /pooler\.supabase\.com:6543/.test(envExample));
record("PgBouncer activé", /pgbouncer=true/.test(envExample));
record("Une connexion PostgreSQL maximum par instance", /connection_limit=1/.test(envExample));
record("Sessions React mises en cache par rendu", /getSessionUser\s*=\s*cache\(async/.test(session));
record("Sessions professeur mises en cache par rendu", /getTeacherSessionUser\s*=\s*cache\(async/.test(teacherAuth));
record("Shell client sans lecture SQL bloquante", !clientLayout.includes('from "@/lib/db"'));
record("Accueil public sans fan-out base", !publicHome.includes('from "@/lib/db"') && !publicHome.includes("db."));
record("Catalogue professeurs mutualisé", teacherSearch.includes("getCachedTeacherSearchCatalog"));
record("Paramètres runtime mis en cache et invalidables", settings.includes("unstable_cache") && settings.includes('tags: ["platform-settings"]'));
record("Temps réel piloté par événements sans polling global", !realtime.includes("setInterval") && realtime.includes("COMPETENCE_PUSH_RECEIVED"));
record(
  "Retour dans l'application sans rafale de lectures et écritures push",
  realtime.includes("NOTIFICATION_STATE_RECHECK_MS = 60_000")
    && realtime.includes("PUSH_SUBSCRIPTION_RECHECK_MS = 6 * 60 * 60_000")
    && realtime.includes("if (synchronizing || (!force && Date.now() - lastSubscriptionCheckAt < PUSH_SUBSCRIPTION_RECHECK_MS)) return")
    && realtime.includes("lastStateCheckAt.current < NOTIFICATION_STATE_RECHECK_MS"),
);
record("Web Push traité par lots", /MAX_BATCH_SIZE\s*=\s*500/.test(webPush));
record("Web Push publié dans une file durable Cloudflare", webPushQueue.includes('sendCloudflareQueueMessage("WEB_PUSH_QUEUE", message)'));
record(
  "Consommateurs Cloudflare présents et concurrence bornée",
  ["production", "staging"].every(environment => {
    const consumers = workerConfig.config.env?.[environment]?.queues?.consumers ?? [];
    return consumers.length === 3
      && ["web-push-events", "communication-campaigns", "password-email-events"].every(suffix => consumers.some(consumer => consumer.queue.endsWith(suffix)))
      && consumers.every(consumer => consumer.max_batch_size === 1 && Number.isInteger(consumer.max_concurrency) && consumer.max_concurrency <= 4);
  }),
);

for (const check of checks) {
  console.log(`${check.ok ? "OK" : "FAIL"} ${check.label}`);
}

const failed = checks.filter((check) => !check.ok);
if (failed.length > 0) {
  console.error(`FAIL Capacité : ${failed.length} garde-fou(s) absent(s).`);
  process.exitCode = 1;
} else {
  console.log("OK Garde-fous de capacité présents. Aucun résultat statique ne certifie 100k/500k utilisateurs simultanés.");
}
