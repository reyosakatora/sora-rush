import { hazardCost, resolveHazard } from "./hazards";
import { CatmullRomCurve3, Vector3 } from "three";
import { unlock as audio, setMuted, cue } from "./audio";
import { track, select, course } from "./courses";
import { boss, resetBoss, stepBoss, applyBossDamage } from "./boss";

export { audio };
export type GameMode = "race" | "boss" | "team2" | "team4" | "tourney" | "social";
export let gameMode: GameMode = "race";
export const MAX_RACERS = 8;
export const slotTeams: number[] = [0, 1, 0, 1, 0, 1, 0, 1]; // 0 = Merah, 1 = Biru
let bossHitHook: ((dmg: number) => void) | null = null;
export function setBossHitHook(fn: ((dmg: number) => void) | null) {
  bossHitHook = fn;
}
export function setGameMode(m: GameMode) {
  gameMode = m;
}
export function isTeamMode() {
  return gameMode === "team2" || gameMode === "team4";
}
export function isSocialMode() {
  return gameMode === "social";
}
export const keys = new Set<string>();
export let analogSteer = 0;
export let analogActive = false;
export function setAnalogSteer(val: number, active: boolean) {
  analogSteer = active ? Math.max(-1, Math.min(1, val)) : 0;
  analogActive = active;
}
const HZ = 60,
  h = 1 / HZ;
let length = track.length;
let finishDistance = length * track.laps;
const limit = track.width / 2 - 1.12;
const laneGap = 2.95;
const gravity = 9.81,
  launchSpeed = 8.34,
  flightTime = (2 * launchSpeed) / gravity;

const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
const approach = (x: number, goal: number, delta: number) =>
  x + clamp(goal - x, -delta, delta);
export const wrap = (d: number) => ((d % length) + length) % length;

// Sample the same closed, arc-length parameterized curve as the renderer.
// The signed heading change determines the direction of centrifugal slip.
function sampleBend() {
  const path = new CatmullRomCurve3(
    track.points.map((p) => new Vector3(...p)),
    true,
  );
  path.arcLengthDivisions = 4000;
  const up = new Vector3(0, 1, 0);
  const tangent = (s: number) => path.getTangentAt(wrap(s) / length);
  const values = Float32Array.from({ length: length / 4 + 1 }, (_, i) =>
    tangent(4 * i + 16).dot(tangent(4 * i - 8).cross(up)),
  );
  return (s: number) => {
    const k = wrap(s) / 4,
      i = Math.floor(k);
    return values[i] + (values[i + 1] - values[i]) * (k - i);
  };
}
let bend = sampleBend();

function rider(i: number) {
  const x = [0, -3.4, 3.4, -2.15, 2.15, 0, -3.4, 3.4][i] ?? 0;
  return {
    i,
    team: slotTeams[i] ?? (i % 2),
    d: Math.ceil(i / 2) * 5,
    v: 0,
    x,
    dx: 0,
    steer: 0,
    target: x,
    drift: 0,
    turbo: 0,
    slip: 0,
    jump: 0,
    air: 0,
    land: 0,
    item: "",
    shield: 0,
    magnet: 0,
    coins: 0,
    rocket: 0,
    rocketBoom: 0,
    rocketTargetD: 0,
    rocketTargetX: 0,
    slow: 0,
    vortex: 0,
    pickup: 0,
    impact: 0,
    hitFlash: 0,
    shieldDeflect: 0,
    driftCombo: 0,
    driftComboTimer: 0,
    driftScore: 0,
    immune: 0,
    itemDelay: 0,
    contactDelay: 0,
    driftTurn: 0,
    cp: 0,
    finished: 0,
  };
}

