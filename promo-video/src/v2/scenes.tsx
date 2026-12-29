import React from "react";
import { AbsoluteFill, Easing, Img, staticFile } from "remotion";
import { BRANDS, Brand, Burst, Eyes, Icon, Phone, Pop, Stage, Tag, Words, usePop, useSeconds, useTween } from "./kit";

const row: React.CSSProperties = { display: "flex", alignItems: "center" };
const card: React.CSSProperties = { borderRadius: 28, background: "#fff", color: "#101014" };

const ALERTS: Array<[Brand, string]> = [
  ["Netflix", "₹649"],
  ["Gym", "₹1,499"],
  ["Spotify", "₹139"],
  ["Canva", "₹499"],
  ["Hotstar", "₹299"],
  ["ChatGPT", "₹1,999"],
  ["YouTube", "₹149"],
];

const Alert: React.FC<{ brand: Brand; price: string }> = ({ brand, price }) => (
  <div style={{ ...card, ...row, gap: 22, width: 640, padding: "22px 28px", boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }}>
    <Icon name={brand} size={76} />
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 30, fontWeight: 800 }}>{price} debited</div>
      <div style={{ fontSize: 24, fontWeight: 600, color: "#6B7280" }}>{brand} · auto-renewed</div>
    </div>
    <div style={{ fontSize: 22, color: "#9CA3AF", fontWeight: 600 }}>now</div>
  </div>
);

const alertAt = (i: number) => 0.35 + i * 0.52;

export const Hook: React.FC = () => {
  const t = useSeconds();
  const hits = ALERTS.filter((_, i) => t >= alertAt(i)).length;
  const spent = [0, 649, 2148, 2287, 2786, 3085, 5084, 5233][hits];
  const last = hits ? t - alertAt(hits - 1) : 1;
  const shake = Math.max(0, 1 - last / 0.22) * 9;
  return (
    <Stage bg="radial-gradient(circle at 75% 40%, #3b0d14 0%, #0b0709 65%)">
      <AbsoluteFill style={{ translate: `${Math.sin(t * 90) * shake}px ${Math.cos(t * 77) * shake}px` }}>
        <div style={{ position: "absolute", left: 120, top: 200, width: 900 }}>
          <Words text="Quick question." at={0.1} size={76} color="#FCA5A5" />
          <Words
            text="What did you pay for stuff you forgot?"
            at={1.3}
            size={100}
            accent="forgot?"
            accentColor="#F87171"
            style={{ marginTop: 24 }}
          />
          <Pop at={0.4} style={{ marginTop: 60 }}>
            <div style={{ fontSize: 30, color: "#A1A1AA", fontWeight: 600 }}>Gone this month</div>
            <div style={{ fontSize: 130, fontWeight: 800, color: "#F87171", fontVariantNumeric: "tabular-nums" }}>
              −₹{spent!.toLocaleString("en-IN")}
            </div>
          </Pop>
        </div>
        {ALERTS.map(([brand, price], i) => (
          <Pop
            key={brand}
            at={alertAt(i)}
            y={-500}
            from={0.9}
            style={{ position: "absolute", left: 1140 + (i % 2 ? 46 : -20), top: 790 - i * 114, rotate: `${i % 2 ? 3 : -3}deg` }}
          >
            <Alert brand={brand} price={price} />
          </Pop>
        ))}
      </AbsoluteFill>
    </Stage>
  );
};

/** The logo lands on "Meet Flipdue". */
export const LOGO_AT = 2.3;

export const Reveal: React.FC = () => {
  const t = useSeconds();
  const sweep = useTween(LOGO_AT - 0.35, LOGO_AT, Easing.in(Easing.cubic));
  const landed = t >= LOGO_AT;
  const flash = useTween(LOGO_AT, LOGO_AT + 0.4);
  return (
    <Stage bg={landed ? "#F7F5EF" : "#0b0709"} color={landed ? "#101014" : "#fff"}>
      {!landed ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", translate: `0px ${-sweep * 1100}px` }}>
          <Pop at={0.15}>
            <Eyes size={120} look={t < 1.1 ? -0.9 : 0.9} lid={0.42} />
          </Pop>
          <Words text="Yeah. Thought so." at={0.45} size={120} align="center" style={{ marginTop: 60 }} />
        </AbsoluteFill>
      ) : (
        <>
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <Pop at={LOGO_AT} from={2.6} y={0}>
              <Img src={staticFile("v2/logo.png")} style={{ width: 300, height: 300 }} />
            </Pop>
            <Words text="Flipdue" at={LOGO_AT + 0.12} size={210} align="center" />
            <Pop at={LOGO_AT + 0.45} style={{ marginTop: 34 }}>
              <div style={{ fontSize: 46, fontWeight: 600, color: "#57534E" }}>Every renewal, before it hits.</div>
            </Pop>
          </AbsoluteFill>
          <Burst at={LOGO_AT} x={960} y={380} />
          <AbsoluteFill style={{ background: "#fff", opacity: 1 - flash }} />
        </>
      )}
    </Stage>
  );
};

