import { ENTRY_COOKIE, ENTRY_SECONDS, entryFromHeader, issueLoginPageTicket, validEntry } from "./admin-entry";

type Navigation =
  | { response: Response; policy?: string }
  | { request: Request; loginCookie?: string };

function isDocument(request: Request) {
  if (!["GET", "HEAD"].includes(request.method)) return false;
  if (request.headers.has("rsc") || request.headers.has("next-router-prefetch")) return false;
  if (/prefetch/i.test(request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "")) return false;
  const destination = request.headers.get("sec-fetch-dest");
  if (destination) return destination === "document";
  const accept = request.headers.get("accept");
  return !accept || accept === "*/*" || accept.includes("text/html");
}

// The short address is unlisted, not secret. Only the login document can
// receive a ticket here. NextAuth and the database still enforce all roles.
export async function privateNavigation(
  request: Request,
  env: Parameters<typeof issueLoginPageTicket>[0],
  hasSessionCookie: boolean,
  readSession: (probe: Request) => Promise<Response>,
): Promise<Navigation> {
  const url = new URL(request.url);
  const cookie = request.headers.get("cookie");
  const hasEntry = validEntry(entryFromHeader(cookie), env);
  const login = url.pathname === "/admin/connexion";
  const direct = /^\/admin(?:\/connexion)?\/?$/.test(url.pathname) && isDocument(request);

  if (direct && !hasSessionCookie) {
    // Set the host-only cookie on the final document, never on an intermediate
    // redirect. This also supports links opened from a different site or app.
    if (!login || url.hostname === "competence.ci") {
      const target = new URL("/admin/connexion", url);
      if (url.hostname === "competence.ci") target.hostname = "www.competence.ci";
      if (url.searchParams.get("passwordChanged") === "1") target.searchParams.set("passwordChanged", "1");
      return { response: Response.redirect(target.href, 302) };
    }
    if (!hasEntry) {
      const ticket = issueLoginPageTicket(env);
      if (!ticket) return { response: new Response(null, { status: 503 }) };
      const pair = `${ENTRY_COOKIE}=${ticket}`;
      // The server layout validates the very same ticket on the initial render.
      const headers = new Headers(request.headers);
      const other = (cookie ?? "").split(";").map(p => p.trim()).filter(p => p && !p.startsWith(ENTRY_COOKIE + "="));
      headers.set("cookie", [...other, pair].join("; "));
      return {
        request: new Request(request, { headers }),
        loginCookie: `${pair}; Path=/; Max-Age=${ENTRY_SECONDS}; Secure; HttpOnly; SameSite=Strict`,
      };
    }
  }
  if (direct && hasSessionCookie) {
    if (!hasEntry) return privateLinkHelp(request);
    // On a shared phone the ticket may predate a client or teacher login.
    // Ask the same NextAuth session endpoint as the app, never trust the ticket
    // for identity. The protected route still checks the account and permissions.
    const probe = new Request(new URL("/api/auth/me", url), {
      headers: { cookie: cookie ?? "", accept: "application/json" },
    });
    const session = await readSession(probe).catch(() => null);
    const data: { user: { role: string } | null } | null = session?.ok ? await session.json().catch(() => null) : null;
    if (!data || typeof data !== "object" || !("user" in data)) {
      return { response: new Response("Service momentanément indisponible. Réessayez dans un instant.", { status: 503 }) };
    }
    if (data.user && data.user.role !== "ADMIN") {
      const help = privateLinkHelp(request);
      // Revoke the obsolete form ticket only. Logging out of the other
      // account always requires an explicit click and a valid CSRF token.
      help.response.headers.append("set-cookie", `${ENTRY_COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`);
      return help;
    }
  }
  if (!hasEntry || (!hasSessionCookie && !login)) return { response: new Response(null, { status: 404 }) };
  return { request };
}

// Never silently sign a client or a teacher out when following a shared link.
function privateLinkHelp(request: Request) {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const page = String.raw`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Accès privé · Compétence</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;padding:24px 16px;min-height:100vh;min-height:100svh;display:grid;place-items:center;background:#f4f7fb;color:#142d4e;font:16px/1.55 system-ui,sans-serif}
    main{width:min(100%,440px);border:1px solid #dce3eb;border-radius:24px;padding:clamp(20px,6vw,36px);background:white;box-shadow:0 12px 40px #142d4e0a}
    header{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:700}
    svg{width:38px;height:38px;color:#196154;background:#edf7f3;padding:8px;border-radius:12px}
    h1{margin:24px 0 12px;font-size:clamp(24px,5vw,29px);line-height:1.2;letter-spacing:-.035em}
    p{margin:0 0 20px;color:#435975}
    button{display:block;width:100%;border:0;border-radius:12px;background:#14385f;padding:14px;color:#fff;font:inherit;font-weight:600;cursor:pointer;margin-bottom:20px}
    button:hover{background:#0d2948}
    button:focus-visible{outline:3px solid #b97917;outline-offset:3px}
    button:disabled{opacity:.6}
    [role=alert]:empty{display:none}
    [role=alert],noscript{color:#a12926;font-size:15px}
    a{color:#14385f;font-size:15px;text-underline-offset:4px}
  </style>
</head>
<body>
  <main>
    <header><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/></svg>Compétence</header>
    <h1>Un espace est déjà ouvert</h1>
    <p>Pour garder votre session actuelle, ouvrez le lien dans une fenêtre privée. Vous pouvez aussi vous déconnecter ici.</p>
    <button type="button">Me déconnecter et continuer</button>
    <p role="alert"></p>
    <noscript>Activez JavaScript pour continuer.</noscript>
    <a href="/">Retour à l’accueil</a>
  </main>
  <script nonce="${nonce}">
    // A cross-site navigation may omit the Strict entry cookie even when
    // the current browser already has a valid administrator session.
    fetch("/api/auth/me", {cache:"no-store", redirect:"error"})
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.user?.role === "ADMIN") location.replace("/admin"); })
      .catch(() => {});
    const button = document.querySelector("button");
    const notice = document.querySelector("[role=alert]");
    button.addEventListener("click", async () => {
      if (button.disabled) return;
      button.disabled = true;
      notice.textContent = "Déconnexion en cours…";
      try {
        const response = await fetch("/api/auth/csrf", {cache:"no-store",redirect:"error"});
        if (!response.ok) throw new Error();
        const {csrfToken} = await response.json();
        if (!csrfToken) throw new Error();
        const result = await fetch("/api/auth/signout", {
          method:"POST", redirect:"error",
          body:new URLSearchParams({csrfToken,callbackUrl:location.origin,json:"true"})
        });
        if (!result.ok) throw new Error();
        location.replace("/admin");
      } catch {
        notice.textContent = "Déconnexion impossible. Réessayez ou ouvrez ce lien dans une fenêtre privée.";
        button.disabled = false;
      }
    });
  </script>
</body>
</html>`;
  return {
    response: new Response(request.method === "HEAD" ? null : page, {
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
    policy: `default-src 'none'; connect-src 'self'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'`,
  };
}