type Racer = ReturnType<typeof rider>;
export const racers = Array.from({ length: 6 }, (_, i) => rider(i));
export const player = racers[0];
export function setRacerCount(n: number) {
  const count = Math.max(2, Math.min(MAX_RACERS, n | 0));
  if (racers.length > count) racers.length = count;
  while (racers.length < count) racers.push(rider(racers.length));
}
// Slots driven by remote humans (mabar). Their state arrives over network;
// local AI/physics must not advance them.
export const remoteSlots = new Set<number>();
export const lapTimes: number[] = [];
// Coins: rows along the track, magnet pulls nearby ones in.
export type Coin = { s: number; x: number };
export let coins: Coin[] = [];
export const collectedCoins = new Set<string>();
function buildCoins() {
  coins = [];
  const lanes = [-2.95, 0, 2.95, 0];
  for (let sPos = 70, i = 0; sPos < length - 40; sPos += 53, i++)
    coins.push({ s: sPos, x: lanes[i % lanes.length] });
}
buildCoins();
export const notice = { text: "", left: 0 };
export const splitBanner = { text: "", delta: 0, hasBest: false, left: 0 };
export let state = "menu",
  timer = 0,
  record = 0,
  newRecord = false,
  sound = true;
let ticks = 0,
  previousLap = 0,
  braking = false,
  messagePriority = 0;
let bestSplits: number[] = [];
const recordKey = () => ["kazeBest","senjaBest","neonBest","snowBest","fujiBest"][course] ?? "kazeBest";
const splitsKey = () => "soraSplits_" + course;
function loadBestSplits() {
  bestSplits = [];
  try {
    const raw = localStorage.getItem(splitsKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) bestSplits = parsed.map((v) => Number(v) || 0);
    }
  } catch {}
}
function saveBestSplits() {
  try {
    localStorage.setItem(splitsKey(), JSON.stringify(bestSplits));
  } catch {}
}
function fmtSplit(n: number) {
  const u = Math.round(n * 100);
  return Math.floor(u / 6000) + ":" + ((u % 6000) / 100).toFixed(2).padStart(5, "0");
}
export function switchTrack(index: number) {
  if (state !== "menu") return;
  select(index);
  length = track.length;
  finishDistance = length * track.laps;
  bend = sampleBend();
  buildCoins();
  collectedCoins.clear();
  record = 0;
  try {
    const old = Number(localStorage.getItem(recordKey()));
    if (Number.isFinite(old) && old > 0) record = old;
  } catch {}
  loadBestSplits();
}
switchTrack(0);
function announce(text: string, duration = 0.85, priority = 1) {
  if (notice.left > 0 && priority < messagePriority) return;
  notice.text = text;
  notice.left = duration;
  messagePriority = priority;
}
export function mute() {
  sound = !sound;
  setMuted(!sound);
}
export function start(opts?: { bossMaxHp?: number; remoteBoss?: boolean }) {
  keys.clear();
  analogSteer = 0;
  analogActive = false;
  if (gameMode === "social") {
    startSocial();
    return;
  }
  ticks = -3 * HZ;
  timer = -3;
  previousLap = 0;
  lapTimes.length = 0;
  braking = newRecord = false;
  collectedCoins.clear();
  notice.left = 0;
  notice.text = "";
  splitBanner.left = 0;
  splitBanner.text = "";
  state = "race";
  for (const a of racers) Object.assign(a, rider(a.i));
  resetBoss(
    gameMode === "boss",
    opts?.bossMaxHp ?? 500,
    !!opts?.remoteBoss,
  );
  cue("start");
}
export function startSocial() {
  keys.clear();
  analogSteer = 0;
  analogActive = false;
  ticks = 0;
  timer = 0;
  previousLap = 0;
  lapTimes.length = 0;
  braking = newRecord = false;
  collectedCoins.clear();
  notice.left = 0;
  notice.text = "";
  gameMode = "social";
  state = "social";
  resetBoss(false);
  cue("click");
}
export function pause() {
  keys.clear();
  analogSteer = 0;
  analogActive = false;
  if (state === "race") {
    state = "paused";
    player.drift = player.driftTurn = 0;
    braking = false;
    notice.left = 0;
    cue("pause");
  } else if (state === "paused") {
    state = "race";
    cue("resume");
  }
}
export function home() {
  state = "menu";
  keys.clear();
  analogSteer = 0;
  analogActive = false;
  notice.left = 0;
  splitBanner.left = 0;
  resetBoss(false);
}

