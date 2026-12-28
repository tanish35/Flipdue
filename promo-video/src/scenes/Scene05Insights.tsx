import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, CaptionBar } from "../components/SceneChrome";
import { COLORS, SANS } from "../theme";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const BARS = [118, 124, 152, 129, 134, 168, 122, 141, 136, 179, 148, 143];

const CATEGORIES = [
  { label: "AI & Dev Tools", value: "$60.00", pct: 42, color: "#FAFAFA" },
  { label: "Entertainment", value: "$40.98", pct: 29, color: "#2BB08A" },
  { label: "Cloud & Storage", value: "$22.99", pct: 16, color: "#3B82F6" },
  { label: "Productivity", value: "$18.83", pct: 13, color: "#F38020" },
];

export const Scene05Insights: React.FC<{ readonly caption: string }> = ({ caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = interpolate(frame, [0.35 * fps, 2.2 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const headIn = interpolate(frame, [0, 0.65 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const spendVal = (142.8 * progress).toFixed(2);
  const budgetPct = Math.round(68 * progress);

  const r = 74;
  const C = 2 * Math.PI * r;
  let offsetAcc = 0;

  return (
    <AbsoluteFill style={{ fontFamily: SANS }}>
      <Backdrop mode="dark" accent="orange" />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 1 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "100%",
            maxWidth: 1500,
            paddingInline: 80,
            marginTop: -24,
          }}
        >
          <div
            style={{
              textAlign: "center",
              marginBottom: 38,
              opacity: headIn,
              translate: `0px ${interpolate(headIn, [0, 1], [22, 0])}px`,
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: 2.2,
                color: "#71717A",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              12-Month Cashflow Insights
            </div>
            <div style={{ fontSize: 66, fontWeight: 800, color: COLORS.darkText, letterSpacing: -2.4 }}>
              See every dollar before it leaves.
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.05fr 1fr",
              gap: 28,
              width: "100%",
            }}
          >
            {/* Left glass card */}
            <div
              style={{
                backgroundColor: COLORS.darkSurface,
                borderRadius: 30,
                border: `1px solid ${COLORS.darkBorder}`,
                padding: 36,
                boxShadow: "0 26px 65px rgba(0,0,0,0.45)",
                display: "flex",
                flexDirection: "column",
                gap: 28,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: COLORS.darkMuted, marginBottom: 6 }}>
                    Monthly recurring burn
                  </div>
                  <div
                    style={{
                      fontSize: 62,
                      fontWeight: 800,
                      color: COLORS.darkText,
                      letterSpacing: -2.2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    ${spendVal}
                    <span style={{ fontSize: 24, fontWeight: 500, color: "#71717A" }}>/mo</span>
                  </div>
                  <div
                    style={{
                      display: "inline-block",
                      marginTop: 10,
                      padding: "6px 14px",
                      borderRadius: 99,
                      backgroundColor: "rgba(43, 176, 138, 0.14)",
                      border: "1px solid rgba(43, 176, 138, 0.35)",
                      color: "#5EEAD4",
                      fontSize: 15,
                      fontWeight: 700,
                    }}
                  >
                    $4.76 / day · $19.99 saved paused
                  </div>
                </div>

                <div style={{ position: "relative", width: 138, height: 138 }}>
                  <svg width={138} height={138} viewBox="0 0 138 138">
                    <circle cx={69} cy={69} r={56} stroke="rgba(255,255,255,0.10)" strokeWidth={12} fill="none" />
                    <circle
                      cx={69}
                      cy={69}
                      r={56}
                      stroke={COLORS.checkGreen}
                      strokeWidth={12}
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 56}
                      strokeDashoffset={2 * Math.PI * 56 * (1 - 0.68 * progress)}
                      transform="rotate(-90 69 69)"
                    />
                  </svg>
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <div style={{ fontSize: 27, fontWeight: 800, color: COLORS.darkText }}>{budgetPct}%</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.darkMuted }}>of budget</div>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 36,
                  borderTop: `1px solid ${COLORS.darkBorder}`,
                  paddingTop: 26,
                }}
              >
                <svg width={180} height={180} viewBox="0 0 180 180">
                  {CATEGORIES.map((cat) => {
                    const segLen = (cat.pct / 100) * C * progress;
                    const el = (
                      <circle
                        key={cat.label}
                        cx={90}
                        cy={90}
                        r={r}
                        fill="none"
                        stroke={cat.color}
                        strokeWidth={22}
                        strokeDasharray={`${segLen} ${C}`}
                        strokeDashoffset={-offsetAcc}
                        transform="rotate(-90 90 90)"
                      />
                    );
                    offsetAcc += (cat.pct / 100) * C * progress;
                    return el;
                  })}
                </svg>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
                  {CATEGORIES.map((cat) => (
                    <div key={cat.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: cat.color }} />
                        <span style={{ fontSize: 18, fontWeight: 600, color: "#E4E4E7" }}>{cat.label}</span>
                      </div>
                      <span style={{ fontSize: 18, fontWeight: 700, color: COLORS.darkMuted }}>{cat.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right glass card: 12-Month Spike Forecast */}
            <div
              style={{
                backgroundColor: COLORS.darkSurface,
                borderRadius: 30,
                border: `1px solid ${COLORS.darkBorder}`,
                padding: 36,
                boxShadow: "0 26px 65px rgba(0,0,0,0.45)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: COLORS.darkText }}>12-Month Forecast</div>
                  <div style={{ fontSize: 16, color: COLORS.darkMuted, marginTop: 4 }}>
                    Annual renewal spikes highlighted
                  </div>
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: COLORS.accentOrange }}>Peak: $179 (Oct)</div>
              </div>

              <div
                style={{
                  height: 300,
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  gap: 12,
                  paddingTop: 28,
                }}
              >
                {BARS.map((val, idx) => {
                  const barStart = 0.55 * fps + idx * 3;
                  const barP = interpolate(frame, [barStart, barStart + 0.85 * fps], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.spring({ damping: 16, stiffness: 120 }),
                  });
                  const isSpike = val >= 165;
                  const barHeight = Math.round((val / 190) * 245 * barP);
                  return (
                    <div
                      key={idx}
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          width: "100%",
                          height: barHeight,
                          borderRadius: 10,
                          background: isSpike
                            ? "linear-gradient(180deg, #FB923C 0%, #EA580C 100%)"
                            : "linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.16) 100%)",
                          boxShadow: isSpike ? "0 0 22px rgba(243, 128, 32, 0.35)" : "none",
                        }}
                      />
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: isSpike ? COLORS.accentOrange : "#71717A",
                        }}
                      >
                        {MONTHS[idx]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <CaptionBar text={caption} dark />
    </AbsoluteFill>
  );
};
