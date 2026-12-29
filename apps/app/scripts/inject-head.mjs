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
const content = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "..", "src", "components", "landing", "content.json"), "utf8"),
);
const SITE = "https://flipdue.xyz";
const TITLE = "Flipdue: free subscription tracker with renewal reminders";
const DESCRIPTION =
  "Track subscriptions on a desk calendar, get warned before free trials and renewals charge you, and split bills with friends. Free and open source.";
const release = "https://github.com/tanish35/Flipdue/releases/download/v2.0.0";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`, name: "Flipdue" },
    {
      "@type": "SoftwareApplication",
      name: "Flipdue",
      url: `${SITE}/`,
      description: DESCRIPTION,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, Android, macOS, Windows",
      softwareVersion: "2.0.0",
      downloadUrl: [
        `${release}/Flipdue_2.0.0.apk`,
        `${release}/Flipdue_2.0.0_aarch64.dmg`,
        `${release}/Flipdue_2.0.0_x64-setup.exe`,
      ],
      image: `${SITE}/og-image.png`,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@type": "VideoObject",
      name: "Flipdue 2.0",
      description: "A short tour of Flipdue.",
      thumbnailUrl: `${SITE}/flipdue-launch-poster.jpg`,
      contentUrl: `${SITE}/flipdue-launch.mp4`,
      uploadDate: "2026-12-29T00:00:00+05:30",
      duration: "PT49S",
    },
    {
      "@type": "FAQPage",
      mainEntity: content.faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Readable without JavaScript. The app replaces it as soon as it starts.
const fallback = `<main style="width:100%;box-sizing:border-box;overflow:hidden;padding:48px 24px;background:#09090B;color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif">
<div style="max-width:640px;margin:0 auto;line-height:1.55">
<h1>Every renewal, before it hits.</h1>
<p>${escape(DESCRIPTION)}</p>
${content.stories.map((s) => `<h2>${escape(s.title)}</h2>\n<p>${escape(s.body)}</p>`).join("\n")}
<h2>Also included</h2>
<p>${escape(content.extras.join(", "))}.</p>
<h2>Download Flipdue</h2>
<p><a style="color:inherit" href="${release}/Flipdue_2.0.0.apk">Android APK</a> · <a style="color:inherit" href="${release}/Flipdue_2.0.0_aarch64.dmg">Mac (Apple silicon)</a> · <a style="color:inherit" href="${release}/Flipdue_2.0.0_x64-setup.exe">Windows</a> · iPhone coming soon</p>
<h2>Frequently asked</h2>
${content.faqs.map((f) => `<h3>${escape(f.q)}</h3>\n<p>${escape(f.a)}</p>`).join("\n")}
<p><a style="color:inherit" href="/privacy">Privacy</a> · <a style="color:inherit" href="https://github.com/tanish35/Flipdue">Source code</a></p>
</div>
</main>`;

if (!html.includes(marker)) {
  const tags = `${marker}
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#09090B" />
    <meta name="description" content="${DESCRIPTION}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${SITE}/" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Flipdue" />
    <meta property="og:url" content="${SITE}/" />
    <meta property="og:title" content="${TITLE}" />
    <meta property="og:description" content="${DESCRIPTION}" />
    <meta property="og:image" content="${SITE}/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${TITLE}" />
    <meta name="twitter:description" content="${DESCRIPTION}" />
    <meta name="twitter:image" content="${SITE}/og-image.png" />
    <script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, "\\u003c")}</script>
    <noscript><style>body { overflow: auto !important; } #root { height: auto !important; }</style></noscript>
    <script type="text/javascript">
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "1003yatnagl");
    </script>`;

  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${TITLE}</title>\n    ${tags}`);
  if (!html.includes(marker)) {
    html = html.replace("</head>", `    ${tags}\n  </head>`);
  }
  html = html.replace(/<noscript>\s*You need to enable JavaScript[\s\S]*?<\/noscript>\s*/i, "");
  html = html.replace('<div id="root"></div>', () => `<div id="root">${fallback}</div>`);
  fs.writeFileSync(indexPath, html, "utf8");
  console.log("✓ Injected Flipdue logo, favicon & OpenGraph tags into dist/index.html");
}
