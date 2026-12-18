// A bookmark contains no entry key. This document is never the protected form.
// It reads only the locally selected file and never executes its HTML.
export function privateLinkHelp(request: Request, pathname: string) {
  if (!/^\/admin\/connexion\/?$/i.test(pathname)) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (request.headers.has("rsc") || request.headers.has("next-router-prefetch")) return null;
  const destination = request.headers.get("sec-fetch-dest");
  if (destination && destination !== "document") return null;
  if (!destination && !request.headers.get("accept")?.includes("text/html")) return null;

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
    label{display:block;position:relative;border-radius:12px;background:#14385f;padding:14px;color:#fff;text-align:center;font-weight:600;overflow:hidden}
    label:hover{background:#0d2948}
    label:focus-within{outline:3px solid #b97917;outline-offset:3px}
    input{position:absolute;inset:0;width:100%;height:100%;cursor:pointer;opacity:0}
    small{display:block;color:#53647a;font-size:14px;margin:12px 0 22px}
    [role=alert]:empty{display:none}
    [role=alert],noscript{color:#a12926;font-size:15px}
    a{color:#14385f;font-size:15px;text-underline-offset:4px}
  </style>
</head>
<body>
  <main>
    <header><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/></svg>Compétence</header>
    <h1>Ouvrir mon accès privé</h1>
    <p>Cette adresse seule ne suffit pas. Rouvrez votre lien privé d’origine ou sélectionnez le fichier d’accès reçu sur cet appareil.</p>
    <label>Choisir mon fichier d’accès<input type="file" accept=".html,text/html" id="access-file"></label>
    <small>Le fichier est lu sur votre appareil. Seule la clé d’accès est vérifiée par Compétence.</small>
    <p role="alert"></p>
    <noscript>Activez JavaScript pour utiliser le lien privé.</noscript>
    <a href="/">Retour à l’accueil</a>
  </main>
  <script nonce="${nonce}">
    const picker = document.getElementById("access-file");
    const notice = document.querySelector("[role=alert]");
    picker.addEventListener("change", async () => {
      const file = picker.files[0];
      if (!file) return;
      picker.value = "";
      notice.textContent = "";
      try {
        if (file.size <= 32768) {
          const match = (await file.text()).match(/href="https:\/\/www\.competence\.ci\/acces-prive#([a-f0-9]{64})"/);
          if (match) {
            location.replace("https://www.competence.ci/acces-prive#" + match[1]);
            return;
          }
        }
        notice.textContent = "Ce fichier ne contient pas de lien valide. Choisissez le fichier HTML d’accès fourni par Compétence.";
      } catch {
        notice.textContent = "Lecture impossible. Ouvrez directement le fichier d’accès dans votre navigateur.";
      }
    });
  </script>
</body>
</html>`;
  return {
    response: new Response(request.method === "HEAD" ? null : page, {
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
    policy: `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'`,
  };
}