// A photo finish uses the fractional time at the line. A stopped clock
// or a different speed after crossing cannot reverse the result.
export const order = () =>
  [...racers].sort((a, b) => b.d - a.d || a.finished - b.finished || a.i - b.i);
export const place = () => order().indexOf(player) + 1;

export function pointsForPlace(pos: number, total = racers.length) {
  const table4 = [10, 6, 4, 2];
  const table8 = [10, 8, 6, 5, 4, 3, 2, 1];
  const arr = total <= 4 ? table4 : table8;
  return arr[Math.max(0, Math.min(arr.length - 1, pos - 1))] ?? 1;
}

export function teamScores() {
  let red = 0,
    blue = 0;
  const ord = order();
  ord.forEach((r, idx) => {
    const pts = pointsForPlace(idx + 1, ord.length);
    if (r.team === 0) red += pts;
    else blue += pts;
  });
  const winner: 0 | 1 | -1 = red > blue ? 0 : blue > red ? 1 : -1;
  return { red, blue, winner };
}

function boost(a: Racer, duration: number) {
  a.turbo = Math.max(a.turbo, duration);
  if (!a.i) cue("turbo");
}

export function use(a = player) {
  if (state !== "race" || !a.item || a.finished || ticks < 0) return;
  if (a.item === "TURBO") {
    a.slow = 0;
    a.immune = Math.max(a.immune, 0.55);
    boost(a, 2.3);
    if (!a.i) announce("TURBO!", 0.95, 2);
  } else if (a.item === "PERISAI") {
    a.shield = 6;
    a.slow = 0;
    if (!a.i) {
      cue("shield");
      announce("PERISAI AKTIF", 1, 2);
    }
  } else if (a.item === "MAGNET") {
    a.magnet = 7;
    if (!a.i) {
      cue("shield");
      announce("MAGNET KOIN!", 1, 2);
    }
  } else if (a.item === "ROKET") {
    a.rocket = 0.85;
    a.rocketBoom = 0.9;
    if (gameMode === "boss" && boss.active && !boss.defeated) {
      a.rocketTargetD = boss.d;
      a.rocketTargetX = boss.x;
      // Mode Boss Naga: roket langsung menghantam Boss Naga!
      if (!a.i) {
        const dmg = 100;
        if (boss.authoritativeRemote && bossHitHook) {
          bossHitHook(dmg);
          boss.damageDealt += dmg;
          boss.rocketsHit += 1;
          boss.hitFlash = 1;
        } else {
          const slain = applyBossDamage(dmg, true);
          bossHitHook?.(dmg);
          if (slain) announce("BOSS NAGA KALAH!", 1.8, 4);
        }
        cue("bossHit");
        if (!boss.defeated) announce("ROKET HANTAM NAGA! -" + dmg, 1.0, 3);
      } else if (!remoteSlots.has(a.i)) {
        // AI ikut bantu serang sedikit di solo boss
        if (!boss.authoritativeRemote) applyBossDamage(35, false);
      }
      a.item = "";
      return;
    }
    // Homing: nearest opponent ahead within 130m (skip rekan setim di mode Tim).
    let target: Racer | null = null;
    for (const b of racers) {
      if (b === a || b.finished) continue;
      if (isTeamMode() && b.team === a.team) continue;
      const gap = b.d - a.d;
      if (gap > 2 && gap < 130 && (!target || gap < target.d - a.d)) target = b;
    }
    a.rocketTargetD = target ? target.d : a.d + 46;
    a.rocketTargetX = target ? target.x : a.x;
    if (!a.i) cue("vortex");
    if (target && !remoteSlots.has(target.i)) {
      if (target.shield > 0) {
        target.shieldDeflect = 1;
        if (!target.i) { cue("block"); announce("TERTANGKIS!", 0.8, 2); }
        if (!a.i) announce("ROKET DITANGKIS", 0.9, 2);
      } else if (target.immune <= 0) {
        target.slow = 1.6;
        target.immune = 3.4;
        target.impact = 1;
        target.hitFlash = 1;
        target.v *= 0.72;
        if (!target.i) { cue("hit"); announce("KENA ROKET!", 0.95, 2); }
        if (!a.i) announce("ROKET KENA!", 0.95, 2);
      }
    } else if (!a.i) announce("ROKET!", 0.9, 2);
  } else {
    a.vortex = 1;
    let hits = 0;
    for (const b of racers) {
      if (b === a || b.finished || remoteSlots.has(b.i) || Math.abs(a.d - b.d) > 100) continue;
      if (isTeamMode() && b.team === a.team) continue;
      if (b.shield > 0) {
        if (!b.i) {
          cue("block");
          announce("TERTANGKIS!", 0.8, 2);
        }
      } else if (b.immune <= 0) {
        // Brief recovery immunity prevents a pack from chaining five hits.
        b.slow = 1.35;
        b.immune = 3.4;
        b.impact = 1;
        hits++;
        if (!b.i) {
          cue("hit");
          announce("KENA PUSARAN!", 0.95, 2);
        }
      }
    }
    if (!a.i) {
      cue("vortex");
      announce(hits ? "PUSARAN ×" + hits : "PUSARAN!", 1, 2);
    }
  }
  a.item = "";
}

