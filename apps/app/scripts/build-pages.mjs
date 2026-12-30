// Writes the standalone pages search engines can list under the homepage.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const content = JSON.parse(fs.readFileSync(path.join(root, "src/components/landing/content.json"), "utf8"));
const SITE = "https://flipdue.xyz";
const release = "https://github.com/tanish35/Flipdue/releases/latest/download";
const files = {
  android: [["Download APK", `${release}/Flipdue-arm64.apk`], ["Universal APK for older phones", `${release}/Flipdue-universal.apk`]],
  mac: [["Download DMG", `${release}/Flipdue.dmg`]],
  windows: [["Download .exe", `${release}/Flipdue-setup.exe`], ["Download .msi", `${release}/Flipdue.msi`]],
};
const nav = [["/features", "Features"], ["/download", "Download"], ["/faq", "FAQ"], ["/compare", "Compare"]];

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const list = (items) => `<ul>${items.map((i) => `<li>${escape(i)}</li>`).join("")}</ul>`;

// Wallos facts come from its README and source. Recheck them before changing the date.
const comparison = [
  ["", "Flipdue", "Wallos"],
  ["Getting started", "Sign in with Google on the hosted site, nothing to install", "Run your own server, or use its Android app on its own"],
  ["Google Calendar", "Automatic sync, plus an .ics feed", "iCalendar export and feed"],
  ["Desktop apps", "Mac and Windows", "Web app only"],
  ["Adding from a screenshot", "Yes, on Android", "No"],
  ["Unused app alerts", "Yes, on Android, with your permission", "No"],
  ["Getting paid back for shared plans", "Emails each person their share with your UPI QR, and tracks who paid", "Household members, household statistics and paid status"],
  ["Price", "Free and open source", "Free and open source"],
];

const pages = [
  {
    slug: "features",
    name: "Features",
    title: "Features: renewal reminders, trial alerts and bill splitting",
    description: "What Flipdue does: warns you before trials and renewals charge you, splits shared bills and shows the expensive months coming.",
    heading: "Everything Flipdue does",
    body: `${content.stories.map((s) => `<h2>${escape(s.title)}</h2>\n<p class="muted">${escape(s.tag)}</p>\n<p>${escape(s.body)}</p>`).join("\n")}
<h2>Also included</h2>${list(content.extras)}`,
  },
  {
    slug: "download",
    name: "Download",
    title: "Download Flipdue for Android, Mac and Windows",
    description: "Get the free Flipdue subscription tracker for Android, Mac (Apple silicon) and Windows, or use it on the web.",
    heading: "Download Flipdue",
    body: `<p>Flipdue is free. Use it <a href="/">in your browser</a> or install an app. They all sync to the same account.</p>
${content.platforms
  .map((p) => `<h2>${escape(p.name)}</h2>${list(p.benefits)}
${files[p.key] ? `<p>${files[p.key].map(([label, url]) => `<a href="${url}">${label}</a>`).join(" · ")}</p>` : ""}
${p.note ? `<p class="muted">${escape(p.note)}</p>` : ""}`)
  .join("\n")}`,
  },
  {
    slug: "faq",
    name: "FAQ",
    title: "Flipdue FAQ: pricing, platforms and calendar sync",
    description: "Answers about Flipdue: what it costs, which platforms it runs on, and how to sync renewals to Google Calendar.",
    heading: "Frequently asked questions",
    body: content.faqs.map((f) => `<h2>${escape(f.q)}</h2>\n<p>${escape(f.a)}</p>`).join("\n"),
  },
  {
    slug: "compare",
    name: "Compare",
    title: "Flipdue vs Wallos: a Wallos alternative with no server to run",
    description: "Flipdue and Wallos compared: hosting, Google Calendar sync, desktop apps, screenshot import and splitting shared subscriptions.",
    heading: "Flipdue vs Wallos",
    body: `<p><a href="https://github.com/ellite/Wallos">Wallos</a> is a well-established open-source subscription tracker that you can host yourself. Flipdue is for people who want to start without running a server, and who want renewals in Google Calendar and help collecting shared costs.</p>
<div class="table"><table>
<tr>${comparison[0].map((c) => `<th>${c}</th>`).join("")}</tr>
${comparison.slice(1).map(([first, ...rest]) => `<tr><th>${first}</th>${rest.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("\n")}
</table></div>
<h2>When Wallos is the better choice</h2>
<p>Pick Wallos if you want to run it with Docker on your own hardware, need the interface in a language other than English, or want budgets tied to your paydays, AI recommendations or single sign-on (OIDC).</p>
<p class="muted">Compared with Wallos 6.2.1 in December 2026. Wallos is a separate project, not affiliated with Flipdue.</p>`,
  },
];

for (const page of pages) {
  const url = `${SITE}/${page.slug}`;
  const title = `${page.title} | Flipdue`;
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Flipdue", `${SITE}/`], [page.name, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
  };
  const links = nav.map(([href, label]) => `<a href="${href}"${href === `/${page.slug}` ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  fs.writeFileSync(
    path.join(dist, `${page.slug}.html`),
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escape(title)}</title>
<meta name="description" content="${escape(page.description)}" />
<link rel="canonical" href="${url}" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<meta name="theme-color" content="#09090B" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Flipdue" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${escape(title)}" />
<meta property="og:description" content="${escape(page.description)}" />
<meta property="og:image" content="${SITE}/og-image.png" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">${JSON.stringify(breadcrumbs)}</script>
<style>
  :root { color-scheme: light dark; }
  body { max-width: 680px; margin: 0 auto; padding: 32px 22px 80px; font: 16px/1.65 system-ui, sans-serif; }
  h1 { font-size: 30px; letter-spacing: -0.5px; }
  h2 { font-size: 19px; margin-top: 36px; }
  .muted { opacity: 0.65; font-size: 14px; }
  a { color: inherit; }
  nav { display: flex; flex-wrap: wrap; gap: 8px 18px; }
  nav a[aria-current] { font-weight: 700; }
  .table { overflow-x: auto; }
  table { border-collapse: collapse; font-size: 14px; min-width: 520px; }
  th, td { border-bottom: 1px solid #8884; padding: 10px; text-align: left; vertical-align: top; }
</style>
</head>
<body>
<nav><a href="/">← Flipdue</a>${links}</nav>
<main>
<h1>${escape(page.heading)}</h1>
${page.body}
<p><a href="/">Open Flipdue →</a></p>
</main>
<footer><nav class="muted">${links}<a href="/privacy">Privacy</a><a href="https://github.com/tanish35/Flipdue">GitHub</a></nav></footer>
</body>
</html>
`,
  );
}
console.log(`✓ Wrote ${pages.map((p) => `/${p.slug}`).join(", ")}`);
