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

export const Scene07Cta: React.FC<{
  readonly brandName: string;
  readonly websiteUrl: string;
  readonly brewCommand: string;
  readonly caption: string;
}> = ({ brandName, websiteUrl, brewCommand, caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const platforms = ["Web", "macOS (.dmg)", "Windows", "Android (.apk)", "iOS"];

  const enter = interpolate(frame, [0, 0.7 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const cmdIn = interpolate(frame, [2.6 * fps, 3.2 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="dark" accent="green" />
      <Audio from={4} src={staticFile("sfx/chime.mp3")} volume={0.28} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 28,
            marginTop: -24,
            opacity: enter,
            scale: interpolate(enter, [0, 1], [0.92, 1], { output: "perceptual-scale" }),
          }}
        >
          <CanvasImage
            src={staticFile("cadence-icon.png")}
            style={{
              width: 122,
              height: 122,
              borderRadius: 30,
              boxShadow: "0 28px 64px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.14)",
            }}
          />

          <div
            style={{
              fontSize: 94,
              fontWeight: 800,
              letterSpacing: -3.5,
              color: COLORS.darkText,
              lineHeight: 0.96,
            }}
          >
            Try {brandName} today.
          </div>

          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
            {platforms.map((plat, idx) => {
              const p = interpolate(frame, [0.45 * fps + idx * 7, 0.95 * fps + idx * 7], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 14, stiffness: 140 }),
              });
              return (
                <div
                  key={plat}
                  style={{
                    padding: "12px 26px",
                    borderRadius: 999,
                    backgroundColor: "rgba(255,255,255,0.08)",
                    border: `1px solid ${COLORS.darkBorder}`,
                    fontSize: 21,
                    fontWeight: 700,
                    color: COLORS.darkText,
                    scale: interpolate(p, [0, 1], [0.82, 1], { output: "perceptual-scale" }),
                    opacity: p,
                  }}
                >
                  {plat}
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              alignItems: "center",
              marginTop: 8,
              opacity: cmdIn,
              translate: `0px ${interpolate(cmdIn, [0, 1], [16, 0])}px`,
            }}
          >
            <div
              style={{
                padding: "16px 32px",
                borderRadius: 16,
                backgroundColor: "#FFFFFF",
                color: COLORS.text,
                fontSize: 23,
                fontWeight: 700,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
              }}
            >
              $ {brewCommand}
            </div>
            <div style={{ fontSize: 25, fontWeight: 700, color: "#5EEAD4" }}>{websiteUrl}</div>
            <div style={{ fontSize: 17, fontWeight: 600, color: "#71717A" }}>
              github.com/tanish35/Flipdue · MIT License · Free forever
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <CaptionBar text={caption.replace("at flipdue dot site.", "at flipdue.xyz.").replace("at flipdue dot x y z.", "at flipdue.xyz.")} dark />
    </AbsoluteFill>
  );
};
