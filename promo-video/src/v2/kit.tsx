import React from "react";
import { loadFont } from "@remotion/google-fonts/PlusJakartaSans";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export const { fontFamily: FONT } = loadFont("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin", "latin-ext"],
});

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0→1 with a bounce, starting at `at` seconds. */
export const usePop = (at: number, damping = 11) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - Math.round(at * fps), fps, config: { damping, mass: 0.7, stiffness: 140 } });
};

/** 0→1 smoothly between two times in seconds. */
export const useTween = (from: number, to: number, easing = Easing.bezier(0.2, 0.8, 0.2, 1)) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return interpolate(frame, [from * fps, to * fps], [0, 1], { ...clamp, easing });
};

export const useSeconds = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

export const Pop: React.FC<{
  at: number;
  style?: React.CSSProperties;
  from?: number;
  y?: number;
  children?: React.ReactNode;
}> = ({ at, style, from = 0.6, y = 40, children }) => {
  const p = usePop(at);
  return (
    <div
      style={{
        opacity: Math.min(1, p * 1.6),
        scale: String(from + (1 - from) * p),
        translate: `0px ${(1 - p) * y}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A scene: background that slowly pushes in, with a quick punch on entry. */
export const Stage: React.FC<{ bg: string; color?: string; children: React.ReactNode }> = ({
  bg,
  color = "#fff",
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const punch = interpolate(frame, [0, 9], [1.09, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const drift = interpolate(frame, [0, durationInFrames], [1, 1.035], clamp);
  return (
    <AbsoluteFill style={{ background: bg, color, fontFamily: FONT, overflow: "hidden" }}>
      <AbsoluteFill style={{ scale: String(punch * drift) }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Big words that bounce in one at a time. */
export const Words: React.FC<{
  text: string;
  at: number;
  size?: number;
  gap?: number;
  color?: string;
  accent?: string;
  accentColor?: string;
  align?: "left" | "center";
  style?: React.CSSProperties;
}> = ({ text, at, size = 110, gap = 0.09, color, accent = "", accentColor, align = "left", style }) => (
  <div
    style={{
      display: "flex",
      flexWrap: "wrap",
      justifyContent: align === "center" ? "center" : "flex-start",
      columnGap: size * 0.26,
      fontSize: size,
      lineHeight: 1.06,
      fontWeight: 800,
      letterSpacing: -size * 0.035,
      color,
      ...style,
    }}
  >
    {text.split(" ").map((word, i) => (
      <Pop key={i} at={at + i * gap} from={0.3} y={50}>
        <span style={{ color: accent.split(" ").includes(word) ? accentColor : undefined }}>{word}</span>
      </Pop>
    ))}
  </div>
);

export const Tag: React.FC<{ at: number; children: React.ReactNode; bg?: string; color?: string }> = ({
  at,
  children,
  bg = "rgba(255,255,255,0.16)",
  color = "#fff",
}) => (
  <Pop at={at} style={{ display: "inline-block" }}>
    <div style={{ background: bg, color, padding: "14px 30px", borderRadius: 999, fontSize: 30, fontWeight: 700 }}>
      {children}
    </div>
  </Pop>
);

export const BRANDS = {
  Netflix: ["#000", "#E50914", "N"],
  Spotify: ["#1ED760", "#000", "♫"],
  YouTube: ["#FF0033", "#fff", "▶"],
  Hotstar: ["#0F1B6B", "#fff", "★"],
  Canva: ["#00C4CC", "#fff", "C"],
  ChatGPT: ["#10A37F", "#fff", "✳"],
  Prime: ["#1399FF", "#fff", "p"],
  Gym: ["#111", "#fff", "🏋"],
} as const;
export type Brand = keyof typeof BRANDS;

export const Icon: React.FC<{ name: Brand; size?: number; style?: React.CSSProperties }> = ({
  name,
  size = 90,
  style,
}) => {
  const [bg, fg, glyph] = BRANDS[name];
  return (
    <div
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: size * 0.26,
        background: bg,
        color: fg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.54,
        fontWeight: 800,
        ...style,
      }}
    >
      {glyph}
    </div>
  );
};

export const Phone: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; bg?: string }> = ({
  children,
  style,
  bg = "#0E0E11",
}) => (
  <div
    style={{
      position: "absolute",
      width: 480,
      height: 940,
      borderRadius: 70,
      background: "#050507",
      padding: 14,
      boxShadow: "0 60px 120px rgba(0,0,0,0.45), inset 0 0 0 2px #3a3a40",
      ...style,
    }}
  >
    <div
      style={{ position: "relative", width: "100%", height: "100%", borderRadius: 58, overflow: "hidden", background: bg }}
    >
      {children}
      <div
        style={{ position: "absolute", top: 16, left: 166, width: 120, height: 32, borderRadius: 20, background: "#000" }}
      />
    </div>
  </div>
);

/** Two cartoon eyes. `look` runs from -1 (left) to 1 (right); `lid` closes them. */
export const Eyes: React.FC<{ size?: number; look: number; lid?: number }> = ({ size = 110, look, lid = 0 }) => (
  <div style={{ display: "flex", gap: size * 0.18 }}>
    {[0, 1].map((i) => (
      <div
        key={i}
        style={{
          position: "relative",
          width: size,
          height: size * 1.2,
          borderRadius: "50%",
          background: "#fff",
          overflow: "hidden",
          boxShadow: `0 0 0 ${size * 0.05}px #111`,
        }}
      >
        <div
          style={{
            position: "absolute",
            width: size * 0.44,
            height: size * 0.44,
            borderRadius: "50%",
            background: "#111",
            left: size * 0.28 + look * size * 0.24,
            top: size * 0.46,
          }}
        />
        <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: `${lid * 100}%`, background: "#111" }} />
      </div>
    ))}
  </div>
);

export const Burst: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
  const t = useTween(at, at + 1.1, Easing.out(Easing.cubic));
  const s = useSeconds();
  if (s < at) return null;
  const colors = ["#34D399", "#FBBF24", "#F472B6", "#60A5FA", "#F87171", "#fff"];
  return (
    <>
      {Array.from({ length: 70 }, (_, i) => {
        const angle = i * 2.39996;
        const reach = 260 + ((i * 97) % 620);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + Math.cos(angle) * reach * t,
              top: y + Math.sin(angle) * reach * t + 260 * t * t,
              width: 14 + (i % 3) * 6,
              height: 10 + (i % 4) * 5,
              borderRadius: i % 2 ? 99 : 3,
              background: colors[i % colors.length],
              rotate: `${i * 37 + t * 540}deg`,
              opacity: 1 - t * t,
            }}
          />
        );
      })}
    </>
  );
};
