import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  CanvasImage,
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop, CaptionBar, PillBadge } from "../components/SceneChrome";
import { COLORS, SANS } from "../theme";

export const Scene02Reveal: React.FC<{ readonly caption: string }> = ({ caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const iconSpring = interpolate(frame, [4, 0.9 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 14, stiffness: 120 }),
  });

  const wordmarkP = interpolate(frame, [0.35 * fps, 1.05 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const pillP = interpolate(frame, [1.45 * fps, 2.05 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="light" accent="green" />
      <Audio from={4} src={staticFile("sfx/chime.mp3")} volume={0.26} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
          }}
        >
          <div
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: 3.2,
              textTransform: "uppercase",
              color: COLORS.textMuted,
              opacity: interpolate(frame, [0, 16], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            Introducing
          </div>

          <Interactive.Div
            name="App Icon"
            style={{
              opacity: iconSpring,
              scale: interpolate(iconSpring, [0, 1], [0.72, 1], { output: "perceptual-scale" }),
              filter: `blur(${interpolate(iconSpring, [0, 1], [10, 0])}px)`,
            }}
          >
            <CanvasImage
              src={staticFile("cadence-icon.png")}
              style={{
                width: 172,
                height: 172,
                borderRadius: 42,
                boxShadow: "0 30px 70px rgba(0,0,0,0.18), 0 6px 18px rgba(0,0,0,0.08)",
              }}
            />
          </Interactive.Div>

          <Interactive.Div
            name="Wordmark"
            style={{
              fontSize: 136,
              fontWeight: 800,
              color: COLORS.text,
              letterSpacing: interpolate(wordmarkP, [0, 1], [8, -5.2]),
              lineHeight: 0.94,
              opacity: wordmarkP,
              translate: `0px ${interpolate(wordmarkP, [0, 1], [24, 0])}px`,
            }}
          >
            Cadence
          </Interactive.Div>

          <div
            style={{
              marginTop: 10,
              opacity: pillP,
              translate: `0px ${interpolate(pillP, [0, 1], [18, 0])}px`,
              display: "flex",
              gap: 14,
              alignItems: "center",
            }}
          >
            <PillBadge label="Every renewal, before it hits." dotColor={COLORS.paidGreen} />
            <PillBadge label="Free forever · Cloudflare Workers + D1" dotColor={COLORS.accentOrange} />
          </div>
        </div>
      </AbsoluteFill>

      <CaptionBar text={caption} />
    </AbsoluteFill>
  );
};
