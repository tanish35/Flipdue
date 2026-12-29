// What people see while the app starts: a small desk calendar turning its pages.
// It sits over the crawlable text in #root, and the app removes it once it is ready.
const PAGES = [
  { day: 4, name: "Netflix", color: "#E50914", note: "renews soon" },
  { day: 11, name: "Spotify", color: "#1DB954", note: "due this week" },
  { day: 19, name: "YouTube", color: "#FF0033", note: "due this month" },
  { day: 27, name: "Adobe", color: "#FA0F00", note: "trial ending" },
];

export const bootLoader = `<div id="boot" role="status" aria-label="Loading Flipdue">
<script>try{if(localStorage.getItem("flipdue_theme_mode")==="light")document.getElementById("boot").className="light"}catch(e){}setTimeout(function(){var b=document.getElementById("boot");b&&b.remove()},15000)</script>
<style>
#boot{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;background:#09090B;color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;transition:opacity .35s ease}
#boot.light{background:#FDFDFD;color:#0E0E10}
#boot.done{opacity:0;pointer-events:none}
#boot .cal{position:relative;width:148px;height:156px;perspective:600px}
#boot .rings{position:absolute;top:-9px;left:16px;right:16px;display:flex;justify-content:space-between;z-index:9}
#boot .rings i{width:7px;height:20px;border-radius:4px;background:linear-gradient(#d4d4d8,#71717a)}
#boot .page{position:absolute;inset:0;box-sizing:border-box;padding-top:22px;display:flex;flex-direction:column;align-items:center;gap:6px;border-radius:20px;background:#16161B;border:1px solid #2c2c37;box-shadow:0 14px 30px rgba(0,0,0,.35);transform-origin:50% 0;backface-visibility:hidden;animation:boot-flip 3.2s cubic-bezier(.45,0,.35,1) infinite}
#boot.light .page{background:#fff;border-color:#E0E0E4;box-shadow:0 14px 30px rgba(0,0,0,.08)}
#boot .day{font-size:46px;line-height:1;font-weight:800;letter-spacing:-2px}
#boot .svc{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:13px;font-weight:700}
#boot .svc b{width:18px;height:18px;border-radius:5px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px}
#boot .note{font-size:11.5px;color:#8b8b94}
#boot p{margin:0;font-size:13.5px;font-weight:600;color:#8b8b94}
@keyframes boot-flip{0%,17%{transform:rotateX(0);opacity:1;z-index:4}25%{transform:rotateX(105deg);opacity:0;z-index:4}26%{transform:rotateX(0);opacity:1;z-index:1}50%{z-index:2}75%{z-index:3}100%{transform:rotateX(0);opacity:1;z-index:4}}
@media (prefers-reduced-motion:reduce){#boot .page{animation:none}#boot .page:first-of-type{z-index:5}}
</style>
<div class="cal">
<div class="rings"><i></i><i></i><i></i><i></i><i></i><i></i></div>
${PAGES.map(
  (p, i) =>
    `<div class="page" style="animation-delay:${(i * 0.8 - 3.2).toFixed(1)}s"><span class="day">${p.day}</span><span class="svc"><b style="background:${p.color}">${p.name[0]}</b>${p.name}</span><span class="note">${p.note}</span></div>`,
).join("\n")}
</div>
<p>Turning to your renewals…</p>
</div>
<noscript><style>#boot{display:none}</style></noscript>`;
