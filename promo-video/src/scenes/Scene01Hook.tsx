import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop, CaptionBar } from "../components/SceneChrome";
import { COLORS, SANS } from "../theme";

type GhostCharge = {
  readonly service: string;
  readonly amount: string;
  readonly x: number;
  readonly y: number;
  readonly delay: number;
  readonly rot: number;
};

const GHOST_CHARGES: readonly GhostCharge[] = [
  { service: "Adobe CC", amount: "-$59.99", x: -570, y: -260, delay: 8, rot: -5 },
  { service: "ChatGPT Plus", amount: "-$20.00", x: 540, y: -245, delay: 16, rot: 4 },
  { service: "Netflix", amount: "-$17.99", x: -610, y: 170, delay: 24, rot: 3 },
  { service: "Supabase Pro", amount: "-$25.00", x: 560, y: 160, delay: 32, rot: -4 },
  { service: "Spotify Duo", amount: "-$12.99", x: -340, y: -355, delay: 40, rot: 2 },
  { service: "Domain Renewal", amount: "-$14.00", x: 350, y: 295, delay: 48, rot: -2 },
];

export const Scene01Hook: React.FC<{ readonly caption: string }> = ({ caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Narration beats:
  // 0.3s–3.7s: "Every month, silent subscriptions chip away at your balance."
  // 3.9s–6.6s: "Until you forget one — and the charge hits."
  const hitFrame = Math.round(4.95 * fps);

  const line1Opacity = interpolate(frame, [6, 20, 3.6 * fps, 4.1 * fps], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const line1Y = interpolate(frame, [6, 28], [40, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const line2Opacity = interpolate(frame, [3.95 * fps, 4.4 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const line2Scale = interpolate(frame, [3.95 * fps, 4.55 * fps], [0.92, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const alertPop = interpolate(frame, [hitFrame, hitFrame + 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 13, stiffness: 180 }),
  });

  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="dark" accent={frame >= hitFrame ? "red" : "neutral"} />

      {/* Crisp subtle pop when the charge hits */}
      <Audio from={hitFrame} src={staticFile("sfx/pop.mp3")} volume={0.28} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1 }}>
        {/* Drifting frosted subscription receipts */}
        {GHOST_CHARGES.map((c, idx) => {
          const p = interpolate(frame, [c.delay, c.delay + 20], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          });
          const fadeOut = interpolate(frame, [3.7 * fps, 4.3 * fps], [1, 0.14], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const drift = Math.sin((frame + idx * 14) / 28) * 8;
          return (
            <div
              key={c.service}
              style={{
                position: "absolute",
                transform: `translate(${c.x}px, ${c.y + drift}px) rotate(${c.rot}deg) scale(${0.86 + p * 0.14})`,
                opacity: p * fadeOut,
                padding: "13px 22px",
                borderRadius: 16,
                backgroundColor: "rgba(255,255,255,0.05)",
                border: `1px solid ${COLORS.darkBorder}`,
                display: "flex",
                alignItems: "center",
                gap: 20,
                boxShadow: "0 18px 40px rgba(0,0,0,0.35)",
              }}
            >
              <span style={{ fontSize: 18, fontWeight: 600, color: "#D4D4D8" }}>{c.service}</span>
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#FCA5A5",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {c.amount}
              </span>
            </div>
          );
        })}

        {/* Beat 1 headline */}
        <Interactive.Div
          name="Hook Beat 1"
          style={{
            position: "absolute",
            textAlign: "center",
            paddingInline: 140,
            opacity: line1Opacity,
            translate: `0px ${line1Y}px`,
          }}
        >
          <div
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: "#71717A",
              marginBottom: 22,
            }}
          >
            Every single month
          </div>
          <div
            style={{
              fontSize: 92,
              fontWeight: 800,
              color: COLORS.darkText,
              letterSpacing: -3.5,
              lineHeight: 1.01,
            }}
          >
            Silent renewals
            <br />
            <span style={{ color: "#A1A1AA" }}>chip away at your balance.</span>
          </div>
        </Interactive.Div>

        {/* Beat 2 headline + sudden charge alert pill */}
        <Interactive.Div
          name="Hook Beat 2"
          style={{
            position: "absolute",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 30,
            opacity: line2Opacity,
            scale: line2Scale,
          }}
        >
          <div
            style={{
              fontSize: 96,
              fontWeight: 800,
              color: COLORS.darkText,
              letterSpacing: -3.6,
              lineHeight: 1.0,
              textAlign: "center",
            }}
          >
            Until you forget one.
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18,
              padding: "18px 34px",
              borderRadius: 22,
              backgroundColor: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(239, 68, 68, 0.42)",
              boxShadow: "0 24px 60px rgba(239, 68, 68, 0.22)",
              opacity: alertPop,
              scale: interpolate(alertPop, [0, 1], [0.8, 1], { output: "perceptual-scale" }),
            }}
          >
            <span style={{ width: 12, height: 12, borderRadius: 99, backgroundColor: COLORS.accentRed }} />
            <span style={{ fontSize: 28, fontWeight: 700, color: "#FEE2E2", letterSpacing: -0.4 }}>
              Card Charged · Annual Renewal
            </span>
            <span
              style={{
                fontSize: 30,
                fontWeight: 800,
                color: "#FFFFFF",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              -$59.99
            </span>
          </div>
        </Interactive.Div>
      </AbsoluteFill>

      <CaptionBar text={caption} dark />
    </AbsoluteFill>
  );
};
