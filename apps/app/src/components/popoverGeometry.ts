/**
 * Geometry for the day popover: one continuous white shape made of a rounded
 * sheet that flows into a round tab cradling the selected day.
 * Every size is in points, measured from the reference video.
 */

export const TAB_RADIUS = 22.5;
export const DAY_CIRCLE = 33;
export const SHEET_INSET = 16;
export const HEADER_HEIGHT = 49;
export const ROW_HEIGHT = 42.8;
export const MAX_VISIBLE_ROWS = 5;

const SHEET_GAP = 25; // selected day centre to the near edge of the sheet
const SHEET_RADIUS = 20;
const FILLET_RADIUS = 16;
const LIST_PADDING = 15;

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function sheetHeight(itemCount: number): number {
  return HEADER_HEIGHT + LIST_PADDING + ROW_HEIGHT * Math.min(itemCount, MAX_VISIBLE_ROWS);
}

/** Opens upwards like the video, unless that would overflow the card more than opening down. */
export function opensAbove(dayCenterY: number, height: number, cardHeight: number): boolean {
  const overflowTop = Math.max(0, 12 - (dayCenterY - SHEET_GAP - height));
  const overflowBottom = Math.max(0, dayCenterY + SHEET_GAP + height - (cardHeight - 12));
  return overflowTop <= overflowBottom;
}

export interface SheetFrame {
  left: number;
  right: number;
  /** Distance from the day centre to the near and far edges of the sheet. */
  near: number;
  far: number;
  tabRadius: number;
  cornerRadius: number;
}

/** Sheet frame at `t` (0 = collapsed onto the day, 1 = fully open). */
export function sheetFrame(t: number, dayX: number, cardLeft: number, cardWidth: number, height: number): SheetFrame {
  const fullWidth = cardWidth - SHEET_INSET * 2;
  // Height trails width slightly while the sheet grows.
  const v = Math.pow(t, 1.25);
  const center = lerp(dayX, cardLeft + cardWidth / 2, t);
  const width = Math.max(TAB_RADIUS * 2, fullWidth * t);
  const tabRadius = TAB_RADIUS * lerp(0.45, 1, clamp01(t / 0.25));
  // In the outermost columns the tab sits flush with the side of the sheet.
  const left = Math.min(center - width / 2, dayX - tabRadius);
  const right = Math.max(center + width / 2, dayX + tabRadius);
  const near = SHEET_GAP * v;
  return { left, right, near, far: near + height * v, tabRadius, cornerRadius: lerp(8, SHEET_RADIUS, t) };
}

export function sheetPath(frame: SheetFrame, dayX: number, dayY: number, above: boolean): string {
  const { left, right, near, far, tabRadius } = frame;
  const dir = above ? -1 : 1;
  const y = (distance: number) => round(dayY + dir * distance);
  const outer = above ? 1 : 0; // convex corners
  const inner = above ? 0 : 1; // concave fillets
  const tabLeft = dayX - tabRadius;
  const tabRight = dayX + tabRadius;
  const corner = Math.max(0, Math.min(frame.cornerRadius, (far - near) / 2, (right - left) / 2));

  const side = (space: number) => {
    const fillet = Math.max(0, Math.min(FILLET_RADIUS, near, space / 2));
    return { fillet, corner: Math.max(0, Math.min(corner, space - fillet)) };
  };
  const l = side(tabLeft - left);
  const r = side(right - tabRight);
  const arc = (radius: number, sweep: number, x: number, distance: number) =>
    `A${round(radius)} ${round(radius)} 0 0 ${sweep} ${round(x)} ${y(distance)}`;

  return [
    `M${round(left + corner)} ${y(far)}`,
    `L${round(right - corner)} ${y(far)}`,
    arc(corner, outer, right, far - corner),
    `L${round(right)} ${y(near + r.corner)}`,
    arc(r.corner, outer, right - r.corner, near),
    `L${round(tabRight + r.fillet)} ${y(near)}`,
    arc(r.fillet, inner, tabRight, near - r.fillet),
    `L${round(tabRight)} ${y(0)}`,
    arc(tabRadius, outer, tabLeft, 0),
    `L${round(tabLeft)} ${y(near - l.fillet)}`,
    arc(l.fillet, inner, tabLeft - l.fillet, near),
    `L${round(left + l.corner)} ${y(near)}`,
    arc(l.corner, outer, left, near + l.corner),
    `L${round(left)} ${y(far - corner)}`,
    arc(corner, outer, left + corner, far),
    "Z",
  ].join("");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
