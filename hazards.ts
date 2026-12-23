import { course, track } from "./courses";

type Kind = "taiko" | "daruma" | "barrier" | "torii" | "tong" | "angin" | "palu" | "api" | "laser" | "licin";
export type Obstacle = {
  kind: Kind;
  s: number;
  // Body contact, excluding wingtips. Includes a small allowance for the rider.
  hit: number;
  lanes: readonly number[];
  amplitude: number;
  rate: number;
  phase: number;
};

// Keep a generous gap before gifts, jumps, landing areas and turbo pads.
// Every group has one or two broad escape routes. The warm-up pair leaves
// the centre free. Later laps move the danger into previously safe lanes.
type Row = [number, Kind, number[], number[], number[]];
const sakura: Row[] = [
  [105, "daruma", [-4.8, 4.8], [-1.85], [1.8]],
  [200, "torii", [-3.9, 3.9], [-3.9, 3.9], [-3.9, 3.9]],
  [274, "barrier", [-4.3], [3.9], [0]],
  [330, "palu", [0], [-1.4], [1.4]],
  [470, "tong", [2.2], [-2.2], [0.8]],
  [600, "taiko", [0], [-3.9, 3.9], [-1]],
  [760, "api", [-2.2], [2.2], [0]],
  [810, "daruma", [-3.9, 3.9], [1.7], [-2.2, 3.9]],
  [960, "angin", [0], [1.2], [-1.2]],
  [1108, "barrier", [3.9], [0], [-4.4]],
  [1255, "laser", [-3.9, 3.9], [-3.9, 3.9], [0]],
  [1314, "taiko", [-3.8, 3.8], [-1], [1.15]],
  [1465, "licin", [0], [-2], [2]],
];
const senja: Row[] = [
  [222, "barrier", [4.2], [-4.2], [0]],
  [405, "taiko", [0], [-3.6, 3.6], [1.4]],
  [605, "tong", [-3.6, 3.6], [-1.8], [1.7]],
  [760, "palu", [0], [1.6], [-1.6]],
  [963, "taiko", [1.4], [-1.1], [-3.8, 3.8]],
  [1040, "angin", [0.8], [-0.8], [0]],
  [1185, "daruma", [-1.55], [1.55], [-3.5, 3.5]],
  [1570, "torii", [-3.9, 3.9], [-3.9, 3.9], [-3.9, 3.9]],
  [1852, "taiko", [-4, 4], [1.6], [-1.8]],
  [1980, "api", [2.4], [-2.4], [0.6]],
  [2154, "angin", [0], [-1.4], [1.4]],
  [2250, "laser", [-3.9, 3.9], [0], [-3.9, 3.9]],
];

