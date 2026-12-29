// Generates the 2.0 narration and music. Each file is paid for once: existing ones are kept.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = /^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/.exec(line);
  if (m) process.env[m[1]] ??= m[2];
}
const headers = { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" };

const LINES = {
  hook: "[curious] Quick question. What did you pay last month, for stuff you forgot you had?",
  reveal: "[deadpan] Yeah. Thought so. [excited] Meet Flipdue!",
  screenshot: "[excited] Screenshot your autopay list, share it, and boom! It's all in. No typing. No bank login.",
  apps: 'It even spots your apps, and asks, [teasing] "Paying for this one?"',
  calendar: "Every renewal lands on a calendar you'll actually want to flip.",
  trial: "Free trial? We'll tap your shoulder before it charges you.",
  unused: "Haven't opened that app in forty days? [deadpan] We're not judging. [whispers] Okay, a little.",
  split: "Splitting with flatmates? They get a QR code. You get your money.",
  cta: "[cheerful] Flipdue. Keep the good stuff, drop the regrets. Free at flipdue dot x y z.",
};

async function voice(id, input) {
  const out = `public/v2/${id}.mp3`;
  if (fs.existsSync(out)) return;
  const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: process.env.TTS_MODEL,
      voice: process.env.TTS_VOICE,
      input,
      response_format: "mp3",
    }),
  });
  if (!res.ok) throw new Error(`${id}: ${res.status} ${await res.text()}`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log("voice", id);
}

async function music() {
  const out = "public/v2/music.mp3";
  const raw = "public/v2/music.sse.txt";
  if (fs.existsSync(out)) return;
  if (!fs.existsSync(raw)) {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "google/lyria-4",
        stream: true,
        modalities: ["text", "audio"],
        messages: [
          {
            role: "user",
            content:
              "Instrumental only, absolutely no vocals or spoken words. A 60 second backing track for a playful, upbeat app promo: bouncy pop-funk at 112 BPM in a major key, plucky synth bass, finger snaps, claps, marimba hook. A short curious intro for the first 6 seconds, then the full groove drops and stays lively, leaving room for a voiceover, with a clean final hit at the end.",
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`music: ${res.status} ${await res.text()}`);
    fs.writeFileSync(raw, await res.text());
  }
  let audio = "";
  for (const line of fs.readFileSync(raw, "utf8").split("\n")) {
    if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
    audio += JSON.parse(line.slice(6)).choices?.[0]?.delta?.audio?.data ?? "";
  }
  if (!audio) throw new Error(`No audio found; the response is kept in ${raw}`);
  fs.writeFileSync("public/v2/music.src", Buffer.from(audio, "base64"));
  execFileSync("ffmpeg", ["-y", "-i", "public/v2/music.src", "-b:a", "192k", out], { stdio: "pipe" });
  console.log("music");
}

for (const [id, text] of Object.entries(LINES)) await voice(id, text);
await music();

const seconds = (f) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
const durations = Object.fromEntries(Object.keys(LINES).map((id) => [id, seconds(`public/v2/${id}.mp3`)]));
fs.mkdirSync("src/v2", { recursive: true });
fs.writeFileSync("src/v2/durations.json", JSON.stringify(durations, null, 2) + "\n");
console.log(durations, "music", seconds("public/v2/music.mp3"));