const AUTOPAY: Array<[Brand, string, string]> = [
  ["Netflix", "₹649", "12 Jan"],
  ["Spotify", "₹139", "3 Jan"],
  ["YouTube", "₹149", "18 Jan"],
  ["Hotstar", "₹299", "9 Jan"],
];

const Line: React.FC<{ brand: Brand; price: string; sub: string; dark?: boolean }> = ({ brand, price, sub, dark }) => (
  <div style={{ ...row, gap: 18, padding: "18px 24px", color: dark ? "#fff" : "#101014" }}>
    <Icon name={brand} size={66} />
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 27, fontWeight: 700 }}>{brand}</div>
      <div style={{ fontSize: 20, opacity: 0.6, fontWeight: 600 }}>{sub}</div>
    </div>
    <div style={{ fontSize: 27, fontWeight: 800 }}>{price}</div>
  </div>
);

export const Screenshot: React.FC = () => {
  const t = useSeconds();
  const flash = useTween(0.9, 1.25);
  const sheet = usePop(1.55, 16);
  const tapped = t > 2.45;
  const fly = 2.85;
  return (
    <Stage bg="linear-gradient(135deg, #5B21B6, #7C3AED 55%, #A855F7)">
      <div style={{ position: "absolute", left: 120, top: 130, width: 1000 }}>
        <Tag at={0.1}>On Android</Tag>
        <Words text="Screenshot." at={0.3} size={130} style={{ marginTop: 30 }} />
        <Words text="Share." at={1.6} size={130} />
        <Words text="Boom." at={fly} size={130} color="#FDE047" />
        <div style={{ ...row, gap: 20, marginTop: 44 }}>
          <Tag at={4.6} bg="#fff" color="#5B21B6">✕ No typing</Tag>
          <Tag at={5.3} bg="#fff" color="#5B21B6">✕ No bank login</Tag>
        </div>
      </div>
      <Pop at={0.15} y={300} from={0.9} style={{ position: "absolute", left: 1270, top: 70 }}>
        <Phone style={{ position: "relative", rotate: "3deg" }} bg={t < fly ? "#F4F4F5" : "#0E0E11"}>
          {t < fly ? (
            <div style={{ paddingTop: 80 }}>
              <div style={{ fontSize: 40, fontWeight: 800, color: "#101014", padding: "0 24px 14px" }}>AutoPay</div>
              {AUTOPAY.map(([b, p, d]) => (
                <Line key={b} brand={b} price={p} sub={`Next on ${d}`} />
              ))}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 330,
                  translate: `0px ${(1 - sheet) * 340}px`,
                  background: "#fff",
                  borderRadius: "40px 40px 0 0",
                  boxShadow: "0 -20px 60px rgba(0,0,0,0.25)",
                  color: "#101014",
                  padding: 34,
                }}
              >
                <div style={{ fontSize: 28, fontWeight: 800 }}>Share screenshot</div>
                <div style={{ ...row, justifyContent: "space-around", marginTop: 40 }}>
                  {["#94A3B8", "#CBD5E1"].map((c) => (
                    <div key={c} style={{ width: 92, height: 92, borderRadius: 46, background: c }} />
                  ))}
                  <div style={{ textAlign: "center", scale: String(tapped ? 1.22 : 1) }}>
                    <Img
                      src={staticFile("v2/logo.png")}
                      style={{ width: 108, height: 108, borderRadius: 30, boxShadow: tapped ? "0 0 0 12px #C4B5FD" : "none" }}
                    />
                    <div style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>Flipdue</div>
                  </div>
                </div>
              </div>
              <AbsoluteFill style={{ background: "#fff", opacity: t > 0.9 ? 1 - flash : 0 }} />
            </div>
          ) : (
            <div style={{ paddingTop: 90, color: "#fff" }}>
              <Pop at={fly}>
                <div style={{ fontSize: 40, fontWeight: 800, padding: "0 24px 24px" }}>Added 4 ✓</div>
              </Pop>
              {AUTOPAY.map(([b, p, d], i) => (
                <Pop key={b} at={fly + 0.15 + i * 0.2} y={0} from={0.4} style={{ translate: undefined }}>
                  <div style={{ margin: "0 18px 14px", borderRadius: 26, background: "#1C1C22" }}>
                    <Line brand={b} price={p} sub={`Renews ${d}`} dark />
                  </div>
                </Pop>
              ))}
            </div>
          )}
        </Phone>
      </Pop>
      <Burst at={fly + 0.1} x={1510} y={420} />
    </Stage>
  );
};

