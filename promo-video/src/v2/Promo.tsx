import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, Sequence, interpolate, staticFile } from "remotion";
import durations from "./durations.json";
import { Apps, Calendar, Cta, Hook, LOGO_AT, Reveal, Screenshot, Split, Trial, Unused } from "./scenes";

export const FPS = 30;
const LEAD = 0.15;

const SCENES = [
  ["hook", Hook, 0.35],
  ["reveal", Reveal, 0.9],
  ["screenshot", Screenshot, 0.4],
  ["apps", Apps, 0.45],
  ["calendar", Calendar, 0.35],
  ["trial", Trial, 0.55],
  ["unused", Unused, 0.3],
  ["split", Split, 0.35],
  ["cta", Cta, 2.0],
] as const;

let cursor = 0;
export const TIMELINE = SCENES.map(([id, Component, pad]) => {
  const frames = Math.round((LEAD + durations[id] + pad) * FPS);
  const from = cursor;
  cursor += frames;
  return { id, Component, from, frames, voice: Math.round(durations[id] * FPS) };
});
export const TOTAL = cursor;

/** The music's groove starts 10s in; trim so it lands with the logo. */
const MUSIC_TRIM = Math.max(0, Math.round(10 * FPS - (TIMELINE[1]!.from + LOGO_AT * FPS)));

/** Quiet under the narrator, up in the gaps and at the end. */
const musicVolume = (frame: number) => {
  const speaking = Math.max(
    ...TIMELINE.map((s) => {
      const start = s.from + LEAD * FPS;
      return interpolate(frame, [start - 5, start + 2, start + s.voice, start + s.voice + 8], [0, 1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    }),
  );
  const fade = interpolate(frame, [0, 10, TOTAL - 36, TOTAL - 2], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (0.5 - speaking * 0.36) * fade;
};

const Sfx: React.FC<{ at: number; file: string; volume?: number }> = ({ at, file, volume = 0.35 }) => (
  <Sequence from={Math.max(0, Math.round(at))} layout="none">
    <Audio src={staticFile(`sfx/${file}.mp3`)} volume={volume} />
  </Sequence>
);

export const Promo: React.FC = () => {
  const at = (id: (typeof SCENES)[number][0], seconds: number) =>
    TIMELINE.find((s) => s.id === id)!.from + seconds * FPS;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Series>
        {TIMELINE.map(({ id, Component, frames }) => (
          <Series.Sequence key={id} name={id} durationInFrames={frames}>
            <Component />
          </Series.Sequence>
        ))}
      </Series>
      <Audio src={staticFile("v2/music.mp3")} trimBefore={MUSIC_TRIM} volume={musicVolume} />
      {TIMELINE.map((s) => (
        <Sequence key={s.id} from={s.from + Math.round(LEAD * FPS)} layout="none">
          <Audio src={staticFile(`v2/vo-${s.id}.mp3`)} />
        </Sequence>
      ))}
      {TIMELINE.slice(1).map((s) => (
        <Sfx key={s.id} at={s.from - 5} file="whoosh" volume={0.22} />
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <Sfx key={i} at={at("hook", 0.35 + i * 0.52)} file="pop" />
      ))}
      <Sfx at={at("reveal", LOGO_AT)} file="chime" volume={0.5} />
      <Sfx at={at("screenshot", 0.9)} file="pop" volume={0.6} />
      <Sfx at={at("screenshot", 2.85)} file="chime" />
      {[2.9, 3.25].map((s) => (
        <Sfx key={s} at={at("apps", s)} file="pop" />
      ))}
      <Sfx at={at("calendar", 1.2)} file="paper-flip" volume={0.55} />
      <Sfx at={at("calendar", 2.55)} file="paper-flip" volume={0.55} />
      <Sfx at={at("trial", 1.45)} file="pop" volume={0.6} />
      <Sfx at={at("trial", 2.85)} file="chime" />
      {[1.9, 2.45, 3.0].map((s) => (
        <Sfx key={s} at={at("split", s)} file="pop" volume={0.5} />
      ))}
      <Sfx at={at("cta", 3.7)} file="chime" />
    </AbsoluteFill>
  );
};
