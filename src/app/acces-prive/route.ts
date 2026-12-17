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
<main role="status">Vérification de votre lien…</main>
<script>
const key = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
async function enter() {
  if (/^[a-f0-9]{64}$/.test(key)) {
    const result = await fetch(location.pathname, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({key}), redirect:"error"});
    if (result.ok) return location.replace((await result.json()).destination);
    if (result.status === 409) {
      document.querySelector("main").textContent = "Déconnectez-vous de votre espace actuel, puis rouvrez le lien dans une fenêtre privée.";
      return;
    }
  }
  document.querySelector("main").textContent = "Lien indisponible.";
}
enter().catch(() => {document.querySelector("main").textContent = "Connexion interrompue. Rouvrez votre lien.";});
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