const GRID: Brand[] = ["Netflix", "Spotify", "Canva", "Hotstar", "ChatGPT", "YouTube", "Prime", "Gym"];

export const Apps: React.FC = () => {
  const t = useSeconds();
  const scan = useTween(0.3, 1.8, Easing.inOut(Easing.quad));
  const picked = (b: Brand) => (b === "Netflix" && t > 2.9) || (b === "Spotify" && t > 3.25);
  return (
    <Stage bg="linear-gradient(135deg, #A7F3D0, #34D399)" color="#052E21">
      <Pop at={0} y={200} from={0.95} style={{ position: "absolute", left: 180, top: 70 }}>
        <Phone style={{ position: "relative", rotate: "-4deg" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 46, padding: "120px 40px" }}>
            {GRID.slice(0, 6).map((b, i) => (
              <Pop key={b} at={0.3 + i * 0.22} from={0.5}>
                <div style={{ position: "relative" }}>
                  <Icon name={b} size={160} />
                  {picked(b) ? (
                    <div
                      style={{
                        position: "absolute",
                        right: -16,
                        top: -16,
                        width: 62,
                        height: 62,
                        borderRadius: 31,
                        background: "#10B981",
                        color: "#fff",
                        fontSize: 40,
                        fontWeight: 800,
                        textAlign: "center",
                        lineHeight: "62px",
                        border: "6px solid #0E0E11",
                      }}
                    >
                      ✓
                    </div>
                  ) : null}
                </div>
                <div style={{ color: "#fff", fontSize: 22, fontWeight: 600, textAlign: "center", marginTop: 8 }}>{b}</div>
              </Pop>
            ))}
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 60 + scan * 760,
              height: 6,
              background: "#34D399",
              boxShadow: "0 0 50px 24px rgba(52,211,153,0.55)",
              opacity: scan < 1 ? 1 : 0,
            }}
          />
        </Phone>
      </Pop>
      <div style={{ position: "absolute", left: 850, top: 250, width: 950 }}>
        <Tag at={0.1} bg="#052E21">On Android</Tag>
        <Words text="It spots your apps." at={0.35} size={110} style={{ marginTop: 34 }} />
        <Pop at={2.1} style={{ marginTop: 60, transformOrigin: "left bottom" }}>
          <div style={{ ...card, display: "inline-block", padding: "34px 52px", borderBottomLeftRadius: 4, fontSize: 62, fontWeight: 800, boxShadow: "0 30px 70px rgba(5,46,33,0.25)" }}>
            “Paying for this one?”
          </div>
        </Pop>
      </div>
    </Stage>
  );
};

const DATES: Record<number, Brand> = { 3: "Spotify", 9: "Hotstar", 12: "Netflix", 18: "YouTube", 22: "Canva", 27: "ChatGPT" };

const Month: React.FC<{ name: string; days?: number; shift?: number }> = ({ name, days = 31, shift = 0 }) => (
  <div style={{ padding: "90px 40px 30px", color: "#101014" }}>
    <div style={{ fontSize: 50, fontWeight: 800, marginBottom: 22 }}>{name}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: 14 }}>
      {Array.from({ length: days }, (_, i) => {
        const brand = DATES[((i + shift) % 31) + 1];
        return (
          <div key={i} style={{ height: 96, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 700 }}>
            {brand ? <Icon name={brand} size={80} /> : i + 1}
          </div>
        );
      })}
    </div>
  </div>
);