const neon: Row[] = [
  [200, "torii", [-3.9, 3.9], [-3.9, 3.9], [-3.9, 3.9]],
  [300, "tong", [-2.2], [2.2], [0]],
  [520, "angin", [0], [1.4], [-1.4]],
  [610, "licin", [-1], [1.8], [-2.2]],
  [700, "taiko", [0], [-3.9, 3.9], [-1]],
  [790, "palu", [0], [-1.8], [1.8]],
  [880, "daruma", [-3.9, 3.9], [1.7], [-2.2, 3.9]],
  [1040, "tong", [3.4], [-3.4], [1.2]],
  [1240, "laser", [-3.9, 3.9], [0], [-3.9, 3.9]],
  [1330, "api", [-2.6], [2.6], [0]],
  [1420, "angin", [-1], [1], [0]],
  [1520, "barrier", [3.9], [-3.9], [0]],
];
const snow: Row[] = [
  [260, "tong", [2.4], [-2.4], [0.6]],
  [480, "torii", [-3.9, 3.9], [-3.9, 3.9], [-3.9, 3.9]],
  [660, "licin", [-1.6], [1.6], [0]],
  [900, "daruma", [-3.6, 3.6], [1.8], [-1.8]],
  [1140, "taiko", [1.2], [-1.2], [-3.8, 3.8]],
  [1380, "api", [-2.4], [2.4], [0]],
  [1620, "barrier", [4.15], [0], [-4.15]],
  [1900, "angin", [1], [-1], [0]],
  [2030, "licin", [0], [2.2], [-2.2]],
  [2160, "laser", [-3.9, 3.9], [0], [-3.9, 3.9]],
  [2330, "palu", [0], [1.5], [-1.5]],
];
const fuji: Row[] = [
  [120, "torii", [-3.9, 3.9], [-3.9, 3.9], [-3.9, 3.9]],
  [230, "daruma", [-3.6, 3.6], [-1.7], [1.7]],
  [365, "api", [-2.2], [2.2], [0]],
  [680, "licin", [-1.5], [1.5], [0]],
  [845, "taiko", [0], [-3.6, 3.6], [1.2]],
  [1045, "tong", [2.4], [-2.4], [0.5]],
  [1190, "palu", [0], [-1.6], [1.6]],
  [1330, "angin", [1.1], [-1.1], [0]],
  [1495, "torii", [-3.9, 3.9], [-3.9, 3.9], [-3.9, 3.9]],
  [1585, "laser", [-3.9, 3.9], [0], [-3.9, 3.9]],
  [1815, "barrier", [4.0], [-4.0], [0]],
];
const layouts = [sakura, senja, neon, snow, fuji].map((rows) =>
  [0, 1, 2].map((lap) =>
    rows.map(([s, kind, ...sets], i): Obstacle => {
      const lanes = sets[lap],
        pair = lanes.length === 2;
      const staticKind =
        kind === "barrier" ||
        kind === "torii" ||
        kind === "licin" ||
        (kind === "laser" && (pair || lap === 0));
      return {
        s,
        kind,
        lanes,
        hit: kind === "barrier" ? 2.7 : kind === "taiko" ? 1.8 : kind === "torii" ? 1.45 : kind === "angin" ? 2.2 : kind === "palu" ? 2.15 : kind === "api" ? 1.9 : kind === "laser" ? 1.85 : kind === "licin" ? 2.5 : 1.75,
        amplitude: staticKind
          ? 0
          : pair
            ? 0.46 + lap * 0.12
            : (kind === "taiko"
                ? 2.3
                : kind === "angin"
                  ? 2.6
                  : kind === "palu"
                    ? 3.4
                    : kind === "api"
                      ? 3.0
                      : kind === "laser"
                        ? 1.6
                        : kind === "tong"
                          ? 1.7
                          : 1.3) +
              lap * 0.3,
        rate: staticKind
          ? 0
          : (kind === "taiko"
              ? 1.27
              : kind === "angin"
                ? 2.1
                : kind === "palu"
                  ? 2.4
                  : kind === "api"
                    ? 3.0
                    : kind === "laser"
                      ? 1.65
                      : 1.72) +
            lap * 0.11,
        phase: i * 1.78 + lap * 2.35,
      };
    }),
  ),
);

export function obstacles(lap: number) {
  return layouts[course][Math.min(2, Math.max(0, lap))];
}
export function center(h: Obstacle, lane: number, time: number) {
  return lane + h.amplitude * Math.sin(h.rate * time + h.phase);
}

type Position = { d: number; x: number; v: number; shield: number };
type Rider = Position & {
  i: number;
  air: number;
  dx: number;
  impact: number;
  drift: number;
  driftTurn: number;
  turbo: number;
  contactDelay: number;
  immune: number;
  slip: number;
  slow: number;
};

