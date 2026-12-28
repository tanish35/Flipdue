/**
 * Paper physics for turning a page of the wall calendar.
 *
 * The page is a chain of thin strips hinged at the binding. Each strip has its
 * own angle, and the free edge leads the hinge, so the sheet curls as it is
 * lifted, arches over the rings and drops behind the pad.
 */

export const STRIP_COUNT = 24;

const PERSPECTIVE = 1900;
const LEAD = 0.34;
const FULL_TURN = Math.PI * 2;

export interface StripPose {
  /** Column-major 4x4 matrix, applied around the strip's top left corner. */
  matrix: number[];
  /** Whether the printed side faces the viewer. */
  front: boolean;
  /** Whether the strip is on the viewer's side of the pad. */
  over: boolean;
  depth: number;
  /** 0 (lit) to 1 (edge on to the light). */
  shade: number;
}

function smooth(value: number): number {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}

/** Poses for every strip at `t`: 0 = lying on the pad, 1 = hanging behind it. */
export function pageStrips(t: number, width: number, height: number): StripPose[] {
  const strip = height / STRIP_COUNT;
  const cx = width / 2;
  const cy = height * 0.35;
  const poses: StripPose[] = [];
  let y = 0;
  let z = 0;

  for (let i = 0; i < STRIP_COUNT; i += 1) {
    const u = (i + 0.5) / STRIP_COUNT;
    const angle = FULL_TURN * smooth(t * (1 + LEAD) - LEAD * (1 - u));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const w = 1 - z / PERSPECTIVE;
    const dw = -sin / PERSPECTIVE;

    const matrix = [
      1, 0, 0, 0,
      cx * dw, cos + cy * dw, 0, dw,
      0, 0, 1, 0,
      cx * (w - 1), y + cy * (w - 1), 0, w,
    ];

    const nextY = y + strip * cos;
    const nextZ = z + strip * sin;
    const project = (py: number, pz: number) => cy + (py - cy) / (1 - pz / PERSPECTIVE);
    const depth = (z + nextZ) / 2;

    poses.push({
      matrix,
      front: project(nextY, nextZ) >= project(y, z),
      over: depth > 0.01 || angle < Math.PI / 2,
      depth,
      shade: (1 - Math.abs(cos)) * 0.75 + (cos < 0 ? 0.25 : 0),
    });
    y = nextY;
    z = nextZ;
  }
  return poses;
}