export const Calendar: React.FC = () => {
  const flip1 = useTween(1.2, 1.85, Easing.inOut(Easing.cubic));
  const flip2 = useTween(2.55, 3.2, Easing.inOut(Easing.cubic));
  const page = (angle: number): React.CSSProperties => ({
    position: "absolute",
    inset: 0,
    background: "#fff",
    borderRadius: 40,
    transformOrigin: "top center",
    transform: `rotateX(${angle * 110}deg)`,
    opacity: angle > 0.92 ? 0 : 1,
    boxShadow: "0 30px 60px rgba(0,0,0,0.16)",
  });
  return (
    <Stage bg="#F3E9D7" color="#1C1917">
      <div style={{ position: "absolute", left: 120, top: 300, width: 800 }}>
        <Words text="A calendar you’ll actually want to flip." at={0.15} size={112} accent="flip." accentColor="#EA580C" />
      </div>
      <Pop at={0} y={120} from={0.92} style={{ position: "absolute", left: 1000, top: 150, perspective: 1800 }}>
        <div style={{ position: "relative", width: 800, height: 780 }}>
          <div style={{ ...page(0) }}>
            <Month name="March" shift={11} />
          </div>
          <div style={page(flip2)}>
            <Month name="February" days={28} shift={4} />
          </div>
          <div style={page(flip1)}>
            <Month name="January" />
          </div>
          {Array.from({ length: 9 }, (_, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                top: -34,
                left: 56 + i * 85,
                width: 22,
                height: 84,
                borderRadius: 12,
                background: "linear-gradient(90deg, #71717A, #F4F4F5, #71717A)",
              }}
            />
          ))}
        </div>
      </Pop>
    </Stage>
  );
};

export const Trial: React.FC = () => {
  const t = useSeconds();
  const days = t < 0.7 ? 3 : t < 1.2 ? 2 : 1;
  const tap = Math.sin(Math.max(0, Math.min(1, (t - 1.45) / 0.55)) * Math.PI * 2);
  const cancelled = t > 2.85;
  return (
    <Stage bg={cancelled ? "#059669" : "linear-gradient(135deg, #EA580C, #F97316 55%, #FB923C)"}>
      <div style={{ position: "absolute", left: 120, top: 150, width: 760 }}>
        <Words text="Free trial?" at={0.1} size={140} />
        <Pop at={0.3} style={{ marginTop: 30 }}>
          <div style={{ fontSize: 420, lineHeight: 1, fontWeight: 800, letterSpacing: -20 }}>{cancelled ? "✓" : days}</div>
          <div style={{ fontSize: 48, fontWeight: 700 }}>{cancelled ? "₹499 stays yours" : `day${days > 1 ? "s" : ""} left`}</div>
        </Pop>
      </div>
      <Pop at={1.45} y={-200} style={{ position: "absolute", left: 960, top: 330, translate: `0px ${tap * 16}px` }}>
        <div style={{ ...card, width: 830, padding: 44, rotate: `${tap * 1.6}deg`, boxShadow: "0 50px 100px rgba(0,0,0,0.3)" }}>
          <div style={{ ...row, gap: 28 }}>
            <Icon name="Canva" size={120} />
            <div>
              <div style={{ fontSize: 46, fontWeight: 800 }}>Canva trial ends tomorrow</div>
              <div style={{ fontSize: 34, color: "#6B7280", fontWeight: 600 }}>₹499 will be charged</div>
            </div>
          </div>
          <div style={{ ...row, gap: 22, marginTop: 40 }}>
            <div
              style={{
                flex: 1,
                textAlign: "center",
                padding: "28px 0",
                borderRadius: 999,
                background: cancelled ? "#059669" : "#101014",
                color: "#fff",
                fontSize: 36,
                fontWeight: 800,
                scale: String(t > 2.7 && !cancelled ? 0.93 : 1),
              }}
            >
              {cancelled ? "Cancelled ✓" : "Cancel it"}
            </div>
            <div style={{ padding: "28px 56px", borderRadius: 999, background: "#F4F4F5", fontSize: 36, fontWeight: 800 }}>Keep</div>
          </div>
        </div>
      </Pop>
      <Pop at={2.55} y={260} from={1} style={{ position: "absolute", left: 1190, top: 690 }}>
        <div style={{ fontSize: 170, rotate: "-20deg", opacity: t > 3.1 ? 0 : 1 }}>👆</div>
      </Pop>
      <Burst at={2.85} x={1370} y={560} />
    </Stage>
  );
};