const lanes = [-2, -1, 0, 1, 2].map((n) => n * laneGap);
function chooseLane(a: Racer) {
  const p = wrap(a.d);
  const sector = Math.floor((a.d + a.i * 11) / 110);
  const turn = bend(a.d + 20);
  const line = 3.9 * Math.sin(sector * 2.1 + a.i * 1.7) + turn * 8;
  const pad = track.boost.findIndex((s) => s >= p && s - p < 90);
  const wantsPad = pad >= 0 && (pad + a.i + Math.floor(a.d / length)) % 4 !== 0;
  let best = Infinity;
  for (const x of lanes) {
    // Look ahead, but keep the current lane if the alternatives are similar.
    let cost = Math.abs(x - line) + 0.3 * Math.abs(x - a.x);
    if (x === a.target) cost -= 0.5;
    if (wantsPad && x === 0) cost -= 7.8;
    cost += hazardCost(a, x, timer);
    for (const b of racers) {
      if (b === a || b.finished) continue;
      const gap = b.d - a.d,
        projected = gap + (b.v - a.v) * 0.12;
      if (gap < -5 || gap > 24) continue;
      const overlap = Math.abs(x - b.x - b.dx * 0.18);
      if (overlap < 2.6 && Math.abs(projected) < 10)
        cost += (2.6 - overlap) * (10 - Math.abs(projected)) * 0.6;
      if (gap > 0 && gap < 8 && x === b.target) cost += 2;
    }
    if (cost < best) {
      best = cost;
      a.target = x;
    }
  }
}

function collect(a: Racer) {
  if (a.item) return;
  const roll = Math.random();
  if (gameMode === "boss") {
    // Mode Boss Naga: pasokan roket berlimpah agar bisa kalahkan naga!
    a.item = roll < 0.56 ? "ROKET" : roll < 0.8 ? "PERISAI" : "TURBO";
  } else {
    const trailing = racers.some((b) => b.d > a.d + 22);
    a.item =
      roll < (trailing ? 0.34 : 0.24)
        ? "TURBO"
        : roll < 0.48
          ? "PERISAI"
          : roll < 0.66
            ? "PUSARAN"
            : roll < 0.84
              ? "ROKET"
              : "MAGNET";
  }
  a.pickup = 1;
  a.itemDelay = 0.4 + a.i * 0.29 + Math.random() * 0.35;
  if (!a.i) {
    cue("pickup");
    announce("+ " + a.item);
  }
}