// Compare the swept path against the exact crossing time of the obstacle.
// Testing a forward crossing only guarantees a single collision even if
// braking to a stop on the line. The same rules apply to the AI.
export function resolveHazard(
  a: Rider,
  oldX: number,
  move: number,
  now: number,
) {
  if (move <= 0 || a.air > 1.85) return;
  const lap = Math.floor(a.d / track.length),
    p = a.d - lap * track.length;
  for (const h of obstacles(lap)) {
    if (h.s <= p) continue;
    if (h.s > p + move) break;
    const f = (h.s - p) / move,
      impactX = oldX + (a.x - oldX) * f;
    for (const lane of h.lanes) {
      const dx = impactX - center(h, lane, now - (1 - f) / 60),
        dist = Math.abs(dx);
      if (dist > h.hit) continue;
      if (a.shield > 0) {
        a.impact = Math.max(a.impact, 0.25);
        return "block";
      }
      if (h.kind === "licin") {
        // Lantai es licin: tergelincir keras menyamping + batal drift + agak lambat (BUKAN slipstream boost!).
        a.dx = (dx >= 0 ? 1 : -1) * (8.5 + 4.5 * (1 - dist / h.hit));
        a.drift = a.driftTurn = a.slip = 0;
        a.slow = Math.max(a.slow, 0.9);
        a.v *= 0.86;
        a.impact = Math.max(a.impact, 0.5);
        a.immune = Math.max(a.immune, 1.0);
        return "ice";
      }
      if (h.kind === "angin") {
        // Angin kencang mendorong menyamping & menggoyangkan laju.
        a.dx = (dx >= 0 ? -1 : 1) * (9 + 4.5 * (1 - dist / h.hit));
        a.v *= 0.88;
        a.impact = Math.max(a.impact, 0.5);
        a.immune = Math.max(a.immune, 1.1);
        a.contactDelay = 0.58;
        return "wind";
      }
      if (h.kind === "api") {
        // Bola api: turbo hangus, kecepatan anjlok, melambat sementara.
        a.v *= 0.5;
        a.turbo = a.drift = a.driftTurn = a.slip = 0;
        a.slow = Math.max(a.slow, 2.0);
        a.contactDelay = 0.58;
        a.impact = 1;
        a.immune = Math.max(a.immune, 1.5);
        a.dx = (Math.sign(dx) || 1) * 4.4;
        return "fire";
      }
      if (h.kind === "palu" || h.kind === "laser") {
        // Palu ayun & laser: hantaman paling berbahaya, terpental keras & melambat.
        a.v *= h.kind === "palu" ? 0.48 : 0.55;
        a.turbo = a.drift = a.driftTurn = a.slip = 0;
        a.slow = Math.max(a.slow, h.kind === "palu" ? 1.4 : 1.5);
        a.contactDelay = 0.7;
        a.impact = 1;
        a.immune = Math.max(a.immune, 1.6);
        a.dx = (Math.sign(dx) || 1) * (h.kind === "palu" ? 7.2 : 5.8);
        return h.kind === "palu" ? "hammer" : "laser";
      }
      const weight = 1 - (dist / h.hit) ** 2;
      // A glancing hit clips speed. A direct hit breaks the boost, but control
      // remains available, and a short grace period protects against a follow-up.
      a.v *= 0.72 - 0.24 * weight;
      a.turbo = a.drift = a.driftTurn = a.slip = 0;
      a.contactDelay = 0.58;
      a.impact = 0.64 + 0.36 * weight;
      a.immune = Math.max(a.immune, 1.35);
      const side =
        Math.abs(impactX) > 5.8 ? -Math.sign(impactX) : Math.sign(dx) || 1;
      a.dx = side * (3.6 + weight * 3.6);
      return "hit";
    }
  }
}

function approaching(a: Position, range: number) {
  const lap = Math.floor(a.d / track.length);
  const s = a.d - lap * track.length;
  for (const h of obstacles(lap)) {
    if (h.s <= s) continue;
    if (h.s - s <= range) return h;
    break;
  }
}
function arrival(a: Position, h: Obstacle, t: number) {
  const distance = h.s - (a.d % track.length);
  return t + Math.min(2, (distance * 3.6) / Math.max(100, a.v));
}

export function hazardCost(
  a: Position & { i: number },
  x: number,
  time: number,
) {
  // Stagger the decisions and intentionally give rivals imperfect predictions.
  const h = approaching(a, 87 - 5 * a.i);
  if (!h || a.shield > 1.5) return 0;
  const prediction = arrival(a, h, time) + Math.sin(a.i * 5.7 + h.s) * 0.19;
  let cost = 0;
  for (const lane of h.lanes) {
    const gap = Math.abs(x - center(h, lane, prediction));
    if (gap < h.hit + 0.38) cost += 13 + (h.hit + 0.38 - gap) * 3;
  }
  return cost;
}

// Suggest a route only if continuing in this lane risks a collision.
// The steerable road is wider than the centre five pickup lanes.
export function hazardHint(a: Position, time: number) {
  if (a.shield > 0 || a.v < 35) return "";
  const h = approaching(a, 101);
  if (!h) return "";
  const when = arrival(a, h, time);
  const danger = h.lanes.find(
    (x) => Math.abs(center(h, x, when) - a.x) < h.hit + 0.24,
  );
  if (danger === undefined) return "";
  if (h.lanes.length === 2) return "AMBIL TENGAH";
  const mid = center(h, danger, when);
  const steerRight = mid > 3 ? -1 : mid < -3 ? 1 : Math.sign(a.x - mid);
  return steerRight > 0 ? "GESER KANAN" : "GESER KIRI";
}