const Web: React.FC<{ at: number; style: React.CSSProperties }> = ({ at, style }) => {
  const grow = useTween(at, at + 1.2);
  return (
    <svg width="220" height="220" viewBox="0 0 100 100" style={{ position: "absolute", opacity: grow * 0.9, scale: String(grow), ...style }}>
      {[0, 22, 45, 68, 90].map((a) => (
        <line key={a} x1="0" y1="0" x2={100 * Math.cos((a * Math.PI) / 180)} y2={100 * Math.sin((a * Math.PI) / 180)} stroke="#E2E8F0" strokeWidth="1" />
      ))}
      {[28, 52, 76].map((r) => (
        <path key={r} d={`M ${r} 0 Q ${r * 0.62} ${r * 0.62} 0 ${r}`} fill="none" stroke="#E2E8F0" strokeWidth="1" />
      ))}
    </svg>
  );
};

/** When the narrator drops to a whisper. */
const WHISPER = 4.35;

export const Unused: React.FC = () => {
  const t = useSeconds();
  const count = Math.round(useTween(0.3, 1.9) * 40);
  const look = t < 2.4 ? -0.2 : t < WHISPER ? 1 : -1;
  const lid = t > WHISPER ? 0.55 : t > 2.6 ? 0.12 : 0;
  const zoom = useTween(WHISPER, WHISPER + 0.35);
  return (
    <Stage bg="radial-gradient(circle at 30% 40%, #334155, #0F172A 70%)">
      <div style={{ position: "absolute", left: 230, top: 280 }}>
        <Pop at={0.1}>
          <div style={{ position: "relative", width: 420, height: 420 }}>
            <Icon name="Netflix" size={420} style={{ filter: "grayscale(0.75) brightness(0.8)" }} />
            <Web at={0.8} style={{ left: -10, top: -10 }} />
            <Web at={1.4} style={{ right: -10, top: -10, rotate: "90deg" }} />
            {Array.from({ length: 26 }, (_, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: (i * 73) % 400,
                  top: ((i * 131) % 380) + Math.sin(t * 1.4 + i) * 14,
                  width: 7,
                  height: 7,
                  borderRadius: 9,
                  background: "#CBD5E1",
                  opacity: 0.55,
                }}
              />
            ))}
          </div>
        </Pop>
      </div>
      <div style={{ position: "absolute", left: 860, top: 180, width: 940 }}>
        <Tag at={0.1}>On Android</Tag>
        <Pop at={0.3} style={{ marginTop: 24, ...row, gap: 30, alignItems: "baseline" }}>
          <div style={{ fontSize: 300, fontWeight: 800, lineHeight: 1, color: "#FBBF24", fontVariantNumeric: "tabular-nums" }}>{count}</div>
          <div style={{ fontSize: 56, fontWeight: 700 }}>days unopened</div>
        </Pop>
        <Words text="We’re not judging." at={2.7} size={96} style={{ marginTop: 16 }} />
        <Words text="Okay, a little." at={WHISPER + 0.05} size={66} color="#94A3B8" style={{ marginTop: 14 }} />
        <div style={{ ...row, gap: 22, marginTop: 50 }}>
          <Tag at={4.9} bg="#fff" color="#0F172A">Remind me to cancel</Tag>
          <Tag at={5.1}>Keep it</Tag>
        </div>
      </div>
      <Pop at={1.7} style={{ position: "absolute", left: 320, top: 750, scale: String(1 + zoom * 0.2) }}>
        <Eyes size={100} look={look} lid={lid} />
      </Pop>
    </Stage>
  );
};

/** A decorative code, deliberately not scannable. */
const Code: React.FC = () => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(15, 24px)" }}>
    {Array.from({ length: 225 }, (_, i) => {
      const x = i % 15;
      const y = Math.floor(i / 15);
      const corner = (cx: number, cy: number) => x >= cx && x < cx + 5 && y >= cy && y < cy + 5;
      const ring = (cx: number, cy: number) => x === cx || x === cx + 4 || y === cy || y === cy + 4 || (x === cx + 2 && y === cy + 2);
      const eye = ([[0, 0], [10, 0], [0, 10]] as const).find(([cx, cy]) => corner(cx, cy));
      const on = eye ? ring(eye[0], eye[1]) : (x * 7 + y * 13 + x * y) % 5 < 2;
      return <div key={i} style={{ width: 24, height: 24, background: on ? "#101014" : "transparent" }} />;
    })}
  </div>
);