function steering(a: Racer, turn: number, brake: boolean) {
  const human = a === player;
  if (!human && (ticks + a.i * 3) % 8 === 0) chooseLane(a);
  const keyDir = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
  const dir = human
    ? keyDir !== 0
      ? keyDir
      : analogActive
        ? clamp(analogSteer, -1, 1)
        : 0
    : clamp((a.target - a.x) * 0.7 + turn * 1.7, -1, 1);
  a.steer += (dir - a.steer) * (a.jump ? 0.13 : 0.25);

  if (human) {
    if (brake || a.jump > 0 || !keys.has("Space")) {
      if (!brake && !a.jump && a.drift >= 0.45) {
        const perfect = a.driftTurn >= 0.3;
        boost(a, perfect ? 1.65 : 1.12);
        a.driftCombo = a.driftComboTimer > 0 ? Math.min(9, a.driftCombo + 1) : 1;
        a.driftComboTimer = 4.6;
        const pts = (perfect ? 30 : 20) * a.driftCombo;
        a.driftScore += pts;
        announce(
          a.driftCombo > 1
            ? `${perfect ? "DRIFT SEMPURNA" : "DRIFT TURBO"} ×${a.driftCombo} +${pts}`
            : `${perfect ? "DRIFT SEMPURNA!" : "DRIFT TURBO!"} +${pts}`,
          0.95,
        );
      }
      a.drift = a.driftTurn = 0;
    } else if (dir && a.v > 18 && a.x * dir < limit - 0.1) {
      // Only count active steering. Turning into the corner earns longer boost.
      const wasReady = a.drift >= 0.45;
      a.drift = Math.min(1.5, Math.round((a.drift + h) * HZ) / HZ);
      if (dir * turn > 0.08) a.driftTurn += h;
      if (!wasReady && a.drift >= 0.45) {
        cue("driftReady");
        announce("LEPAS DRIFT!", 0.8);
      }
    }
  }

  const speed = a.v / 213;
  const slide = turn * speed * speed * (a.drift ? 6.5 : 13.5);
  const response = Math.min(1, a.v / 48);
  const lateral = a.jump ? 5.2 : a.drift ? 8.4 : human ? 11.6 : 9.4;
  const goal = a.steer * lateral * response - slide * (a.jump ? 0.18 : 1);
  a.dx += (goal - a.dx) * (a.jump ? 0.08 : a.drift ? 0.13 : 0.21);
  a.x += a.dx * h;
  if (Math.abs(a.x) > limit) {
    const side = Math.sign(a.x);
    a.x = side * limit;
    if (a.dx * side > 3 && a.contactDelay <= 0) {
      contact(a);
      a.dx = -side * 3.2;
      if (!a.shield) a.v *= 0.956;
    } else a.dx = 0;
  }
}

function contact(a: Racer) {
  if (a.contactDelay > 0) return;
  a.contactDelay = 0.55;
  a.impact = a.shield ? 0.28 : 0.8;
  if (a === player) cue(a.shield ? "block" : "bump");
}

// Resolve the crane bodies sideways along the bridge. Flexible wings can
// overlap. Distance only advances through integration, never by a collision.
function separate() {
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (let i = 0; i < racers.length - 1; i++) {
      const a = racers[i];
      if (a.finished || remoteSlots.has(a.i)) continue;
      for (let j = i + 1; j < racers.length; j++) {
        const b = racers[j];
        const distance = Math.abs(a.d - b.d);
        if (b.finished || remoteSlots.has(b.i) || distance >= 2.45 || Math.abs(a.air - b.air) >= 1.75)
          continue;
        const gap = Math.abs(a.x - b.x);
        const overlap = 1.72 * Math.sqrt(1 - (distance / 2.45) ** 2) - gap;
        if (overlap <= 0.001) continue;
        moved = true;
        const left = a.x < b.x ? a : b;
        const right = left === a ? b : a;
        const weight = (r: Racer) => (r.shield ? 0.24 : r.turbo ? 0.6 : 1);
        const shift = clamp(
          (overlap * weight(left)) / (weight(left) + weight(right)),
          overlap - (limit - right.x),
          limit + left.x,
        );
        left.x -= shift;
        right.x += overlap - shift;
        if (
          pass === 0 &&
          (left.dx - right.dx > 2 || Math.abs(a.v - b.v) > 16)
        ) {
          contact(a);
          contact(b);
        }
        left.dx = Math.min(0, left.dx);
        right.dx = Math.max(0, right.dx);
      }
    }
    if (!moved) break;
  }
}

