import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outAudioDir = path.join(rootDir, "public", "voiceover");
const combinedMp3 = path.join(rootDir, "public", "voiceover.mp3");
const timingPath = path.join(rootDir, "src", "voiceover-timing.json");

// Load .env manually (zero extra dependencies)
const envPath = path.join(rootDir, ".env");
if (fs.existsSync(envPath)) {
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const API_KEY = process.env.OPENROUTER_API_KEY;
if (!API_KEY || API_KEY.includes("your-key-here")) {
  console.error("Missing OPENROUTER_API_KEY in promo-video/.env");
  process.exit(1);
}

const MODEL = process.env.TTS_MODEL || "mistralai/voxtral-mini-tts-3-1";
const VOICE = process.env.TTS_VOICE || "en_paul_confident";
const FORMAT = MODEL === "heygen/heygen-voice-1-turbo:free" || MODEL.startsWith("google/gemini") ? "pcm" : "mp3";
const FPS = 30;
const TRANSITION_FRAMES = 18; // 0.6s overlap between scenes

const SCENES = [
  {
    id: "scene-01-hook",
    label: "Hook",
    padAfterSec: 0.75,
    text: "Every month, silent subscriptions chip away at your balance. Until you forget one — and the charge hits.",
  },
  {
    id: "scene-02-reveal",
    label: "Product Reveal",
    padAfterSec: 0.85,
    text: "Meet Flipdue. Every renewal, before it hits.",
  },
  {
    id: "scene-03-calendar",
    label: "Flipbook Calendar",
    padAfterSec: 0.9,
    text: "It turns your stack into a tactile spiral-bound desk calendar. Flip through months, spot green paid checkmarks, and tap busy days for instant totals.",
  },
  {
    id: "scene-04-showcase",
    label: "Workspace & Logos",
    padAfterSec: 0.85,
    text: "Search over fifty crisp vector logos, track multiple currencies with live exchange rates, and manage everything in one calm workspace.",
  },
  {
    id: "scene-05-insights",
    label: "Cashflow Insights",
    padAfterSec: 0.9,
    text: "See every dollar before it leaves. Monthly burn, budget pacing, category splits, and a twelve-month spike forecast — all at a glance.",
  },
  {
    id: "scene-06-alerts",
    label: "Alerts & Free Tier",
    padAfterSec: 0.9,
    text: "Get timezone-aware reminders on Telegram, Discord, or Email. Copy your private dot I-C-S link into any calendar — and host the entire stack free on Cloudflare.",
  },
  {
    id: "scene-07-cta",
    label: "Cross-Platform CTA",
    padAfterSec: 1.5,
    text: "Available on Web, Mac, Windows, Android, and iOS. Open source, and free forever. Try Flipdue today at flipdue dot x y z.",
  },
];

fs.mkdirSync(outAudioDir, { recursive: true });

function probeDurationSeconds(filePath) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" },
  ).trim();
  const parsed = Number.parseFloat(out);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Could not probe duration for ${filePath}: ${out}`);
  }
  return parsed;
}

function pcmToMp3(pcmPath, mp3Path, contentType) {
  const rateMatch = contentType.match(/rate=(\d+)/i);
  const chanMatch = contentType.match(/channels=(\d+)/i);
  const rate = rateMatch ? rateMatch[1] : "24000";
  const channels = chanMatch ? chanMatch[1] : "1";
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "s16le", "-ar", rate, "-ac", channels, "-i", pcmPath, "-codec:a", "libmp3lame", "-b:a", "192k", mp3Path],
    { stdio: "inherit" },
  );
  fs.unlinkSync(pcmPath);
}

async function synthesize(scene) {
  const body = {
    model: MODEL,
    input: scene.text,
    voice: VOICE,
    response_format: FORMAT,
  };

  console.log(`→ [${scene.id}] via ${MODEL} (voice=${VOICE})...`);
  const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`TTS failed for ${scene.id} (HTTP ${res.status}): ${errText}`);
  }

  const contentType = res.headers.get("content-type") || "";
  const genId = res.headers.get("x-generation-id") || "unknown";
  const buf = Buffer.from(await res.arrayBuffer());
  const rawMp3 = path.join(outAudioDir, `${scene.id}.raw.mp3`);
  const mp3Path = path.join(outAudioDir, `${scene.id}.mp3`);

  if (FORMAT === "pcm" || contentType.includes("audio/pcm")) {
    const pcmPath = path.join(outAudioDir, `${scene.id}.pcm`);
    fs.writeFileSync(pcmPath, buf);
    pcmToMp3(pcmPath, rawMp3, contentType);
  } else {
    fs.writeFileSync(rawMp3, buf);
  }

  // Lightly trim trailing dead air and normalize loudness (-16 LUFS) for crisp broadcast voiceover
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      rawMp3,
      "-af",
      "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ar",
      "44100",
      "-ac",
      "1",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "192k",
      mp3Path,
    ],
    { stdio: "pipe" },
  );
  fs.unlinkSync(rawMp3);

  const audioDurationSeconds = probeDurationSeconds(mp3Path);
  console.log(`  ✓ ${scene.id}.mp3 (${audioDurationSeconds.toFixed(2)}s, gen=${genId})`);

  return {
    ...scene,
    audioFile: `voiceover/${scene.id}.mp3`,
    audioDurationSeconds: Number(audioDurationSeconds.toFixed(3)),
    generationId: genId,
  };
}

async function main() {
  const rawScenes = [];
  for (const scene of SCENES) {
    rawScenes.push(await synthesize(scene));
  }

  // Calculate exact timeline slots accounting for TransitionSeries overlaps
  // Each scene starts with 0.25s lead-in breathing room after the transition completes,
  // and total narration fits cleanly inside the visual scene before the next transition.
  const leadInSec = 0.25;
  let timelineCursorFrames = 0;
  const scenes = [];
  const filterParts = [];
  const inputs = [];

  rawScenes.forEach((s, i) => {
    const isLast = i === rawScenes.length - 1;
    const seqVisualSec = leadInSec + s.audioDurationSeconds + s.padAfterSec + (isLast ? 0 : TRANSITION_FRAMES / FPS);
    const durationInFrames = Math.ceil(seqVisualSec * FPS);
    const startFrame = timelineCursorFrames;
    const audioStartFrame = startFrame + Math.round(leadInSec * FPS);

    scenes.push({
      id: s.id,
      label: s.label,
      text: s.text,
      audioFile: s.audioFile,
      audioDurationSeconds: s.audioDurationSeconds,
      startFrame,
      audioStartFrame,
      startSec: Number((startFrame / FPS).toFixed(3)),
      audioStartSec: Number((audioStartFrame / FPS).toFixed(3)),
      durationInFrames,
      durationSec: Number((durationInFrames / FPS).toFixed(3)),
      generationId: s.generationId,
    });

    inputs.push("-i", path.join(outAudioDir, `${s.id}.mp3`));
    const delayMs = Math.round((audioStartFrame / FPS) * 1000);
    filterParts.push(`[${i}:a]adelay=${delayMs}|${delayMs}[a${i}]`);

    timelineCursorFrames += durationInFrames - (isLast ? 0 : TRANSITION_FRAMES);
  });

  const totalFrames = timelineCursorFrames;
  const totalSec = Number((totalFrames / FPS).toFixed(3));

  // Build single unified public/voiceover.mp3 locked to exact Remotion timestamps
  const mixInputs = rawScenes.map((_, i) => `[a${i}]`).join("");
  const filterComplex = `${filterParts.join(";")};${mixInputs}amix=inputs=${rawScenes.length}:normalize=0,apad=whole_dur=${totalSec.toFixed(3)}[out]`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      ...inputs,
      "-filter_complex",
      filterComplex,
      "-map",
      "[out]",
      "-t",
      totalSec.toFixed(3),
      "-ar",
      "44100",
      "-ac",
      "2",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "192k",
      combinedMp3,
    ],
    { stdio: "pipe" },
  );

  const timing = {
    generated: true,
    model: MODEL,
    voice: VOICE,
    fps: FPS,
    transitionFrames: TRANSITION_FRAMES,
    totalFrames,
    totalSeconds: totalSec,
    combinedFile: "voiceover.mp3",
    generatedAt: new Date().toISOString(),
    scenes,
  };

  fs.writeFileSync(timingPath, JSON.stringify(timing, null, 2) + "\n", "utf8");
  console.log(`\n✓ Combined narration saved to ${combinedMp3}`);
  console.log(`✓ Total video duration: ${totalSec.toFixed(2)}s (${totalFrames} frames @ ${FPS}fps)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
