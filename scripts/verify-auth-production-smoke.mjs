import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Negative auth smoke only: no real credentials, account creation or changes.
for (const origin of ["https://competence.ci", "https://www.competence.ci"]) {
  const cookies = new Map();
  const request = async (route, options = {}) => {
    const response = await fetch(`${origin}${route}`, {
      ...options, redirect: "manual", signal: AbortSignal.timeout(30_000),
      headers: { "Cache-Control": "no-cache", Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join("; "), ...options.headers },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(";"); const i = pair.indexOf("=");
      cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return response;
  };
  const health = await request("/api/health");
  assert.equal(health.status, 200); assert.equal((await health.json()).ok, true);
  for (const route of ["/connexion", "/professeur/connexion"]) {
    const page = await request(route); assert.equal(page.status, 200, `${origin}${route}`);
    // These Suspense login routes hydrate the form in the browser. HTTP smoke
    // checks the document only; visible form controls are covered by Edge QA.
    assert.match(await page.text(), /<script/);
  }
  for (const route of ["/admin", "/admin/connexion", "/admin/accompagnement", "/api/admin/settings"]) {
    const hidden = await request(route, { headers: { Accept: "application/json" } });
    assert.equal(hidden.status, 404, route);
    assert.equal(hidden.headers.get("location"), null);
    assert.match(hidden.headers.get("cache-control"), /no-store/);
    assert.match(hidden.headers.get("x-robots-tag"), /noindex/);
  }
  for (const route of ["/admin", "/admin/"]) {
    const short = await request(route, { headers: { Accept: "text/html" } });
    assert.equal(short.status, 302);
    assert.equal(short.headers.get("location"), "https://www.competence.ci/admin/connexion");
    assert.match(short.headers.get("cache-control"), /no-store/);
    assert.match(short.headers.get("x-robots-tag"), /noindex/);
    assert.equal(short.headers.get("set-cookie"), null);
  }
  const bookmark = await request("/admin/connexion", { headers: { Accept: "text/html" } });
  assert.match(bookmark.headers.get("cache-control"), /no-store/);
  assert.match(bookmark.headers.get("x-robots-tag"), /noindex/);
  assert.equal(bookmark.headers.get("referrer-policy"), "no-referrer");
  if (origin === "https://competence.ci") {
    assert.equal(bookmark.status, 302);
    assert.equal(bookmark.headers.get("location"), "https://www.competence.ci/admin/connexion");
    assert.equal(bookmark.headers.get("set-cookie"), null);
  } else {
    assert.equal(bookmark.status, 200);
    const html = await bookmark.text();
    assert.doesNotMatch(html, /id="access-file"|A server-side exception/i);
    assert.match(html, /<script/);
    const ticket = cookies.get("__Host-competence-entry");
    assert.ok(ticket && !html.includes(ticket));
    for (const route of ["/admin/accompagnement", "/api/admin/settings"]) {
      const protectedRoute = await request(route, { headers: { Accept: "text/html" } });
      assert.equal(protectedRoute.status, 404, "An anonymous form cookie must not open private routes");
    }
  }
  const anonymous = await request("/api/auth/me");
  assert.equal(anonymous.status, 200); assert.equal((await anonymous.json()).user, null);
  const first = await request("/api/auth/csrf"); assert.equal(first.status, 200);
  const token = (await first.json()).csrfToken;
  assert.ok(token && cookies.size);
  const repeated = await request("/api/auth/csrf"); assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).csrfToken, token, "CSRF must be stable on the current host");
  const denied = await request("/api/auth/callback/credentials", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: origin },
    body: new URLSearchParams({ email: `qa-nonexistent-${randomUUID()}@example.invalid`, password: randomUUID(), accountRole: "ADMIN", csrfToken: token, callbackUrl: `${origin}/admin`, json: "true" }),
  });
  const result = await denied.json();
  assert.equal(denied.status, 401, "Invalid credentials must not cause a CSRF redirect or service failure");
  assert.equal(new URL(result.url, origin).searchParams.get("error"), "CredentialsSignin");
  const final = await request("/api/auth/me"); assert.equal((await final.json()).user, null);
  if (origin === "https://competence.ci") {
    const canonical = await request("/connexion", { headers: { Accept: "text/html" } });
    assert.equal(canonical.status, 308);
    assert.equal(new URL(canonical.headers.get("location")).hostname, "www.competence.ci");
    // A forged cookie must skip the cross-host redirect, but must NEVER grant
    // access. No valid personal session/token is used for this negative test.
    const privateRoute = await request("/admin/accompagnement", { headers: { Accept: "text/html", Cookie: "__Secure-next-auth.session-token=qa-invalid-session" } });
    assert.equal(privateRoute.status, 404);
    assert.equal(privateRoute.headers.get("location"), null);
    const chunkedProbe = await request("/api/auth/me", { headers: { Cookie: "__Secure-next-auth.session-token.0=qa-invalid-chunk" } });
    assert.equal(chunkedProbe.headers.get("x-competence-session-fast-path"), null, "Chunked cookies must reach NextAuth instead of anonymous edge shortcut");
    assert.equal((await chunkedProbe.json()).user, null, "Forged chunked cookie must not authenticate");
  }
  console.log(`PASS ${origin}: health, short administrator sign-in, two public login routes, private data hidden, cookies/CSRF and invalid-login refusal; no account modified`);
}
