import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  CanvasImage,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop, CaptionBar } from "../components/SceneChrome";
import { COLORS, SANS } from "../theme";

const BRAND_CHIPS = [
  { name: "Spotify", bg: "#0F0F0F", fg: "#1ED760", x: -745, y: -250 },
  { name: "Claude Pro", bg: "#D97757", fg: "#FFFFFF", x: 730, y: -240 },
  { name: "Cursor", bg: "#111111", fg: "#FFFFFF", x: -755, y: 120 },
  { name: "Cloudflare", bg: "#F38020", fg: "#FFFFFF", x: 745, y: 125 },
  { name: "Figma", bg: "#1E1E1E", fg: "#FFFFFF", x: -570, y: -395 },
  { name: "50+ Vector Logos", bg: "#FFFFFF", fg: "#0E0E10", x: 0, y: -400 },
  { name: "AWS · GitHub · Notion", bg: "#FFFFFF", fg: "#0E0E10", x: 540, y: -395 },
];

const FX_PAIRS = ["USD $", "INR ₹", "EUR €", "GBP £", "JPY ¥", "SGD S$"];

export const Scene04Showcase: React.FC<{ readonly caption: string }> = ({ caption }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Subtle 3D tilt-in that levels smoothly into a crisp hero shot
  const settle = interpolate(frame, [0, 1.35 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const rotY = interpolate(settle, [0, 1], [-8, 0]);
  const rotX = interpolate(settle, [0, 1], [6, 0]);
  const winScale = interpolate(settle, [0, 1], [0.88, 1]);
  const innerZoom = interpolate(frame, [0, durationInFrames], [1.0, 1.07], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const fxReveal = interpolate(frame, [2.6 * fps, 3.2 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="light" accent="blue" />
      <Audio from={Math.round(0.5 * fps)} src={staticFile("sfx/pop.mp3")} volume={0.14} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1, perspective: 2200 }}>
        {/* Real Cadence web app inside a sleek macOS window */}
        <div
          style={{
            width: 1290,
            borderRadius: 24,
            overflow: "hidden",
            backgroundColor: "#FFFFFF",
            border: `1px solid ${COLORS.borderStrong}`,
            boxShadow: "0 40px 100px rgba(0,0,0,0.14), 0 8px 24px rgba(0,0,0,0.06)",
            transform: `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${winScale})`,
            transformStyle: "preserve-3d",
            marginTop: -64,
          }}
        >
          <div
            style={{
              height: 42,
              backgroundColor: "#F5F5F7",
              borderBottom: `1px solid ${COLORS.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingInline: 20,
            }}
          >
            <div style={{ display: "flex", gap: 8 }}>
              <span style={{ width: 12, height: 12, borderRadius: 99, backgroundColor: "#FF5F57" }} />
              <span style={{ width: 12, height: 12, borderRadius: 99, backgroundColor: "#FEBC2E" }} />
              <span style={{ width: 12, height: 12, borderRadius: 99, backgroundColor: "#28C840" }} />
            </div>
            <div
              style={{
                padding: "4px 20px",
                borderRadius: 8,
                backgroundColor: "#FFFFFF",
                border: `1px solid ${COLORS.border}`,
                fontSize: 13,
                fontWeight: 600,
                color: COLORS.textSecondary,
              }}
            >
              cadence-renewals.tbhx.workers.dev
            </div>
            <div style={{ width: 52 }} />
          </div>

          <div style={{ overflow: "hidden", width: "100%", height: 590, backgroundColor: "#FFFFFF" }}>
            <CanvasImage
              src={staticFile("screenshots/cadence-home-hero.png")}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "top center",
                transform: `scale(${innerZoom})`,
              }}
            />
          </div>
        </div>

        {/* Floating brand pills */}
        {BRAND_CHIPS.map((b, i) => {
          const pop = interpolate(frame, [0.3 * fps + i * 5, 0.8 * fps + i * 5], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 14, stiffness: 135 }),
          });
          const floatY = Math.sin((frame + i * 19) / 24) * 6;
          return (
            <div
              key={b.name}
              style={{
                position: "absolute",
                transform: `translate(${b.x}px, ${b.y + floatY}px) scale(${pop})`,
                opacity: pop,
                padding: "11px 22px",
                borderRadius: 999,
                backgroundColor: b.bg,
                color: b.fg,
                fontSize: 19,
                fontWeight: 700,
                border: b.bg === "#FFFFFF" ? `1px solid ${COLORS.borderStrong}` : "none",
                boxShadow: "0 16px 34px rgba(0,0,0,0.13)",
              }}
            >
              {b.name}
            </div>
          );
        })}

        {/* Multi-currency live FX ticker pill synced to narration */}
        <div
          style={{
            position: "absolute",
            bottom: 146,
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "11px 22px",
            borderRadius: 999,
            backgroundColor: "#FFFFFF",
            border: `1px solid ${COLORS.borderStrong}`,
            boxShadow: "0 16px 34px rgba(0,0,0,0.10)",
            opacity: fxReveal,
            translate: `0px ${interpolate(fxReveal, [0, 1], [18, 0])}px`,
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 700, color: COLORS.checkGreen }}>LIVE FX</span>
          <span style={{ width: 1, height: 16, backgroundColor: COLORS.border }} />
          {FX_PAIRS.map((cur) => (
            <span
              key={cur}
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: COLORS.text,
                paddingInline: 6,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {cur}
            </span>
          ))}
        </div>
      </AbsoluteFill>

      <CaptionBar text={caption} />
    </AbsoluteFill>
  );
};
