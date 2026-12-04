// Maintenance mode (feature 15). proxy.ts answers every page with this one
// static page (status 503) while the maintenance flag is on, except for
// admins, and every API route with { error: "maintenance" }. No database, no
// React: it works even when the rest of the site does not. No imports, so the mark
// below is a copy of lib/brand.ts (tests/brand.test.mjs keeps them in step).

/** Paths that still work during maintenance, so an admin can sign in and check the site. */
export function maintenanceOpen(path: string): boolean {
  return (
    path === "/login" ||
    path === "/signup" ||
    path.startsWith("/auth/") ||
    path === "/robots.txt" ||
    path === "/api/health" ||
    path === "/api/version"
  );
}

/** How long browsers and crawlers are asked to wait before trying again, in seconds. */
export const RETRY_AFTER_S = 600;

/** How long proxy.ts keeps the maintenance flag before reading it again, in milliseconds. */
export const FLAG_TTL_MS = 15_000;

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** The whole page: the logo, one line, one grey line, the 2019 look in light or dark like the rest of the site. */
export function maintenanceHtml(siteName = "sloptube"): string {
  const name = escapeHtml(siteName);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Back soon | ${name}</title>
<script>try{if(localStorage.getItem("sloptube-theme")==="dark")document.documentElement.className="dark"}catch(e){}</script>
<style>
:root{--page:#f9f9f9;--text:#030303;--text-2:#606060;--word:#030303;--card:#ffffff;--line:#e5e5e5}
.dark{--word:#ffffff;--page:#181818;--text:#ffffff;--text-2:#aaaaaa;--card:#202020;--line:#383838}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--page);color:var(--text);font-family:Roboto,Arial,sans-serif}
main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center}
.logo{display:flex;align-items:center;gap:4px;margin-bottom:32px}
.logo span{font-size:24px;font-weight:700;letter-spacing:-1px;color:var(--word)}
.card{max-width:480px;background:var(--card);border:1px solid var(--line);border-radius:2px;padding:32px 24px}
h1{margin:0;font-size:20px;font-weight:400;line-height:28px}
p{margin:8px 0 0;font-size:14px;line-height:20px;color:var(--text-2)}
</style>
</head>
<body>
<main data-error-state="maintenance">
<div class="logo" aria-label="${name}"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42a2.51 2.51 0 0 0-1.77 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81a2.51 2.51 0 0 0 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42a2.51 2.51 0 0 0 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81z" fill="#ff0000"/><path d="M9.75 15.02l5.5-3.02-5.5-3.02v6.04z" fill="#fff"/></svg><span>${name}</span></div>
<div class="card">
<h1>We're doing some maintenance.</h1>
<p>${name} will be back in a few minutes. Thanks for your patience.</p>
</div>
</main>
</body>
</html>
`;
}