function updateSpeed(a: Racer, brake: boolean) {
  const drafting = racers.some(
    (b) =>
      !b.finished &&
      b.d - a.d > 2.5 &&
      b.d - a.d < 19 &&
      Math.abs(b.x - a.x) < 1.7 &&
      Math.abs(a.air - b.air) < 2,
  );
  a.slip = approach(
    a.slip,
    drafting && !brake && a.v > 95 ? 1 : 0,
    h * (drafting ? 1.6 : 2.5),
  );
  // Rivals regain a few km/h when behind. They use the same pads and top speed.
  const pace = a.i
    ? 209 - a.i * 1.6 + clamp((player.d - a.d) * 0.09, -6, 8)
    : 213;
  const rail =
    !a.jump && !a.shield
      ? clamp((Math.abs(a.x) - (limit - 0.56)) / 0.56, 0, 1)
      : 0;
  // Holding a drift trades speed for a controlled exit boost.
  const cruise = pace + a.slip * 12;
  const goal = brake
    ? 0
    : (a.slow ? 151 : a.drift ? 184 : a.turbo ? 264 : cruise) - rail * 21;
  const accel = a.turbo ? 164 : 108;
  const decel = brake ? 224 : a.slow ? 155 : a.drift ? 142 : 87;
  a.v = approach(
    a.v,
    goal,
    h * (a.v < goal ? accel : decel) * (a.jump ? 0.32 : 1),
  );
}

function lap(a: Racer, crossingTime: number) {
  if (a === player) {
    lapTimes.push(crossingTime - previousLap);
    previousLap = crossingTime;
    if (lapTimes.length < track.laps) {
      cue("lap");
      announce(
        lapTimes.length === track.laps - 1
          ? "LAP TERAKHIR!"
          : "LAP " + (lapTimes.length + 1),
        1.25,
        3,
      );
    }
  }
  if (a.d < finishDistance) return;
  a.finished = crossingTime;
  a.d = finishDistance;
}

