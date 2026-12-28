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

export const Scene06Alerts: React.FC<{ readonly caption: string }> = ({ caption }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const pills = [
    { label: "Telegram Bot", desc: "Timezone-aware · IST half-hour offsets", color: "#229ED9" },
    { label: "Discord Webhook", desc: "Instant channel alerts", color: "#5865F2" },
    { label: "Email (Resend)", desc: "Digest before due dates", color: "#0E0E10" },
    { label: "Private .ics Feed", desc: "Google, Apple & Outlook", color: "#16A34A" },
  ];

  const statsReveal = interpolate(frame, [5.8 * fps, 6.5 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="light" accent="green" />
      <Audio from={Math.round(0.9 * fps)} src={staticFile("sfx/pop.mp3")} volume={0.14} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.18fr 0.82fr",
            gap: 50,
            alignItems: "center",
            width: "100%",
            maxWidth: 1680,
            paddingInline: 80,
            marginTop: -24,
          }}
        >
          {/* Left: Real feature cards screenshot */}
          <div
            style={{
              borderRadius: 28,
              overflow: "hidden",
              border: `1px solid ${COLORS.border}`,
              boxShadow: "0 24px 60px rgba(0,0,0,0.08)",
              backgroundColor: "#FDFDFD",
              padding: 18,
            }}
          >
            <CanvasImage
              src={staticFile("screenshots/cadence-features.png")}
              style={{
                width: "100%",
                height: 540,
                objectFit: "contain",
                objectPosition: "center",
                transform: `scale(${interpolate(frame, [0, durationInFrames], [1, 1.035], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })})`,
              }}
            />
          </div>

          {/* Right: Notification stack + Cloudflare free-tier metrics */}
          <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
            <div
              style={{
                fontSize: 50,
                fontWeight: 800,
                letterSpacing: -2,
                color: COLORS.text,
                lineHeight: 1.06,
                marginBottom: 8,
              }}
            >
              Alerts everywhere.
              <br />
              Hosted for $0.
            </div>
            {pills.map((p, idx) => {
              const start = 0.35 * fps + idx * 14;
              const slideIn = interpolate(frame, [start, start + 18], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              });
              return (
                <div
                  key={p.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "17px 22px",
                    borderRadius: 20,
                    backgroundColor: "#FFFFFF",
                    border: `1px solid ${COLORS.border}`,
                    boxShadow: "0 10px 24px rgba(0,0,0,0.04)",
                    opacity: slideIn,
                    translate: `${(1 - slideIn) * 44}px 0px`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ width: 12, height: 12, borderRadius: 99, backgroundColor: p.color }} />
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: COLORS.text }}>{p.label}</div>
                      <div style={{ fontSize: 15, color: COLORS.textSecondary }}>{p.desc}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: 16, fontWeight: 800, color: COLORS.paidGreen }}>LIVE</span>
                </div>
              );
            })}

            {/* Cloudflare free-tier proof bar synced to end of narration */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 10,
                marginTop: 8,
                opacity: statsReveal,
                translate: `0px ${interpolate(statsReveal, [0, 1], [14, 0])}px`,
              }}
            >
              {[
                { k: "$0 / mo", v: "Workers + D1" },
                { k: "1 ms", v: "Edge startup" },
                { k: "15 min", v: "Cron alerts" },
              ].map((m) => (
                <div
                  key={m.k}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 14,
                    backgroundColor: "#FFFFFF",
                    border: `1px solid ${COLORS.borderStrong}`,
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: 22, fontWeight: 800, color: COLORS.text }}>{m.k}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted }}>{m.v}</div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 14, fontWeight: 500, color: COLORS.textMuted, paddingLeft: 4 }}>
              * Direct Google Calendar auto-sync is coming soon — use your private .ics link today.
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <CaptionBar text={caption.replace("dot I-C-S", ".ics")} />
    </AbsoluteFill>
  );
};
