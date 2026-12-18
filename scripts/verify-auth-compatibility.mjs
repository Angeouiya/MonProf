import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createJiti } from "jiti";
import ts from "typescript";
import { runInNewContext } from "node:vm";

const jiti = createJiti(import.meta.url, { alias: { "@": path.resolve("src") } });
const { ENTRY_COOKIE, ENTRY_SECONDS, entryFromHeader, issueEntry, validEntry, privatePath } = await jiti.import("../src/lib/admin-entry.ts");
const key = randomBytes(32).toString("hex");
const settings = { ADMIN_ENTRY_SHA256: createHash("sha256").update(key).digest("hex"), NEXTAUTH_SECRET: randomBytes(48).toString("hex") };
const now = Date.now();
const ticket = issueEntry(key, settings, now);
assert.ok(ticket);
assert.equal(issueEntry(key, {}), null);
assert.equal(issueEntry(randomBytes(32).toString("hex"), settings), null);
assert.equal(validEntry(entryFromHeader(`other=1; ${ENTRY_COOKIE}=${ticket}; a=2`), settings, now), true);
assert.equal(validEntry(ticket, settings, now + ENTRY_SECONDS * 1000), false);
assert.equal(validEntry(ticket, { ...settings, ADMIN_ENTRY_SHA256: "0".repeat(64) }), false);
assert.equal(validEntry(ticket.slice(0, -1) + (ticket.endsWith("0") ? "1" : "0"), settings), false);
assert.equal(validEntry(key, settings), false);
for (const path of ["/admin", "/admin/connexion", "/api/admin/settings"]) assert.equal(privatePath(path), true);
for (const path of ["/professeur", "/client", "/api/professor/admin-messages"]) assert.equal(privatePath(path), false);
for (const file of ["src/components/managed/public-shell.tsx", "src/components/shared/login-space-links.tsx", "src/components/layouts/public-layout.tsx"]) {
  assert.doesNotMatch(readFileSync(file, "utf8"), /["']\/admin|Administration|Administrateur/i);
}
console.log("PASS private entry expiration, rotation, invalid cookies and public menu isolation");
const { privateNavigation } = await jiti.import("../src/lib/private-link-help.ts");
const entryPage = (path, headers = {}, method = "GET", hasSession = false, env = settings, readSession = () => assert.fail("Unexpected session probe")) =>
  privateNavigation(new Request(new URL(path, "https://www.competence.ci"), {
    method, headers: { Accept: "text/html", ...headers },
  }), env, hasSession, readSession);
for (const path of ["/admin", "/admin/", "https://competence.ci/admin", "https://competence.ci/admin/connexion", "/admin/connexion/", "/admin?next=https://example.invalid"]) {
  const result = await entryPage(path);
  assert.equal(result.response.status, 302);
  assert.equal(result.response.headers.get("location"), "https://www.competence.ci/admin/connexion");
  assert.equal(result.response.headers.get("set-cookie"), null);
}
const loginPath = "/admin/connexion";
const form = await entryPage(loginPath, { Cookie: `test=1; ${ENTRY_COOKIE}=expired` });
const forwarded = form.request.headers.get("cookie");
assert.equal(validEntry(entryFromHeader(forwarded), settings), true);
assert.equal(forwarded, "test=1; " + form.loginCookie.split(";")[0]);
assert.match(form.loginCookie, /; Path=\/; Max-Age=43200; Secure; HttpOnly; SameSite=Strict$/);
assert.equal((await entryPage(loginPath, {}, "GET", false, {})).response.status, 503);
assert.equal((await entryPage(loginPath, { Cookie: forwarded })).loginCookie, undefined);
for (const path of ["/api/admin/connexion", "/admin/clients", "/admin/connexion/test", "/api/admin/settings"]) {
  assert.equal((await entryPage(path)).response.status, 404);
  assert.equal((await entryPage(path, { Cookie: forwarded })).response.status, 404, "A form ticket alone cannot open private data");
}
for (const path of ["/admin", loginPath]) {
  assert.equal((await entryPage(path, {}, "POST")).response.status, 404);
  for (const headers of [{ RSC: "1" }, { "sec-fetch-dest": "iframe" }, { "sec-fetch-dest": "empty" },
    { Accept: "application/json" }, { "sec-purpose": "prefetch" }, { "next-router-prefetch": "1" }]) {
    assert.equal((await entryPage(path, headers)).response.status, 404);
  }
  const help = await entryPage(path, {}, "GET", true);
  assert.equal(help.response.status, 200);
  assert.equal(help.response.headers.get("set-cookie"), null);
  const entryHtml = await help.response.text();
  assert.match(entryHtml, /Me déconnecter et continuer/);
  assert.doesNotMatch(entryHtml, /type="password"|type="email"|<form|access-file|[a-f0-9]{64}/i);
  const nonce = entryHtml.match(/<script nonce="([a-f0-9]+)">/)[1];
  assert.ok(help.policy.includes("script-src 'nonce-" + nonce + "'"));
  assert.notEqual((await entryPage(path, {}, "GET", true)).policy, help.policy);
  assert.equal(await (await entryPage(path, {}, "HEAD", true)).response.text(), "");
  for (const role of ["ADMIN", "CLIENT", "TEACHER", null]) {
    const cookie = forwarded + "; __Secure-next-auth.session-token.0=example";
    const outcome = await entryPage(path, { Cookie: cookie, "x-ignored": "1" }, "GET", true, settings, async probe => {
      assert.equal(probe.url, "https://www.competence.ci/api/auth/me");
      assert.equal(probe.headers.get("cookie"), cookie);
      assert.equal(probe.headers.has("x-ignored"), false);
      return Response.json({ user: role ? { role } : null });
    });
    if (role === "CLIENT" || role === "TEACHER") {
      assert.equal(outcome.response.status, 200);
      const page = await outcome.response.text();
      assert.match(page, /Me déconnecter et continuer/);
      assert.doesNotMatch(page, /type="password"|type="email"|<form/i);
      const cleared = outcome.response.headers.getSetCookie();
      assert.equal(cleared.length, 1);
      assert.equal(cleared[0], ENTRY_COOKIE + "=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0");
    } else {
      assert.ok(outcome.request);
      assert.equal(outcome.loginCookie, undefined);
    }
  }
  const unavailable = await entryPage(path, { Cookie: forwarded }, "GET", true, settings,
    async () => new Response(null, { status: 503 }));
  assert.equal(unavailable.response.status, 503);
  assert.equal(unavailable.response.headers.get("set-cookie"), null);
}
console.log("PASS short login, protected routes, existing session confirmation and cookie isolation");
const { normalizeTeacherPhone } = await jiti.import("../src/lib/teacher-portal.ts");
const { normalizeLoginPhone, normalizeAccountPhone } = await jiti.import("../src/lib/account-phone.ts");
const { AUTH_FAILURE, authenticationBoundary, loginDestination, loginErrorMessage, loginResultError, readLoginSession, confirmLoginSession } = await jiti.import("../src/lib/auth-feedback.ts");
for (const phone of ["0700000088", "+2250700000088", "2250700000088", "002250700000088", "+225 07 00 00 00 88"]) {
  assert.equal(normalizeTeacherPhone(phone), "+2250700000088");
  assert.equal(normalizeAccountPhone(phone), "+2250700000088");
}
for (const prefix of ["1", "5", "7"]) {
  const local = prefix + "00000088";
  assert.equal(normalizeLoginPhone(local), "+2250" + local);
  assert.equal(normalizeLoginPhone("+225 " + local), "+2250" + local);
  assert.equal(normalizeLoginPhone("00 225 " + local), "+2250" + local);
  assert.equal(normalizeLoginPhone("+" + local), "+" + local);
  assert.equal(normalizeLoginPhone("00" + local), "+" + local);
  assert.equal(normalizeAccountPhone(local), "+" + local);
}
assert.equal(normalizeLoginPhone("7 00 00 00 88"), "+2250700000088");
assert.equal(normalizeLoginPhone("service 700000088"), null);
assert.equal(normalizeLoginPhone("88"), null);
assert.equal(normalizeTeacherPhone("123"), "");
assert.equal(loginDestination("ADMIN"), "/admin");
assert.equal(loginDestination("TEACHER"), "/professeur");
assert.equal(loginDestination("CLIENT"), "/client");
assert.equal(loginDestination("CLIENT", "/client/reserver?journey=francais"), "/client/reserver?journey=francais");
for (const role of ["CLIENT", "ADMIN", "TEACHER"]) {
  const fallback = loginDestination(role);
  for (const value of ["//evil.invalid", "https://evil.invalid", "/\\evil.invalid", "/client/../admin/connexion"]) assert.equal(loginDestination(role, value), fallback);
}
assert.equal(loginDestination("TEACHER", "/professeurs"), "/professeur");
assert.equal(loginDestination("CLIENT", "/professeur/parametres"), "/client");
assert.equal(loginDestination("CLIENT", "/professeurs"), "/professeurs");
assert.match(loginDestination("CLIENT", null, true), /motDePasseTemporaire/);
assert.match(loginDestination("TEACHER", null, true), /motDePasseTemporaire/);
assert.match(loginResultError({ error: "CredentialsSignin", ok: false, status: 401 }, "CLIENT"), /incorrect/);
assert.match(loginResultError({ ok: false, status: 429 }, "CLIENT"), /tentatives/);
assert.match(loginResultError(undefined, "CLIENT"), /indisponible/);
assert.match(loginResultError({ ok: true, url: "/connexion?csrf=true" }, "CLIENT"), /cookies/);
assert.equal(loginResultError({ ok: true, status: 200, url: "/client" }, "CLIENT"), null);
assert.match(loginErrorMessage(AUTH_FAILURE.unavailable, "ADMIN"), /indisponible/);
assert.doesNotMatch(loginErrorMessage(AUTH_FAILURE.unavailable, "ADMIN"), /incorrect/);
assert.match(loginErrorMessage(AUTH_FAILURE.temporaryExpired, "TEACHER"), /expiré/);
await assert.rejects(authenticationBoundary("qa", async () => { throw new Error(AUTH_FAILURE.disabled); }), { message: AUTH_FAILURE.disabled });
const originalError = console.error;
let logged;
try {
  console.error = (message) => { logged = message; };
  await assert.rejects(authenticationBoundary("qa", async () => { throw Object.assign(new Error("private database diagnostic"), { code: "P1001" }); }), { message: AUTH_FAILURE.unavailable });
  assert.equal(JSON.parse(logged).code, "P1001");
  assert.doesNotMatch(logged, /private database diagnostic/);
} finally { console.error = originalError; }
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async () => new Response("unavailable", { status: 503 });
  await assert.rejects(readLoginSession("ADMIN"), { message: AUTH_FAILURE.unavailable });
  globalThis.fetch = async () => Response.json({ user: null });
  await assert.rejects(readLoginSession("CLIENT"), { message: AUTH_FAILURE.session });
  globalThis.fetch = async () => Response.json({ user: { role: "CLIENT" } });
  await assert.rejects(readLoginSession("ADMIN"), { message: AUTH_FAILURE.wrongSpace });
  assert.equal((await readLoginSession("CLIENT")).role, "CLIENT");
  for (const role of ["ADMIN", "CLIENT", "TEACHER"]) {
    let attempts = 0;
    globalThis.fetch = async (path, init) => {
      assert.equal(path, "/api/auth/me");
      assert.equal(init.method ?? "GET", "GET");
      attempts++;
      if (attempts === 1) return new Response("", { status: 503 });
      if (attempts === 2) return Response.json({user: null});
      return Response.json({user: {role}});
    };
    assert.equal((await confirmLoginSession(role)).role, role);
    assert.equal(attempts, 3);
  }
  let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({user: {role: "CLIENT"}}); };
  await assert.rejects(confirmLoginSession("ADMIN"), {message: AUTH_FAILURE.wrongSpace});
  assert.equal(calls, 1);
  globalThis.fetch = async () => { calls++; return new Response("", {status: 429}); };
  await assert.rejects(confirmLoginSession("TEACHER"), {message: AUTH_FAILURE.limited});
  assert.equal(calls, 2);
} finally { globalThis.fetch = originalFetch; }
const auth = readFileSync("src/lib/auth.ts", "utf8");
assert.match(auth, /get secret\(\) \{ return getNextAuthSecret\(\); \}/);
assert.match(auth, /expectedRole !== user\.role/);
assert.doesNotMatch(auth, /validatePasswordForAccount|password\.trim\(|password\.length/);
for (const file of ["src/app/connexion/page.tsx", "src/app/(public-admin)/admin/connexion/page.tsx", "src/app/professeur/connexion/page.tsx"]) {
  const source = readFileSync(file, "utf8");
  assert.match(source, /loginResultError/);
  assert.match(source, /readLoginSession/);
  assert.match(source, /await confirmLoginSession/);
  assert.match(source, /<form method="post" onSubmit=\{handleSubmit\}/);
  assert.match(source, /disabled=\{!ready \|\| loading\}/);
  assert.match(source, /window\.location\.replace/);
  assert.doesNotMatch(source, /router\.prefetch|signOut/);
}
// Exercise the actual edge helpers without booting the generated OpenNext
// worker or giving a unit test any production credentials/bindings.
const worker = readFileSync("cloudflare-worker.ts", "utf8");
const ast = ts.createSourceFile("worker.ts", worker, ts.ScriptTarget.ESNext, true);
const names = ["readSessionCookie", "redirectPublicNavigationToCanonicalHost", "respondToAnonymousSessionProbe"];
const helpers = ast.statements.filter((statement) => ts.isFunctionDeclaration(statement) && names.includes(statement.name?.text)).map((statement) => statement.getText(ast)).join("\n");
assert.equal(ast.statements.filter((statement) => ts.isFunctionDeclaration(statement) && names.includes(statement.name?.text)).length, names.length);
const javascript = ts.transpileModule(helpers, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
const edge = runInNewContext(`${javascript}\n({ ${names.join(", ")} });`, { Request, Response, URL });
for (const cookie of ["__Secure-next-auth.session-token=qa-token", "__Secure-next-auth.session-token.0=qa-first; __Secure-next-auth.session-token.1=qa-second", "next-auth.session-token.0=qa-local"]) {
  assert.ok(edge.readSessionCookie(cookie));
  const navigation = new Request("https://competence.ci/admin", { headers: { Accept: "text/html", Cookie: cookie } });
  assert.equal(edge.redirectPublicNavigationToCanonicalHost(navigation), null);
  assert.equal(edge.respondToAnonymousSessionProbe(new Request("https://competence.ci/api/auth/me", { headers: { Cookie: cookie } })), null);
}
assert.equal(edge.readSessionCookie("next-auth.csrf-token=qa-csrf"), null);
const anonymousNavigation = new Request("https://competence.ci/connexion", { headers: { Accept: "text/html" } });
assert.equal(edge.redirectPublicNavigationToCanonicalHost(anonymousNavigation).status, 308);
assert.equal(edge.redirectPublicNavigationToCanonicalHost(new Request("https://competence.ci/api/auth/csrf")), null);
assert.equal((await edge.respondToAnonymousSessionProbe(new Request("https://competence.ci/api/auth/me")).json()).user, null);
console.log("PASS legacy phone formats, exact role routing, safe return paths, technical-error distinction and unchanged login password policy");
console.log("PASS host-only sessions survive canonical navigation and chunked admin JWTs are never treated as anonymous");
