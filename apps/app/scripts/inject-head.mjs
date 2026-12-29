import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const indexPath = path.resolve(__dirname, "..", "dist", "index.html");

if (!fs.existsSync(indexPath)) {
  console.warn("dist/index.html not found; skipping head injection.");
  process.exit(0);
}

let html = fs.readFileSync(indexPath, "utf8");
const marker = "<!-- flipdue-head -->";
if (!html.includes(marker)) {
  const tags = `${marker}
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#09090B" />
    <meta name="description" content="Every renewal, before it hits. A tactile desk-calendar subscription and renewal tracker hosted 100% free on Cloudflare." />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://flipdue.xyz" />
    <meta property="og:title" content="Flipdue — Every renewal, before it hits." />
    <meta property="og:description" content="Tactile desk-calendar subscription tracker with .ics calendar feed, timezone-aware alerts, and 12-month cashflow insights." />
    <meta property="og:image" content="https://flipdue.xyz/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Flipdue — Every renewal, before it hits." />
    <meta name="twitter:image" content="https://flipdue.xyz/og-image.png" />
    <script type="text/javascript">
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "1003yatnagl");
    </script>`;

  html = html.replace(/<title>[^<]*<\/title>/i, `<title>Flipdue — Every renewal, before it hits.</title>\n    ${tags}`);
  if (!html.includes(marker)) {
    html = html.replace("</head>", `    ${tags}\n  </head>`);
  }
  fs.writeFileSync(indexPath, html, "utf8");
  console.log("✓ Injected Flipdue logo, favicon & OpenGraph tags into dist/index.html");
}
