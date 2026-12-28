import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, SANS } from "../theme";

type MiniBrand = {
  readonly label: string;
  readonly bg: string;
  readonly fg: string;
};

const BRANDS: Record<string, MiniBrand> = {
  spotify: { label: "S", bg: "#0F0F0F", fg: "#1ED760" },
  claude: { label: "C", bg: "#D97757", fg: "#FFFFFF" },
  netflix: { label: "N", bg: "#141414", fg: "#E50914" },
  notion: { label: "N", bg: "#FFFFFF", fg: "#111111" },
  cursor: { label: "⌘", bg: "#111111", fg: "#FFFFFF" },
  dropbox: { label: "◆", bg: "#0061FF", fg: "#FFFFFF" },
  chatgpt: { label: "✦", bg: "#10A37F", fg: "#FFFFFF" },
  figma: { label: "F", bg: "#1E1E1E", fg: "#FFFFFF" },
  aws: { label: "A", bg: "#232F3E", fg: "#FF9900" },
  cf: { label: "☁", bg: "#F38020", fg: "#FFFFFF" },
};

const MiniIcon: React.FC<{
  readonly brand: MiniBrand;
  readonly size?: number;
  readonly rotate?: number;
  readonly offsetX?: number;
}> = ({ brand, size = 34, rotate = 0, offsetX = 0 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.28),
      backgroundColor: brand.bg,
      color: brand.fg,
      border: brand.bg === "#FFFFFF" ? `1px solid ${COLORS.borderStrong}` : "1px solid rgba(255,255,255,0.16)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: Math.round(size * 0.52),
      fontWeight: 800,
      fontFamily: SANS,
      boxShadow: "0 3px 8px rgba(0,0,0,0.16)",
      transform: `translateX(${offsetX}px) rotate(${rotate}deg)`,
    }}
  >
    {brand.label}
  </div>
);

type DayCell = {
  readonly day: number;
  readonly muted?: boolean;
  readonly today?: boolean;
  readonly paid?: boolean;
  readonly icons?: readonly MiniBrand[];
};

const DEC_2026: readonly DayCell[] = [
  { day: 30, muted: true },
  { day: 1 },
  { day: 2, paid: true, icons: [BRANDS.notion] },
  { day: 3 },
  { day: 4 },
  { day: 5 },
  { day: 6, paid: true, icons: [BRANDS.chatgpt] },
  { day: 7 },
  { day: 8 },
  { day: 9 },
  { day: 10 },
  { day: 11, icons: [BRANDS.figma] },
  { day: 12 },
  { day: 13 },
  { day: 14 },
  { day: 15 },
  { day: 16 },
  { day: 17, paid: true, icons: [BRANDS.spotify, BRANDS.claude, BRANDS.netflix] },
  { day: 18 },
  { day: 19 },
  { day: 20 },
  { day: 21 },
  { day: 22 },
  { day: 23, icons: [BRANDS.cursor] },
  { day: 24 },
  { day: 25 },
  { day: 26, paid: true, icons: [BRANDS.dropbox] },
  { day: 27 },
  { day: 28, today: true },
  { day: 29 },
  { day: 30 },
  { day: 31 },
  { day: 1, muted: true },
  { day: 2, muted: true },
  { day: 3, muted: true },
];