function advance(a: Racer) {
  const human = a === player;
  const brake = human && keys.has("KeyS");
  if (human) {
    if (brake && !braking && a.v > 40) cue("brake");
    braking = brake;
  }
  for (const k of [
    "turbo",
    "slow",
    "shield",
    "magnet",
    "rocket",
    "rocketBoom",
    "driftComboTimer",
    "immune",
    "contactDelay",
    "itemDelay",
  ] as const)
    a[k] = Math.max(0, a[k] - h);
  if (a.driftComboTimer <= 0) a.driftCombo = 0;
  a.land = Math.max(0, a.land - h * 2.8);
  a.impact = Math.max(0, a.impact - h * 3.6);
  a.hitFlash = Math.max(0, a.hitFlash - h * 3.2);
  a.shieldDeflect = Math.max(0, a.shieldDeflect - h * 3.0);
  a.pickup = Math.max(0, a.pickup - h * 2.5);
  a.vortex = Math.max(0, a.vortex - h * 1.4);
  if (
    !human &&
    a.item &&
    a.itemDelay === 0 &&
    !(a.item === "TURBO" && a.turbo > 0.5) &&
    !(
      a.item === "ROKET" &&
      !racers.some((b) => b !== a && b.d - a.d > 4 && b.d - a.d < 110)
    )
  )
    use(a);

  const p = wrap(a.d),
    oldX = a.x;
  steering(a, bend(a.d), brake);
  updateSpeed(a, brake);
  const move = (a.v / 3.6) * h;
  const crossed = (s: number) => p < s && p + move >= s;
  const laneAt = (s: number) => oldX + (a.x - oldX) * ((s - p) / move);

  // The crossing fraction also determines the initial sub-frame flight time.
  // Horizontal displacement continues to use the current speed each step.
  if (crossed(track.jump)) {
    a.jump = flightTime - h * (1 - (track.jump - p) / move);
    a.drift = a.driftTurn = 0;
    if (human) cue("jump");
  } else if (a.jump > 0) {
    a.jump = Math.max(0, a.jump - h);
    if (!a.jump) {
      a.land = 1;
      if (human) cue("land");
    }
  }
  a.air = a.jump * (launchSpeed - gravity * 0.5 * a.jump);

  for (const s of track.gifts) {
    if (!crossed(s)) continue;
    const x = laneAt(s);
    if (
      Math.abs(x - Math.round(x / laneGap) * laneGap) <= 1.33 ||
      a.magnet > 0
    )
      collect(a);
  }
  // Coins (magnet widens the pickup radius a lot).
  {
    const lapNow = Math.floor(a.d / length);
    for (let ci = 0; ci < coins.length; ci++) {
      const coin = coins[ci];
      if (!crossed(coin.s)) continue;
      const key = lapNow + ":" + ci;
      if (a === player && collectedCoins.has(key)) continue;
      const reach = a.magnet > 0 ? 4.6 : 1.45;
      if (Math.abs(laneAt(coin.s) - coin.x) <= reach) {
        a.coins++;
        if (a === player) {
          collectedCoins.add(key);
          cue("coin");
          if (a.coins % 5 === 0) {
            boost(a, 0.55);
            announce("KOIN ×" + a.coins + " TURBO!", 0.8);
          } else announce("KOIN " + a.coins, 0.45);
        }
      }
    }
  }
  for (const s of track.boost)
    if (crossed(s) && Math.abs(laneAt(s)) <= 2.5) {
      boost(a, 1.8);
      if (human) announce("TURBO!");
    }
  // Jalur pintas berani (shortcut boost pad + turbo ring di tepi lintasan!)
  for (const sc of track.shortcuts || []) {
    if (crossed(sc.s) && Math.abs(laneAt(sc.s) - sc.x) <= 2.35) {
      boost(a, 2.45);
      a.coins += 3;
      if (human) {
        cue("coin");
        announce("JALUR PINTAS TURBO! +3 KOIN", 1.15, 3);
      }
    }
  }

  const result = resolveHazard(a, oldX, move, timer);
  if (result === "block") a.shieldDeflect = 1;
  else if (result) a.hitFlash = 1;
  if (human && result) {
    cue(result === "block" ? "block" : "hit");
    const msgMap: Record<string, string> = {
      block: "TERTANGKIS!",
      wind: "ANGIN KENCANG!",
      ice: "TERPELESET ES!",
      fire: "TERBAKAR!",
      hammer: "TERHANTAM PALU!",
      laser: "KENA LASER!",
    };
    announce(msgMap[result] || "TERBENTUR!", 0.85, 2);
  }
  a.d += move;
  const checkpoint = ((a.cp + 1) * length) / 4;
  if (a.d >= checkpoint) {
    const crossTime = timer - ((a.d - checkpoint) / move) * h;
    const cpIdx = a.cp;
    a.cp++;
    if (human && cpIdx < track.laps * 4) {
      const prevBest = bestSplits[cpIdx];
      const cpLabel = `CP ${(cpIdx % 4) + 1}`;
      if (prevBest && prevBest > 0) {
        const delta = crossTime - prevBest;
        const sign = delta <= 0 ? "-" : "+";
        splitBanner.text = `${cpLabel}  ${fmtSplit(crossTime)}  (${sign}${Math.abs(delta).toFixed(2)}s)`;
        splitBanner.delta = delta;
        splitBanner.hasBest = true;
        splitBanner.left = 2.3;
        if (crossTime < prevBest) {
          bestSplits[cpIdx] = +crossTime.toFixed(2);
          saveBestSplits();
        }
      } else {
        splitBanner.text = `${cpLabel}  ${fmtSplit(crossTime)}`;
        splitBanner.delta = 0;
        splitBanner.hasBest = false;
        splitBanner.left = 2.0;
        bestSplits[cpIdx] = +crossTime.toFixed(2);
        saveBestSplits();
      }
    }
    if (a.cp % 4 === 0) lap(a, crossTime);
  }
}

