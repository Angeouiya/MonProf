import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { encode } from "next-auth/jwt";

const users = 1_000;
const holdMs = 60_000;
const cases = ["/api/client/notifications", "/client/accompagnement", "/demande-cours?systeme=professionnel"];

export async function verifyManagedConcurrency({ client, check }) {
  const burst = process.env.MANAGED_QA_CONCURRENCY_BURST === "true";
  const rampMs = burst ? 20_000 : 60_000;
  const database = new URL(process.env.DATABASE_URL);
  assert.equal(database.hostname, "127.0.0.1");
  assert.equal(database.pathname, "/postgres");
  assert.equal(database.username, "competence_runtime");
  assert.equal(process.env.WEB_PUSH_QUEUE_DISABLED, "true");
  const directory = "output/managed-qa/concurrency";
  mkdirSync(directory, { recursive: true });
  const nonce = randomBytes(6).toString("hex");
  const prefix = `managed-load-${nonce}-`;
  await client.query(`INSERT INTO competence."User" (id, name, email, "passwordHash", "updatedAt")
    SELECT $1||i, 'Test de charge', $1||i||'@example.invalid', 'synthetic-session-only', now()
    FROM generate_series(1,$2::int) i`, [prefix, users]);

  const secret = randomBytes(32).toString("hex");
  const sessions = await Promise.all(Array.from({ length: users }, async (_, index) => {
    const id = `${prefix}${index + 1}`;
    const token = await encode({ secret, maxAge: 3600, token: {
      id, sub: id, role: "CLIENT", sessionVersion: 0, name: "Test de charge", email: `${id}@example.invalid`,
    } });
    return { id, cookie: `next-auth.session-token=${token}` };
  }));
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const standalone = ".next/standalone/server.js";
  const args = existsSync(standalone)
    ? [standalone]
    : ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)];
  assert.ok(existsSync(".next/BUILD_ID"), "Build the production Next.js app before running the load test");
  await client.query("ALTER ROLE competence_runtime SET default_transaction_read_only = on");
  const logs = createWriteStream(`${directory}/server.log`);
  const server = spawn(process.execPath, args, {
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env, NODE_ENV: "production", PORT: String(port), HOSTNAME: "127.0.0.1",
      APP_DEPLOYMENT_PLATFORM: "local", APP_DEPLOYMENT_ENV: "load", CLOUDFLARE_ENV: "",
      NEXTAUTH_URL: origin, NEXT_PUBLIC_APP_URL: origin, APP_URL: origin, NEXTAUTH_SECRET: secret,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  server.stdout.pipe(logs);
  server.stderr.pipe(logs);
  const serverClosed = new Promise((resolve) => server.once("close", resolve));

  const requests = [];
  const admitted = [];
  let inFlight = 0;
  let peakRequests = 0;
  let activeSessions = 0;
  let peakSessions = 0;
  async function request(path, { cookie, id } = {}, measure = true) {
    const started = performance.now();
    inFlight++;
    if (measure) peakRequests = Math.max(peakRequests, inFlight);
    let status;
    let accepted = false;
    let failure;
    try {
      const response = await fetch(`${origin}${path}`, {
        headers: cookie ? { Cookie: cookie } : {}, redirect: "manual", signal: AbortSignal.timeout(8_000),
      });
      status = response.status;
      const body = await response.text();
      accepted = status === 200 && (path !== "/api/auth/me" || JSON.parse(body).user?.id === id);
      if (path.startsWith("/demande-cours")) accepted &&= /40\s000/.test(body) && body.includes("Professionnel");
      return accepted;
    } catch (error) {
      failure = error.name;
      return false;
    } finally {
      inFlight--;
      if (measure) requests.push({ path, status, accepted, failure, ms: performance.now() - started });
    }
  }
  try {
    for (let attempt = 0; attempt < 45; attempt++) {
      if (await request("/api/auth/me", sessions[0], false)) break;
      await delay(500);
    }
    assert.ok(await request("/api/auth/me", sessions[0], false), "Local production build and synthetic session must be ready");
    assert.ok(await request(cases[2], {}, false), "Professional form must display the 40,000 FCFA price");
    const start = performance.now();
    const end = start + rampMs + holdMs;
    console.log(`Local concurrency QA: ${users} distinct sessions over ${Math.round((end - start) / 1_000)}s (${burst ? "burst" : "standard navigation"})`);
    await Promise.all(sessions.map(async (session, index) => {
      await delay(index * rampMs / users);
      if (!await request("/api/auth/me", session)) return;
      admitted.push(session.id);
      activeSessions++;
      peakSessions = Math.max(peakSessions, activeSessions);
      try {
        let iteration = 0;
        while (performance.now() < end) {
          const step = index + iteration++;
          const route = step % 10;
          const routeIndex = burst ? step % cases.length : route < 5 ? 0 : route < 8 ? 1 : 2;
          await request(cases[routeIndex], session);
          const thinkMs = burst ? 10_000 + index % 4_000 : 15_000 + (step * 7_199) % 30_000;
          await delay(Math.min(thinkMs, Math.max(0, end - performance.now())));
        }
      } finally { activeSessions--; }
    }));
    const failures = requests.filter((result) => !result.accepted);
    const latencies = requests.map((result) => result.ms).sort((a, b) => a - b);
    const counts = Object.fromEntries(["/api/auth/me", ...cases].map((path) => {
      const route = requests.filter((result) => result.path === path);
      return [path, { requests: route.length, failures: route.filter((result) => !result.accepted).length }];
    }));
    const report = {
      environment: "isolated local production build", scenario: burst ? "burst" : "standard navigation",
      rampSeconds: rampMs / 1_000, holdSeconds: holdMs / 1_000, identities: new Set(admitted).size,
      peakActiveSessions: peakSessions, peakInFlightRequests: peakRequests, requests: requests.length,
      failures: failures.length, failureSample: failures.slice(0, 10), routes: counts,
      p95Ms: Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1]),
    };
    writeFileSync(`${directory}/results.json`, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
    assert.equal(report.identities, users, "Each synthetic identity must authenticate");
    assert.equal(report.peakActiveSessions, users, "1,000 authenticated sessions must overlap");
    assert.equal(report.failures, 0, "No request may fail in the bounded local scenario");
    assert.ok(report.p95Ms < 2_500, "Local p95 must remain below 2.5 seconds");
    check("1,000 distinct local authenticated sessions overlap without HTTP errors");
  } finally {
    if (server.exitCode === null) server.kill();
    await serverClosed;
    logs.end();
    await client.query("ALTER ROLE competence_runtime RESET default_transaction_read_only");
  }
}
