import { NextRequest, NextResponse } from "next/server";
import { ENTRY_COOKIE, ENTRY_SECONDS, issueEntry } from "@/lib/admin-entry";
import { getSessionUser } from "@/lib/session";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
};

// A fragment never travels in the request URL. Remove it before any other
// navigation and exchange it via a same-origin POST without loading app scripts.
export function GET() {
  return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Compétence.CI</title>
<style>
  body{font:1rem/1.55 system-ui,sans-serif;color:#152e49;background:#f3f6fa;margin:0;padding:10vh 1rem}
  main{max-width:31rem;margin:auto;background:white;border:1px solid #dce3ed;border-radius:18px;padding:1.5rem}
  p{margin:0}button{font:inherit;font-weight:600;display:block;margin-top:1rem;background:#13365b;border:none;border-radius:10px;color:white;padding:.85rem 1rem;cursor:pointer}
  button[hidden]{display:none}button:disabled{opacity:.6}
</style>
<main><p role="status">Vérification de votre lien…</p>
<button type="button" hidden>Me déconnecter et continuer</button></main>
<script>
const key = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
const notice = document.querySelector("p");
const button = document.querySelector("button");
async function enter() {
  if (/^[a-f0-9]{64}$/.test(key)) {
    const result = await fetch(location.pathname, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({key}), redirect:"error"});
    if (result.ok) return location.replace((await result.json()).destination);
    if (result.status === 409) {
      notice.textContent = "Un autre espace est ouvert dans ce navigateur. Vous pouvez vous déconnecter ici ou ouvrir votre lien dans une fenêtre privée pour garder votre session actuelle.";
      button.hidden = false;
      return;
    }
    if (result.status === 429) {
      notice.textContent = "Trop de tentatives. Patientez une minute puis rouvrez votre lien.";
      return;
    }
  }
  notice.textContent = "Lien indisponible. Rouvrez le lien complet qui vous a été transmis.";
}
button.addEventListener("click", async () => {
  if (button.disabled || button.hidden) return;
  button.disabled = true;
  notice.textContent = "Déconnexion en cours…";
  try {
    const response = await fetch("/api/auth/csrf", {cache:"no-store",redirect:"error"});
    if (!response.ok) throw new Error();
    const {csrfToken} = await response.json();
    if (!csrfToken) throw new Error();
    const signedOut = await fetch("/api/auth/signout", {
      method:"POST", redirect:"error",
      body:new URLSearchParams({csrfToken, callbackUrl:location.origin, json:"true"})
    });
    if (!signedOut.ok) throw new Error();
    button.hidden = true;
    await enter();
  } catch {
    notice.textContent = "Connexion interrompue. Rouvrez votre lien dans une fenêtre privée.";
  } finally {
    button.disabled = false;
  }
});
enter().catch(() => {notice.textContent = "Connexion interrompue. Rouvrez votre lien.";});
</script></html>`, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(request: NextRequest) {
  const denied = () => new Response(null, { status: 404, headers });
  const origin = request.headers.get("origin");
  // NextURL can canonicalize a loopback hostname. Compare the original Host
  // as well, without trusting any forwarded origin supplied by the client.
  const hostOrigin = request.nextUrl.protocol + "//" + request.headers.get("host");
  if ((origin !== hostOrigin && origin !== request.nextUrl.origin) ||
      request.headers.get("content-type") !== "application/json" ||
      Number(request.headers.get("content-length")) > 256) return denied();
  const body = await request.json().catch(() => null);
  const ticket = typeof body?.key === "string" && issueEntry(body.key);
  if (!ticket) return denied();
  const user = await getSessionUser();
  if (user && user.role !== "ADMIN") return new Response(null, { status: 409, headers });
  const response = NextResponse.json({ destination: "/admin/connexion" }, { headers });
  response.cookies.set(ENTRY_COOKIE, ticket, {
    secure: true, httpOnly: true, sameSite: "strict", path: "/", maxAge: ENTRY_SECONDS,
  });
  return response;
}