// A remote player's PUSARAN hitting the local player.
export function applyVortex(fromD: number, fromTeam?: number) {
  if (state !== "race" || player.finished || Math.abs(player.d - fromD) > 100)
    return;
  if (isTeamMode() && typeof fromTeam === "number" && fromTeam === player.team)
    return;
  if (player.shield > 0) {
    cue("block");
    announce("TERTANGKIS!", 0.8, 2);
  } else if (player.immune <= 0) {
    player.slow = 1.35;
    player.immune = 3.4;
    player.impact = 1;
    cue("hit");
    announce("KENA PUSARAN!", 0.95, 2);
  }
}

// A remote player's ROKET: hits local player only if they are the
// nearest racer ahead of the sender.
export function applyRocket(fromD: number, fromTeam?: number) {
  if (state !== "race" || player.finished || gameMode === "boss") return;
  if (isTeamMode() && typeof fromTeam === "number" && fromTeam === player.team)
    return;
  const gap = player.d - fromD;
  if (gap <= 2 || gap >= 130) return;
  const nearer = racers.some(
    (b) => b !== player && b.d - fromD > 2 && b.d - fromD < gap,
  );
  if (nearer) return;
  if (player.shield > 0) {
    cue("block");
    announce("TERTANGKIS!", 0.8, 2);
  } else if (player.immune <= 0) {
    player.slow = 1.6;
    player.immune = 3.4;
    player.impact = 1;
    player.v *= 0.72;
    cue("hit");
    announce("KENA ROKET!", 0.95, 2);
  }
}

export function step() {
  if (state !== "race") return;
  timer = ++ticks / HZ;
  if (ticks <= 0) {
    if (ticks === 0) cue("go");
    else if (ticks % HZ === 0) cue("count");
    return;
  }
  notice.left = Math.max(0, notice.left - h);
  splitBanner.left = Math.max(0, splitBanner.left - h);
  for (const a of racers) if (!a.finished && !remoteSlots.has(a.i)) advance(a);
  separate();
  if (gameMode === "boss" && boss.active) {
    const leadD = Math.max(...racers.map((r) => r.d));
    stepBoss(h, player, leadD, (ev) => {
      if (ev === "roar") cue("bossRoar");
      else if (ev === "block") {
        player.shieldDeflect = 1;
        cue("block");
        announce("TERTANGKIS!", 0.85, 3);
      } else if (ev === "fire") {
        player.hitFlash = 1;
        cue("hit");
        announce("TERBAKAR API NAGA!", 1.0, 3);
      } else if (ev === "tail") {
        player.hitFlash = 1;
        cue("hit");
        announce("TERHANTAM EKOR NAGA!", 1.0, 3);
      }
    });
    if (boss.defeated && boss.defeatTimer <= 0 && !player.finished) {
      player.finished = timer;
      if (!lapTimes.length) lapTimes.push(timer);
      cue("bossDefeat");
    }
  }
  if (player.finished) {
    timer = player.finished;
    state = "finish";
    keys.clear();
    newRecord = !record || timer < record;
    if (newRecord) {
      record = timer;
      try {
        localStorage.setItem(recordKey(), String(record));
      } catch {}
    }
    if (gameMode !== "boss" || !boss.defeated) cue("finish");
  }
}
