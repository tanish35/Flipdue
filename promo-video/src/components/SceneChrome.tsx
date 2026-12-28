import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, SANS } from "../theme";

export const Backdrop: React.FC<{
  readonly mode?: "light" | "warm" | "dark";
  readonly accent?: "neutral" | "green" | "blue" | "orange" | "red";
}> = ({ mode = "light", accent = "neutral" }) => {
  const frame = useCurrentFrame();
  const isDark = mode === "dark";
  const baseBg = mode === "dark" ? COLORS.darkBg : mode === "warm" ? COLORS.warmDesk : COLORS.bg;

  const glow =
    accent === "green"
      ? isDark
        ? "rgba(43, 176, 138, 0.17)"
        : "rgba(22, 163, 74, 0.09)"
      : accent === "blue"
        ? isDark
          ? "rgba(59, 130, 246, 0.16)"
          : "rgba(37, 99, 235, 0.08)"
        : accent === "orange"
          ? isDark
            ? "rgba(243, 128, 32, 0.16)"
            : "rgba(243, 128, 32, 0.09)"
          : accent === "red"
            ? "rgba(239, 68, 68, 0.14)"
            : isDark
              ? "rgba(255, 255, 255, 0.07)"
              : "rgba(14, 14, 16, 0.045)";

  // Gentle organic breathing drift for ambient light
  const driftX = Math.sin(frame / 75) * 60;
  const driftY = Math.cos(frame / 95) * 28;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: baseBg,
        fontFamily: SANS,
        overflow: "hidden",
        zIndex: 0,
        pointerEvents: "none",
      }}
    >
      {/* Subtle architectural dot matrix */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `radial-gradient(${isDark ? "rgba(255,255,255,0.08)" : COLORS.borderStrong} 1.1px, transparent 1.1px)`,
          backgroundSize: "38px 38px",
          opacity: isDark ? 0.55 : 0.45,
        }}
      />
      {/* Drifting radial spotlight */}
      <div
        style={{
          position: "absolute",
          top: -320 + driftY,
          left: "50%",
          width: 1600,
          height: 980,
          marginLeft: -800 + driftX,
          background: `radial-gradient(ellipse at center, ${glow} 0%, rgba(0,0,0,0) 68%)`,
        }}
      />
      {/* Secondary bottom rim glow on dark scenes */}
      {isDark && (
        <div
          style={{
            position: "absolute",
            bottom: -380,
            right: -120,
            width: 1100,
            height: 760,
            background: `radial-gradient(ellipse at center, rgba(43, 176, 138, 0.07) 0%, rgba(0,0,0,0) 70%)`,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const CaptionBar: React.FC<{
  readonly text: string;
  readonly dark?: boolean;
}> = ({ text, dark = false }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const enter = interpolate(frame, [8, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const exit = interpolate(frame, [durationInFrames - 18, durationInFrames - 4], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 40,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 60,
        opacity: enter * exit,
        translate: `0px ${interpolate(enter, [0, 1], [12, 0])}px`,
      }}
    >
      <div
        style={{
          maxWidth: 1220,
          padding: "13px 28px",
          borderRadius: 999,
          backgroundColor: dark ? "rgba(255, 255, 255, 0.11)" : "rgba(14, 14, 16, 0.86)",
          border: dark ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(255,255,255,0.08)",
          color: "#FFFFFF",
          fontFamily: SANS,
          fontSize: 22,
          fontWeight: 500,
          lineHeight: 1.35,
          letterSpacing: -0.2,
          textAlign: "center",
          boxShadow: "0 16px 38px rgba(0,0,0,0.22)",
        }}
      >
        {text}
      </div>
    </div>
  );
};

export const PillBadge: React.FC<{
  readonly label: string;
  readonly dotColor?: string;
  readonly dark?: boolean;
}> = ({ label, dotColor = COLORS.checkGreen, dark = false }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 10,
      padding: "9px 20px",
      borderRadius: 999,
      backgroundColor: dark ? "rgba(255,255,255,0.07)" : COLORS.surface,
      border: `1px solid ${dark ? COLORS.darkBorder : COLORS.border}`,
      boxShadow: dark ? "none" : "0 4px 12px rgba(0,0,0,0.04)",
      fontSize: 18,
      fontWeight: 600,
      color: dark ? "#E4E4E7" : COLORS.textSecondary,
      letterSpacing: 0.15,
      fontFamily: SANS,
    }}
  >
    <span style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: dotColor }} />
    {label}
  </div>
);