const JAN_2027: readonly DayCell[] = [
  { day: 28, muted: true },
  { day: 29, muted: true },
  { day: 30, muted: true },
  { day: 31, muted: true },
  { day: 1, icons: [BRANDS.notion] },
  { day: 2 },
  { day: 3 },
  { day: 4 },
  { day: 5 },
  { day: 6, icons: [BRANDS.chatgpt, BRANDS.cf] },
  { day: 7 },
  { day: 8 },
  { day: 9 },
  { day: 10 },
  { day: 11 },
  { day: 12 },
  { day: 13 },
  { day: 14, icons: [BRANDS.aws] },
  { day: 15 },
  { day: 16 },
  { day: 17, icons: [BRANDS.spotify, BRANDS.claude, BRANDS.netflix] },
  { day: 18 },
  { day: 19 },
  { day: 20 },
  { day: 21 },
  { day: 22 },
  { day: 23, icons: [BRANDS.cursor] },
  { day: 24 },
  { day: 25 },
  { day: 26, icons: [BRANDS.dropbox] },
  { day: 27 },
  { day: 28 },
  { day: 29 },
  { day: 30 },
  { day: 31 },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CalendarSheet: React.FC<{
  readonly month: string;
  readonly year: string;
  readonly cells: readonly DayCell[];
  readonly highlightDay?: number;
}> = ({ month, year, cells, highlightDay }) => (
  <div
    style={{
      width: 580,
      height: 500,
      borderRadius: 34,
      backgroundColor: "#FFFFFF",
      border: `1px solid ${COLORS.border}`,
      boxShadow: "0 24px 55px rgba(0,0,0,0.09), 0 4px 12px rgba(0,0,0,0.04)",
      padding: "56px 34px 28px",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      boxSizing: "border-box",
      fontFamily: SANS,
    }}
  >
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 20,
          paddingInline: 8,
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 700, color: COLORS.text, letterSpacing: -0.6 }}>
          {month} <span style={{ color: COLORS.textMuted, fontWeight: 500 }}>{year}</span>
        </div>
        <div style={{ fontSize: 18, fontWeight: 600, color: COLORS.textMuted }}>‹ &nbsp; ›</div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          marginBottom: 10,
        }}
      >
        {DAYS.map((d) => (
          <div
            key={d}
            style={{
              textAlign: "center",
              fontSize: 14,
              fontWeight: 600,
              color: COLORS.textMuted,
              paddingBottom: 6,
            }}
          >
            {d}
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          rowGap: 14,
        }}
      >
        {cells.map((cell, i) => {
          const isHighlighted = highlightDay !== undefined && !cell.muted && cell.day === highlightDay;
          return (
            <div
              key={`${cell.day}-${i}`}
              style={{
                height: 54,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              {cell.icons && cell.icons.length > 0 ? (
                <div
                  style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: isHighlighted ? "scale(1.14)" : "scale(1)",
                  }}
                >
                  {cell.icons.length === 1 ? (
                    <MiniIcon brand={cell.icons[0]} size={38} />
                  ) : (
                    <div style={{ position: "relative", width: 52, height: 42 }}>
                      {cell.icons.map((b, idx) => (
                        <div
                          key={idx}
                          style={{
                            position: "absolute",
                            left: 8 + (idx - 1) * 10,
                            top: 2,
                            zIndex: idx + 1,
                          }}
                        >
                          <MiniIcon
                            brand={b}
                            size={34}
                            rotate={(idx - 1) * 11}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <div
                    style={{
                      position: "absolute",
                      right: -10,
                      bottom: -8,
                      padding: "1px 5px",
                      borderRadius: 99,
                      backgroundColor: "#FFFFFF",
                      border: `1px solid ${COLORS.border}`,
                      fontSize: 11,
                      fontWeight: 700,
                      color: cell.paid ? COLORS.checkGreen : COLORS.text,
                      boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
                    }}
                  >
                    {cell.paid ? "✓ " : ""}
                    {cell.day}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 99,
                    backgroundColor: cell.today ? COLORS.todayBg : "transparent",
                    color: cell.today ? "#FFFFFF" : cell.muted ? "#D4D4D8" : COLORS.text,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 19,
                    fontWeight: cell.today ? 700 : 600,
                  }}
                >
                  {cell.day}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

export const SpiralCalendarDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Entrance
  const enter = interpolate(frame, [0, 0.7 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 18, stiffness: 110 }),
  });

  // Popover opens on Dec 17 before flipping
  const popoverProgress = interpolate(frame, [1.2 * fps, 1.7 * fps, 3.6 * fps, 4.0 * fps], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  // Physical flipbook page turn from Dec 2026 -> Jan 2027
  const flipProgress = interpolate(frame, [4.0 * fps, 5.4 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.32, 0, 0.22, 1),
  });

  const turnAngle = flipProgress * -180;
  const isFrontVisible = flipProgress < 0.5;
  const showJanSummary = flipProgress > 0.92;

  const rightMonthOpacity = showJanSummary
    ? interpolate(frame, [5.3 * fps, 5.8 * fps], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 88,
        width: "100%",
        paddingInline: 90,
        opacity: enter,
        scale: interpolate(enter, [0, 1], [0.94, 1], { output: "perceptual-scale" }),
      }}
    >
      {/* Left: Tactile Spiral Calendar */}
      <div style={{ position: "relative", width: 580, height: 520, perspective: 1800 }}>
        {/* Stacked paper edges underneath */}
        <div
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: 22,
            bottom: -10,
            borderRadius: 34,
            backgroundColor: "#EFEFF2",
            border: `1px solid ${COLORS.border}`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 8,
            right: 8,
            top: 14,
            bottom: -2,
            borderRadius: 34,
            backgroundColor: "#F8F8FA",
            border: `1px solid ${COLORS.border}`,
          }}
        />

        {/* Back layer: Jan 2027 */}
        <div style={{ position: "absolute", top: 6, left: 0 }}>
          <CalendarSheet month="January" year="2027" cells={JAN_2027} />
        </div>

        {/* Turning front layer: Dec 2026 */}
        {isFrontVisible && (
          <div
            style={{
              position: "absolute",
              top: 6,
              left: 0,
              transformOrigin: "50% 0%",
              transform: `rotateX(${turnAngle}deg)`,
              backfaceVisibility: "hidden",
              filter: `brightness(${1 - flipProgress * 0.25})`,
            }}
          >
            <CalendarSheet
              month="December"
              year="2026"
              cells={DEC_2026}
              highlightDay={popoverProgress > 0.1 ? 17 : undefined}
            />
          </div>
        )}

        {/* 12 Metallic spiral rings */}
        <div
          style={{
            position: "absolute",
            top: -16,
            left: 42,
            right: 42,
            display: "flex",
            justifyContent: "space-between",
            zIndex: 30,
          }}
        >
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              style={{
                width: 14,
                height: 46,
                borderRadius: 99,
                background:
                  "linear-gradient(90deg, #6B7280 0%, #F4F4F6 38%, #A1A1AA 65%, #3F3F46 100%)",
                boxShadow: "0 4px 8px rgba(0,0,0,0.22)",
              }}
            />
          ))}
        </div>

        {/* Spring-animated floating notched popover on Dec 17 */}
        {popoverProgress > 0.01 && (
          <div
            style={{
              position: "absolute",
              left: 192,
              top: 112,
              width: 256,
              backgroundColor: "#FFFFFF",
              borderRadius: 20,
              border: `1px solid ${COLORS.border}`,
              padding: "16px 18px",
              boxShadow: "0 20px 44px rgba(20,20,40,0.18), 0 2px 6px rgba(0,0,0,0.06)",
              zIndex: 40,
              opacity: popoverProgress,
              transform: `scale(${0.86 + popoverProgress * 0.14}) translateY(${(1 - popoverProgress) * 14}px)`,
              transformOrigin: "50% 100%",
              fontFamily: SANS,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
                paddingBottom: 8,
                borderBottom: `1px solid ${COLORS.border}`,
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 700, color: COLORS.text }}>Dec 17 · Paid</span>
              <span style={{ fontSize: 15, fontWeight: 800, color: COLORS.checkGreen }}>$50.98</span>
            </div>
            {[
              { b: BRANDS.spotify, name: "Spotify Duo", price: "$12.99" },
              { b: BRANDS.claude, name: "Claude Pro", price: "$20.00" },
              { b: BRANDS.netflix, name: "Netflix", price: "$17.99" },
            ].map((item) => (
              <div
                key={item.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingBlock: 5,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <MiniIcon brand={item.b} size={24} />
                  <span style={{ fontSize: 14, fontWeight: 600, color: COLORS.text }}>{item.name}</span>
                </div>
                <span style={{ fontSize: 14, fontWeight: 600, color: COLORS.textSecondary }}>{item.price}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Synced Upcoming summary card (waits until flip settles!) */}
      <div style={{ width: 520, fontFamily: SANS, opacity: rightMonthOpacity }}>
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 1.4,
            color: COLORS.textMuted,
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          Tactile Desk Calendar
        </div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 800,
            color: COLORS.text,
            letterSpacing: -2.2,
            lineHeight: 1.02,
            marginBottom: 20,
          }}
        >
          Every due date,
          <br />
          in one glance.
        </div>

        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 24,
            border: `1px solid ${COLORS.border}`,
            padding: "22px 24px",
            boxShadow: "0 12px 30px rgba(0,0,0,0.05)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: COLORS.text }}>
              {showJanSummary ? "January 2027" : "December 2026"}
            </span>
            <span
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: showJanSummary ? COLORS.text : COLORS.paidGreen,
              }}
            >
              {showJanSummary ? "$132.97 due" : "$142.80 total"}
            </span>
          </div>
          {(showJanSummary
            ? [
                { b: BRANDS.notion, name: "Notion Plus", date: "Jan 1", amt: "$10.00" },
                { b: BRANDS.cf, name: "Cloudflare", date: "Jan 6", amt: "$20.00" },
                { b: BRANDS.aws, name: "AWS Cloud", date: "Jan 14", amt: "$15.00" },
              ]
            : [
                { b: BRANDS.spotify, name: "Spotify Duo", date: "Dec 17", amt: "$12.99" },
                { b: BRANDS.claude, name: "Claude Pro", date: "Dec 17", amt: "$20.00" },
                { b: BRANDS.cursor, name: "Cursor Pro", date: "Dec 23", amt: "$20.00" },
              ]
          ).map((row) => (
            <div
              key={row.name}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBlock: 10,
                borderTop: `1px solid ${COLORS.border}`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <MiniIcon brand={row.b} size={32} />
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: COLORS.text }}>{row.name}</div>
                  <div style={{ fontSize: 13, color: COLORS.textMuted }}>{row.date}</div>
                </div>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: COLORS.text }}>{row.amt}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