export const Split: React.FC = () => {
  const mates: Array<[string, string, number]> = [
    ["A", "#F59E0B", 1.9],
    ["R", "#3B82F6", 2.45],
    ["M", "#EC4899", 3.0],
  ];
  const t = useSeconds();
  return (
    <Stage bg="linear-gradient(135deg, #1D4ED8, #2563EB 50%, #0EA5E9)">
      <div style={{ position: "absolute", left: 120, top: 190, width: 900 }}>
        <Words text="Splitting with flatmates?" at={0.1} size={108} />
        <Words text="They get a QR. You get your money." at={1.7} size={66} color="#BAE6FD" style={{ marginTop: 40 }} />
      </div>
      <Pop at={0.5} style={{ position: "absolute", left: 1120, top: 110 }}>
        <div style={{ ...card, padding: 40, textAlign: "center", rotate: "3deg", boxShadow: "0 50px 100px rgba(0,0,0,0.3)" }}>
          <Code />
          <div style={{ fontSize: 36, fontWeight: 800, marginTop: 22 }}>Pay ₹162 · Netflix</div>
        </div>
      </Pop>
      {mates.map(([name, color, at], i) => (
        <Pop key={name} at={1.0 + i * 0.15} style={{ position: "absolute", left: 1040 + i * 250, top: 730 }}>
          <div style={{ width: 150, height: 150, borderRadius: 80, background: color, border: "8px solid #fff", fontSize: 70, fontWeight: 800, textAlign: "center", lineHeight: "134px" }}>
            {name}
          </div>
          {t > at ? (
            <Pop at={at} from={2.4} y={0} style={{ marginTop: -26, marginLeft: -6 }}>
              <div style={{ background: "#16A34A", borderRadius: 16, padding: "10px 0", fontSize: 40, fontWeight: 800, width: 170, textAlign: "center", rotate: "-8deg", border: "5px solid #fff" }}>
                PAID ✓
              </div>
            </Pop>
          ) : null}
        </Pop>
      ))}
    </Stage>
  );
};

export const Cta: React.FC = () => {
  const t = useSeconds();
  return (
    <Stage bg="radial-gradient(circle at 50% 35%, #10392e, #09090B 70%)">
      {(Object.keys(BRANDS) as Brand[]).map((b, i) => (
        <Pop
          key={b}
          at={0.2 + i * 0.07}
          style={{
            position: "absolute",
            left: [120, 1680, 260, 1540, 90, 1720, 330, 1470][i],
            top: [130, 160, 440, 450, 760, 740, 900, 890][i]! + Math.sin(t * 2 + i) * 14,
            opacity: 0.5,
            rotate: `${i % 2 ? 9 : -9}deg`,
          }}
        >
          <Icon name={b} size={110} />
        </Pop>
      ))}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ ...row, gap: 36 }}>
          <Pop at={0.1}>
            <Img src={staticFile("v2/logo.png")} style={{ width: 190, height: 190 }} />
          </Pop>
          <Words text="Flipdue" at={0.15} size={170} />
        </div>
        <Words text="Keep the good stuff." at={1.2} size={70} align="center" style={{ marginTop: 40 }} />
        <Words text="Drop the regrets." at={2.4} size={70} align="center" color="#34D399" />
        <Pop at={3.7} style={{ marginTop: 56 }}>
          <div style={{ background: "#fff", color: "#09090B", borderRadius: 999, padding: "30px 80px", fontSize: 72, fontWeight: 800, scale: String(1 + Math.sin(t * 5) * 0.018) }}>
            flipdue.xyz
          </div>
        </Pop>
        <Pop at={4.4} style={{ marginTop: 36, fontSize: 32, color: "#A1A1AA", fontWeight: 600 }}>
          Free &amp; open source · Web · Android · Mac
        </Pop>
      </AbsoluteFill>
      <Burst at={3.75} x={960} y={780} />
    </Stage>
  );
};
