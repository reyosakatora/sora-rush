// Mode SOCIAL ISLAND (Diperluas radius 62m): pulau melayang santai khas Sora Rush (solo + mabar maks 8).
// Distrik: Plaza Tengah, Panggung Emot, Kolam & Air Terjun, Pantai Koi + Dermaga, Pasar Sakura,
// Taman Bunga + Labirin, Rumah Pohon Bertingkat (bisa naik tangga/ramp/lift + perosotan + ayunan).
// Dilengkapi Cuaca/Siang-Malam, 4 Mini Game, 4 Island Event, Shortcut Teleport, & Minimap.
import * as T from "three";
import {
  makeRider,
  animateRider,
  isGroundedVehicle,
  riderColors,
  type Skin,
} from "./characters";
import * as R from "./race";
import type { LeaderboardEntry } from "./leaderboard";
import type { GuildInfo, GuildTag } from "./guild";
import { getFxTextures } from "./fxTextures";
import { flowers } from "./garden";
import { cue } from "./audio";
import {
  SOCIAL_DISTRICTS,
  SOCIAL_TRAMPOLINES,
  SPRINT_GATES,
  socialEnv,
  stepSocialEnv,
  miniGame,
  stepMiniGame,
  stopMiniGame,
  islandEvent,
  stepIslandEvent,
  type SocialDistrictId,
} from "./socialSystems";

export type SocialPeerState = {
  sx: number;
  sz: number;
  sy: number;
  yaw: number;
  v: number;
  steer: number;
  act: number;
};

export type SocialPeerInfo = {
  id: string;
  name: string;
  pilot: number;
  skin?: number;
  veh?: number;
  guild?: GuildTag | null;
  speaking?: boolean;
};

export type SocialZone =
  | ""
  | "plaza"
  | "stage"
  | "photo"
  | "rank"
  | "portal"
  | "pond"
  | "pantai"
  | "pasar"
  | "taman"
  | "pohon";

export const QUICK_CHATS = [
  "Halo semua!",
  "Ayo foto bareng!",
  "Keren skinnya!",
  "Naik rumah pohon yuk!",
  "Mancing di Pantai Koi!",
  "Jajan di Pasar Sakura!",
  "Gas mini game!",
  "Sampai jumpa!",
];

export const ISLAND_RADIUS = 62;
const TH_X = 38;
const TH_Z = -36;
const LIFT_X = 30.5;
const LIFT_Z = -29.8;
const SLIDE_TOP_X = 35.6;
const SLIDE_TOP_Z = -29.6;
const SLIDE_BOT_X = 28.4;
const SLIDE_BOT_Z = -22.8;

export const socialLocal = {
  sx: 0,
  sz: 12,
  sy: 0,
  vy: 0,
  yaw: 0,
  v: 0,
  steer: 0,
  act: 0,
  hopFx: 0,
  teleportFx: 0,
  slideTimer: 0,
  liftTimer: 0,
  trampolineFx: 0,
};

export let currentZone: SocialZone = "plaza";
export let socialCamYawOffset = 0;
export let nearTeleportPad: SocialDistrictId | "" = "";
export let nearTreehouseLift = false;
export let onTreehouseBalcony = false;
let socialStageBurst = 0;
let liftCooldown = 0;
let slideCooldown = 0;
let teleportSyncHook: (() => void) | null = null;
let camResetHook: (() => void) | null = null;

export function setSocialTeleportSyncHook(fn: (() => void) | null) {
  teleportSyncHook = fn;
}

// Analog virtual joystick state for smooth 360-degree phone free-roam in Social Island
export const socialAnalog = { x: 0, y: 0, active: false };
export function setSocialAnalog(x: number, y: number, active: boolean) {
  socialAnalog.x = T.MathUtils.clamp(x, -1, 1);
  socialAnalog.y = T.MathUtils.clamp(y, -1, 1);
  socialAnalog.active = active;
}

// MAJU OTOMATIS Social Island: pencet maju / dorong joystick sekali,
// avatar jalan terus sendiri (tinggal belok). Rem (S / tarik joystick
// ke belakang) atau tombol AUTO MAJU buat berhenti. Default ON.
export let autoForwardEnabled =
  typeof localStorage === "undefined" ||
  localStorage.getItem("soraAutoMaju") !== "0";
export let autoForwardActive = false;
export function toggleAutoForward() {
  autoForwardEnabled = !autoForwardEnabled;
  if (!autoForwardEnabled) autoForwardActive = false;
  try {
    localStorage.setItem("soraAutoMaju", autoForwardEnabled ? "1" : "0");
  } catch {}
  return autoForwardEnabled;
}
export function stopAutoForward() {
  autoForwardActive = false;
}

type RemotePeer = {
  id: string;
  name: string;
  pilot: number;
  skin: Skin;
  guild: GuildTag | null;
  speaking: boolean;
  sx: number;
  sz: number;
  sy: number;
  yaw: number;
  v: number;
  steer: number;
  act: number;
  tx: number;
  tz: number;
  ty: number;
  tyaw: number;
  tv: number;
  tsteer: number;
  mesh?: T.Group;
  shadow?: T.Mesh;
  skinKey: string;
};

const peers = new Map<string, RemotePeer>();

export type HeadBubble = {
  emote?: number;
  text?: string;
  left: number;
};
export const headBubbles = new Map<string, HeadBubble>();

// Obstacles solid ringan agar avatar tidak menembus bangunan/pohon/tebing
const SOLIDS: [number, number, number][] = [
  [18, -15, 5.2], // Pagoda
  [-24, -13, 4.4], // Tebing sumber air terjun
  [21, 5, 2.6], // Papan rank
  [TH_X, TH_Z, 3.55], // Batang raksasa Rumah Pohon
  [-38, -32, 3.0], // Air mancur tengah Taman Bunga
  // Warung-warung Pasar Sakura (sisi utara & selatan lorong)
  [39, -6.5, 2.5],
  [45, -6.5, 2.5],
  [51, -6.5, 2.5],
  [39, 10.5, 2.5],
  [45, 10.5, 2.5],
  [51, 10.5, 2.5],
];

// Segmen pagar labirin pendek Taman Bunga (soft pushback, masih bisa dilompati jika sy > 1.05!)
type HedgeWall = { x0: number; z0: number; x1: number; z1: number };
const HEDGE_WALLS: HedgeWall[] = [];
{
  const cx = -38,
    cz = -32;
  const addArc = (rad: number, aStart: number, aEnd: number, segs = 5) => {
    for (let i = 0; i < segs; i++) {
      const a0 = aStart + ((aEnd - aStart) * i) / segs;
      const a1 = aStart + ((aEnd - aStart) * (i + 1)) / segs;
      HEDGE_WALLS.push({
        x0: cx + Math.cos(a0) * rad,
        z0: cz + Math.sin(a0) * rad,
        x1: cx + Math.cos(a1) * rad,
        z1: cz + Math.sin(a1) * rad,
      });
    }
  };
  // Ring luar radius 11.2 dengan 4 pintu masuk jelas
  addArc(11.2, 0.25, 1.32, 4);
  addArc(11.2, 1.82, 2.88, 4);
  addArc(11.2, -2.88, -1.82, 4);
  addArc(11.2, -1.32, -0.25, 4);
  // Ring dalam radius 6.8 dengan 3 bukaan bergeser
  addArc(6.8, -0.35, 1.05, 3);
  addArc(6.8, 1.75, 3.05, 3);
  addArc(6.8, -2.55, -1.1, 3);
}

export function nudgeSocialCam(deltaYaw: number) {
  socialCamYawOffset = T.MathUtils.clamp(
    socialCamYawOffset + deltaYaw,
    -Math.PI,
    Math.PI,
  );
}

export function teleportSocialRaw(
  x: number,
  y: number,
  z: number,
  yaw: number,
  instantCam = true,
) {
  socialLocal.sx = x;
  socialLocal.sy = y;
  socialLocal.sz = z;
  socialLocal.vy = 0;
  socialLocal.v = 0;
  socialLocal.steer = 0;
  socialLocal.yaw = yaw;
  socialLocal.slideTimer = 0;
  socialLocal.liftTimer = 0;
  autoForwardActive = false;
  socialLocal.teleportFx = 1.0;
  socialCamYawOffset = 0;
  if (instantCam) camResetHook?.();
  cue("pickup");
  teleportSyncHook?.();
}

export function teleportToDistrict(id: SocialDistrictId) {
  const d = SOCIAL_DISTRICTS.find((x) => x.id === id);
  if (!d) return false;
  teleportSocialRaw(d.tx, d.ty, d.tz, d.yaw, true);
  return true;
}

export function rideTreehouseLift() {
  if (socialLocal.liftTimer > 0) return;
  socialLocal.slideTimer = 0;
  socialLocal.liftTimer = 1.45;
  socialLocal.v = 0;
  socialLocal.vy = 0;
  socialLocal.teleportFx = 0.7;
  cue("jump");
}

export function startTreehouseSlide() {
  if (socialLocal.slideTimer > 0) return;
  socialLocal.liftTimer = 0;
  socialLocal.slideTimer = 1.35;
  socialLocal.v = 0;
  socialLocal.vy = 0;
  socialLocal.yaw = Math.atan2(
    -(SLIDE_BOT_X - SLIDE_TOP_X),
    -(SLIDE_BOT_Z - SLIDE_TOP_Z),
  );
  cue("turbo");
}

export function resetSocial(spawnIdx = 0, total = 1) {
  const angle = (spawnIdx / Math.max(1, total)) * Math.PI * 2;
  const spread = total > 1 ? 3.8 : 0;
  socialLocal.sx = Math.cos(angle) * spread;
  socialLocal.sz = 12 + Math.sin(angle) * spread;
  socialLocal.sy = 0;
  socialLocal.vy = 0;
  socialLocal.yaw = 0;
  socialLocal.v = 0;
  socialLocal.steer = 0;
  socialLocal.act = 0;
  socialLocal.hopFx = 0;
  socialLocal.teleportFx = 0;
  socialLocal.slideTimer = 0;
  socialLocal.liftTimer = 0;
  socialLocal.trampolineFx = 0;
  socialCamYawOffset = 0;
  socialAnalog.x = 0;
  socialAnalog.y = 0;
  socialAnalog.active = false;
  autoForwardActive = false;
  currentZone = "plaza";
  nearTeleportPad = "";
  nearTreehouseLift = false;
  onTreehouseBalcony = false;
  headBubbles.clear();
  stopMiniGame(true);
}

export function clearSocialPeers() {
  peers.clear();
  headBubbles.clear();
}

export function setSocialPeers(list: SocialPeerInfo[], myId: string) {
  const keep = new Set<string>();
  let idx = 0;
  for (const p of list) {
    if (p.id === myId) continue;
    keep.add(p.id);
    const sk: Skin = { char: p.skin ?? -1, veh: p.veh ?? -1 };
    const skinKey = `${p.pilot}:${sk.char},${sk.veh}`;
    const existing = peers.get(p.id);
    if (existing) {
      existing.name = p.name;
      existing.pilot = p.pilot;
      existing.skin = sk;
      existing.guild = p.guild || null;
      existing.speaking = !!p.speaking;
      if (existing.skinKey !== skinKey) {
        existing.skinKey = "";
      }
    } else {
      const ang = ((idx + 1) * Math.PI * 2) / Math.max(2, list.length);
      const sx = Math.cos(ang) * 4.5;
      const sz = 11 + Math.sin(ang) * 4.5;
      peers.set(p.id, {
        id: p.id,
        name: p.name,
        pilot: p.pilot,
        skin: sk,
        guild: p.guild || null,
        speaking: !!p.speaking,
        sx,
        sz,
        sy: 0,
        yaw: 0,
        v: 0,
        steer: 0,
        act: 0,
        tx: sx,
        tz: sz,
        ty: 0,
        tyaw: 0,
        tv: 0,
        tsteer: 0,
        skinKey: "",
      });
    }
    idx++;
  }
  for (const id of [...peers.keys()]) {
    if (!keep.has(id)) peers.delete(id);
  }
}

export function setSocialPeerSpeaking(id: string, speaking: boolean) {
  const p = peers.get(id);
  if (p) p.speaking = speaking;
}

export function applyRemoteSocialState(id: string, st: SocialPeerState) {
  const peer = peers.get(id);
  if (!peer) return;
  const dist = Math.hypot(peer.sx - st.sx, peer.sz - st.sz);
  peer.tx = st.sx;
  peer.tz = st.sz;
  peer.ty = st.sy;
  peer.tyaw = st.yaw;
  peer.tv = st.v;
  peer.tsteer = st.steer;
  peer.act = st.act;
  if (dist > 14) {
    peer.sx = st.sx;
    peer.sz = st.sz;
    peer.sy = st.sy;
    peer.yaw = st.yaw;
  }
}

export function removeSocialPeer(id: string) {
  peers.delete(id);
  headBubbles.delete(id);
}

export function triggerSocialBubble(
  id: string,
  opts: { emote?: number; text?: string },
) {
  headBubbles.set(id, {
    emote: opts.emote,
    text: opts.text,
    left: 4.5,
  });
  if (id === "me" && currentZone === "stage") {
    socialStageBurst = 1.2;
  } else {
    const peer = peers.get(id);
    if (peer && Math.hypot(peer.sx, peer.sz + 21) < 8) {
      socialStageBurst = 1.2;
    }
  }
}

export function socialPeerEntries() {
  return [...peers.values()];
}

// ---------- Multi-Level Terrain & Platform Height Solver ----------
export function groundHeightAt(x: number, z: number, currentY = 0): number {
  let best = 0;
  const consider = (h: number) => {
    if (h <= currentY + 1.25 && h > best) best = h;
  };

  // 1) Panggung Emot utara (0, -21)
  const dStage = Math.hypot(x, z + 21);
  if (dStage < 6.4) consider(0.65);
  else if (dStage < 7.8) consider(0.65 * (1 - (dStage - 6.4) / 1.4));

  // 2) Dermaga Kayu Pantai Koi: berjalan dari (-35, 34) ke (-49, 43) (arah vektor (-14, 9))
  {
    const vx = -14,
      vz = 9;
    const lenSq = vx * vx + vz * vz;
    const tProj = ((x - -35) * vx + (z - 34) * vz) / lenSq;
    if (tProj >= -0.08 && tProj <= 1.05) {
      const px = -35 + vx * tProj;
      const pz = 34 + vz * tProj;
      if (Math.hypot(x - px, z - pz) < 2.55) {
        const ramp = tProj < 0.08 ? Math.max(0, (tProj + 0.08) / 0.16) : 1;
        consider(0.42 * ramp);
      }
    }
  }

  // 3) RUMAH POHON BERTINGKAT (38, -36): Ramp 1 (0->3.8), Deck L1 (3.8), Ramp 2 (3.8->7.4), Balkon L2 (7.4)!
  const dx = x - TH_X;
  const dz = z - TH_Z;
  const r = Math.hypot(dx, dz);
  if (r < 13.0) {
    const ang = Math.atan2(dz, dx); // -PI..PI

    // Ramp 1: radius 8.5..12.1, sudut 2.08 -> 0.22 (naik 0 -> 3.8m)
    if (r >= 8.4 && r <= 12.2 && ang >= 0.15 && ang <= 2.15) {
      const u = T.MathUtils.clamp((2.08 - ang) / (2.08 - 0.22), 0, 1);
      consider(u * 3.8);
    }
    // Deck Lantai 1: radius 3.3..9.1, tinggi 3.8m
    if (r >= 3.2 && r <= 9.2) {
      consider(3.8);
    }
    // Ramp 2: radius 6.8..9.6, sudut -0.15 -> -2.12 (naik 3.8 -> 7.4m)
    if (r >= 6.7 && r <= 9.7 && ang <= -0.12 && ang >= -2.18) {
      const u = T.MathUtils.clamp((-0.18 - ang) / (-0.18 - -2.1), 0, 1);
      consider(3.8 + u * 3.6);
    }
    // Balkon Lantai 2: radius 3.3..7.4, tinggi 7.4m
    if (r >= 3.2 && r <= 7.5) {
      consider(7.4);
    }
  }

  return best;
}

export function stepSocial(dt: number) {
  stepSocialEnv(dt);
  liftCooldown = Math.max(0, liftCooldown - dt);
  slideCooldown = Math.max(0, slideCooldown - dt);
  socialLocal.teleportFx = Math.max(0, socialLocal.teleportFx - dt * 1.4);
  socialLocal.trampolineFx = Math.max(0, socialLocal.trampolineFx - dt * 1.8);

  // Animasi Lift Pohon otomatis naik ke Balkon Lantai 2 (y = 7.4m)
  if (socialLocal.liftTimer > 0) {
    socialLocal.liftTimer = Math.max(0, socialLocal.liftTimer - dt);
    const u = 1 - socialLocal.liftTimer / 1.45;
    const ease = u * u * (3 - 2 * u);
    socialLocal.sx = T.MathUtils.lerp(LIFT_X, 32.2, ease);
    socialLocal.sz = T.MathUtils.lerp(LIFT_Z, -32.2, ease);
    socialLocal.sy = ease * 7.45;
    socialLocal.vy = 0;
    socialLocal.v = 0;
    socialLocal.yaw = T.MathUtils.lerp(socialLocal.yaw, 0.85, Math.min(1, dt * 4.5));
    socialLocal.act = 2;
    if (socialLocal.liftTimer <= 0) {
      socialLocal.sy = 7.4;
      socialLocal.yaw = 0.85;
      liftCooldown = 2.5;
      slideCooldown = 1.2;
      teleportSyncHook?.();
    }
  } else if (socialLocal.slideTimer > 0) {
    // Animasi Perosotan Turun cepat dari Balkon Lantai 2 -> Tanah!
    socialLocal.slideTimer = Math.max(0, socialLocal.slideTimer - dt);
    const u = 1 - socialLocal.slideTimer / 1.35;
    const curve = u * u * (2.2 - 1.2 * u);
    socialLocal.sx = T.MathUtils.lerp(SLIDE_TOP_X, SLIDE_BOT_X, curve);
    socialLocal.sz = T.MathUtils.lerp(SLIDE_TOP_Z, SLIDE_BOT_Z, curve);
    socialLocal.sy = Math.max(0, 7.4 * Math.pow(1 - u, 1.45));
    socialLocal.v = 22 * (1 - u * 0.35);
    socialLocal.vy = 0;
    socialLocal.act = 3;
    if (socialLocal.slideTimer <= 0) {
      socialLocal.sy = 0;
      socialLocal.vy = 4.6;
      socialLocal.hopFx = 1;
      slideCooldown = 2.5;
      cue("land");
      teleportSyncHook?.();
    }
  } else {
    // Gerak bebas normal (Joystick Analog / Keyboard)
    const keyFwd =
      Number(R.keys.has("KeyW") || R.keys.has("ArrowUp")) -
      Number(R.keys.has("KeyS") || R.keys.has("ArrowDown"));
    const keyTurn =
      Number(R.keys.has("KeyA") || R.keys.has("ArrowLeft")) -
      Number(R.keys.has("KeyD") || R.keys.has("ArrowRight"));
    const hop = R.keys.has("Space");

    const mag = socialAnalog.active ? Math.hypot(socialAnalog.x, socialAnalog.y) : 0;
    const useAnalog = keyFwd === 0 && keyTurn === 0 && mag > 0.12;

    if (useAnalog) {
      const clampedMag = Math.min(1, (mag - 0.12) / 0.88);
      // Dorong joystick = nyalakan maju otomatis; tarik ke belakang = rem.
      if (autoForwardEnabled && clampedMag > 0.3 && socialAnalog.y < 0.45)
        autoForwardActive = true;
      if (socialAnalog.y > 0.72) autoForwardActive = false;
      const camYaw = socialLocal.yaw + socialCamYawOffset;
      const stickAngle = Math.atan2(-socialAnalog.x, -socialAnalog.y);
      const goalYaw = camYaw + stickAngle;
      let dyaw = goalYaw - socialLocal.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      const maxTurnStep = 5.6 * dt;
      socialLocal.yaw += T.MathUtils.clamp(dyaw, -maxTurnStep, maxTurnStep);
      if (socialLocal.yaw > Math.PI) socialLocal.yaw -= Math.PI * 2;
      if (socialLocal.yaw < -Math.PI) socialLocal.yaw += Math.PI * 2;

      const steerTarget = T.MathUtils.clamp(-dyaw * 1.4, -1, 1);
      socialLocal.steer += (steerTarget - socialLocal.steer) * Math.min(1, dt * 11);

      const targetV = 18.0 * clampedMag;
      const dv = targetV - socialLocal.v;
      socialLocal.v += T.MathUtils.clamp(dv, -38 * dt, 38 * dt);

      socialLocal.sx += -Math.sin(socialLocal.yaw) * socialLocal.v * dt;
      socialLocal.sz += -Math.cos(socialLocal.yaw) * socialLocal.v * dt;
    } else {
      socialLocal.steer += (-keyTurn - socialLocal.steer) * Math.min(1, dt * 10);
      socialLocal.yaw += keyTurn * 2.2 * dt;
      if (socialLocal.yaw > Math.PI) socialLocal.yaw -= Math.PI * 2;
      if (socialLocal.yaw < -Math.PI) socialLocal.yaw += Math.PI * 2;

      if (keyFwd > 0 && autoForwardEnabled) autoForwardActive = true;
      if (keyFwd < 0) autoForwardActive = false;
      const targetV =
        keyFwd < 0 ? -9.5 : keyFwd > 0 ? 18.0 : autoForwardActive ? 13.5 : 0;
      const accel = targetV !== 0 ? 38 : 28;
      const dv = targetV - socialLocal.v;
      socialLocal.v += T.MathUtils.clamp(dv, -accel * dt, accel * dt);

      socialLocal.sx += -Math.sin(socialLocal.yaw) * socialLocal.v * dt;
      socialLocal.sz += -Math.cos(socialLocal.yaw) * socialLocal.v * dt;
    }

    if (Math.abs(socialLocal.v) > 2.5 && Math.abs(socialCamYawOffset) > 0.005) {
      socialCamYawOffset *= Math.exp(-dt * 2.2);
    }

    // Batas tepi pulau (radius baru 62m!)
    const r = Math.hypot(socialLocal.sx, socialLocal.sz);
    if (r > ISLAND_RADIUS) {
      const k = ISLAND_RADIUS / r;
      socialLocal.sx *= k;
      socialLocal.sz *= k;
    }

    // Collision solid ringan
    for (const [ox, oz, rad] of SOLIDS) {
      const dx = socialLocal.sx - ox;
      const dz = socialLocal.sz - oz;
      const dist = Math.hypot(dx, dz);
      if (dist < rad && dist > 0.001) {
        socialLocal.sx = ox + (dx / dist) * rad;
        socialLocal.sz = oz + (dz / dist) * rad;
      }
    }

    // Collision lembut pagar labirin pendek Taman Bunga (bisa dilompati jika sy > 1.05!)
    if (socialLocal.sy < 1.05 && socialLocal.sx < -22 && socialLocal.sz < -16) {
      const padR = 1.05;
      for (const w of HEDGE_WALLS) {
        const vx = w.x1 - w.x0,
          vz = w.z1 - w.z0;
        const lenSq = vx * vx + vz * vz;
        const tProj = T.MathUtils.clamp(
          ((socialLocal.sx - w.x0) * vx + (socialLocal.sz - w.z0) * vz) / lenSq,
          0,
          1,
        );
        const cx = w.x0 + vx * tProj;
        const cz = w.z0 + vz * tProj;
        const dx = socialLocal.sx - cx;
        const dz = socialLocal.sz - cz;
        const dist = Math.hypot(dx, dz);
        if (dist < padR && dist > 0.001) {
          socialLocal.sx = cx + (dx / dist) * padR;
          socialLocal.sz = cz + (dz / dist) * padR;
        }
      }
    }

    // Multi-level floor & playful hop + trampoline bounce!
    const floorY = groundHeightAt(socialLocal.sx, socialLocal.sz, socialLocal.sy);
    if (hop && socialLocal.sy <= floorY + 0.08 && socialLocal.vy <= 0) {
      socialLocal.vy = 8.8;
      socialLocal.hopFx = 1;
      cue("jump");
    }
    socialLocal.vy -= 21 * dt;
    socialLocal.sy += socialLocal.vy * dt;
    if (socialLocal.sy <= floorY) {
      socialLocal.sy = floorY;
      socialLocal.vy = 0;
    }

    // Trampolin di Taman Bunga, Pantai Koi, dan Bukit Utara -> lontarkan tinggi!
    for (const tr of SOCIAL_TRAMPOLINES) {
      if (
        socialLocal.sy <= floorY + 0.35 &&
        socialLocal.vy <= 1.0 &&
        Math.hypot(socialLocal.sx - tr.x, socialLocal.sz - tr.z) < tr.r
      ) {
        socialLocal.vy = tr.power;
        socialLocal.hopFx = 1;
        socialLocal.trampolineFx = 1;
        cue("jump");
        break;
      }
    }

    // Auto-trigger Lift Pohon saat berdiri di pad lift di dasar pohon
    if (
      liftCooldown <= 0 &&
      socialLocal.sy < 1.0 &&
      Math.hypot(socialLocal.sx - LIFT_X, socialLocal.sz - LIFT_Z) < 1.9
    ) {
      rideTreehouseLift();
    }
    // Auto-trigger Perosotan saat melangkah ke mulut perosotan di Balkon Lantai 2
    if (
      slideCooldown <= 0 &&
      socialLocal.sy >= 6.4 &&
      Math.hypot(socialLocal.sx - SLIDE_TOP_X, socialLocal.sz - SLIDE_TOP_Z) < 1.75
    ) {
      startTreehouseSlide();
    }

    socialLocal.hopFx = Math.max(0, socialLocal.hopFx - dt * 2.4);
    socialLocal.act =
      socialLocal.sy > floorY + 0.2
        ? 2
        : Math.abs(socialLocal.v) > 1.2
          ? 1
          : 0;
  }

  socialStageBurst = Math.max(0, socialStageBurst - dt);

  // Deteksi Teleport Pad terdekat
  nearTeleportPad = "";
  for (const d of SOCIAL_DISTRICTS) {
    if (Math.hypot(socialLocal.sx - d.padX, socialLocal.sz - d.padZ) < 3.0 && socialLocal.sy < 1.5) {
      nearTeleportPad = d.id;
      break;
    }
  }
  nearTreehouseLift =
    Math.hypot(socialLocal.sx - TH_X, socialLocal.sz - TH_Z) < 21.5 && socialLocal.sy < 5.0;
  onTreehouseBalcony =
    Math.hypot(socialLocal.sx - TH_X, socialLocal.sz - TH_Z) < 9.5 && socialLocal.sy >= 6.2;

  // Deteksi Zona HUD aktif (semua distrik baru + landmark lama)
  const dPantai = Math.hypot(socialLocal.sx + 38, socialLocal.sz - 34);
  const dPasar = Math.hypot(socialLocal.sx - 45, socialLocal.sz - 2);
  const dTaman = Math.hypot(socialLocal.sx + 38, socialLocal.sz + 32);
  const dPohon = Math.hypot(socialLocal.sx - TH_X, socialLocal.sz - TH_Z);
  const dStage = Math.hypot(socialLocal.sx, socialLocal.sz + 21);
  const dPhoto = Math.hypot(socialLocal.sx + 16, socialLocal.sz - 15);
  const dRank = Math.hypot(socialLocal.sx - 21, socialLocal.sz - 5);
  const dPortal = Math.hypot(socialLocal.sx - 15, socialLocal.sz - 20);
  const dPond = Math.hypot(socialLocal.sx + 19, socialLocal.sz + 7);
  const dPlaza = Math.hypot(socialLocal.sx, socialLocal.sz);

  if (dPantai < 21) currentZone = "pantai";
  else if (dPasar < 19) currentZone = "pasar";
  else if (dTaman < 19) currentZone = "taman";
  else if (dPohon < 21.5) currentZone = "pohon";
  else if (dPortal < 5.5) currentZone = "portal";
  else if (dStage < 7.8) currentZone = "stage";
  else if (dPhoto < 6.5) currentZone = "photo";
  else if (dRank < 6.8) currentZone = "rank";
  else if (dPond < 10.5) currentZone = "pond";
  else if (dPlaza < 13.8) currentZone = "plaza";
  else currentZone = "";

  // Update mini games & rotating island events
  stepMiniGame(dt, socialLocal.sx, socialLocal.sy, socialLocal.sz);
  stepIslandEvent(dt, socialLocal.sx, socialLocal.sy, socialLocal.sz, currentZone);

  // Interpolasi teman mabar mulus
  const lerpK = 1 - Math.exp(-dt * 11);
  for (const peer of peers.values()) {
    peer.sx += (peer.tx - peer.sx) * lerpK;
    peer.sz += (peer.tz - peer.sz) * lerpK;
    peer.sy += (peer.ty - peer.sy) * lerpK;
    let dyaw = peer.tyaw - peer.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    peer.yaw += dyaw * lerpK;
    peer.v += (peer.tv - peer.v) * lerpK;
    peer.steer += (peer.tsteer - peer.steer) * lerpK;
  }

  for (const [k, b] of headBubbles) {
    b.left -= dt;
    if (b.left <= 0) headBubbles.delete(k);
  }
}

// ---------- CanvasTexture helpers ----------
function makePosterTexture(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  return tx;
}

function makeSign(
  title: string,
  sub: string,
  accent = "#ffcb54",
  w = 512,
  h = 160,
  bg = "#11213e",
) {
  return makePosterTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = accent;
    c.lineWidth = 10;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#f6372b";
    c.fillRect(14, 14, 22, h - 28);
    c.fillRect(w - 36, 14, 22, h - 28);
    c.textAlign = "center";
    c.fillStyle = "#fff6da";
    c.font = '700 50px "Racing Sans One",sans-serif';
    c.fillText(title, w / 2, h * 0.54, w - 96);
    if (sub) {
      c.fillStyle = accent;
      c.font = '700 26px "Barlow Condensed",sans-serif';
      c.fillText(sub, w / 2, h * 0.83, w - 96);
    }
  });
}

// ---------- Minimap Renderer (2D Canvas HUD) ----------
export function drawSocialMinimap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rMap = Math.min(w, h) * 0.44;
  const toMap = (wx: number, wz: number) => ({
    x: cx + (wx / (ISLAND_RADIUS + 4)) * rMap,
    y: cy + (wz / (ISLAND_RADIUS + 4)) * rMap,
  });

  ctx.clearRect(0, 0, w, h);

  // Latar pulau bulat poster navy & rumput hijau bersih
  ctx.fillStyle = socialEnv.nightWeight > 0.5 ? "#0b1733" : "#142748";
  ctx.beginPath();
  ctx.arc(cx, cy, rMap + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = socialEnv.nightWeight > 0.5 ? "#215a4c" : "#3a9a70";
  ctx.beginPath();
  ctx.arc(cx, cy, rMap, 0, Math.PI * 2);
  ctx.fill();

  // Pantai Koi (pasir kuning & air laut cyan di barat daya)
  const pan = toMap(-38, 34);
  ctx.fillStyle = "#f3d287";
  ctx.beginPath();
  ctx.arc(pan.x, pan.y, rMap * 0.28, 0, Math.PI * 2);
  ctx.fill();
  const sea = toMap(-45, 42);
  ctx.fillStyle = "#21c8e3";
  ctx.beginPath();
  ctx.arc(sea.x, sea.y, rMap * 0.17, 0, Math.PI * 2);
  ctx.fill();

  // Pasar Sakura (ubin merah hangat di timur)
  const pas = toMap(45, 2);
  ctx.fillStyle = "#d95b7a";
  ctx.fillRect(pas.x - rMap * 0.16, pas.y - rMap * 0.18, rMap * 0.32, rMap * 0.36);

  // Taman Bunga (hijau cerah & biru air mancur di barat laut)
  const tam = toMap(-38, -32);
  ctx.fillStyle = "#52d184";
  ctx.beginPath();
  ctx.arc(tam.x, tam.y, rMap * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#48e5ff";
  ctx.beginPath();
  ctx.arc(tam.x, tam.y, rMap * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Rumah Pohon (kanopi sakura di timur laut)
  const poh = toMap(TH_X, TH_Z);
  ctx.fillStyle = "#ff8bb0";
  ctx.beginPath();
  ctx.arc(poh.x, poh.y, rMap * 0.21, 0, Math.PI * 2);
  ctx.fill();

  // Jalan penghubung dari Plaza ke semua distrik
  ctx.strokeStyle = "#ebd7af";
  ctx.lineWidth = Math.max(2, rMap * 0.055);
  ctx.lineCap = "round";
  const plazaPt = toMap(0, 0);
  for (const d of SOCIAL_DISTRICTS) {
    if (d.id === "plaza") continue;
    const pt = toMap(d.x, d.z);
    ctx.beginPath();
    ctx.moveTo(plazaPt.x, plazaPt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }
  // Plaza lingkaran tengah
  ctx.fillStyle = "#fff2d2";
  ctx.beginPath();
  ctx.arc(plazaPt.x, plazaPt.y, rMap * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e52e23";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Target Mini Game / Event aktif di minimap
  if (miniGame.active === "koin") {
    ctx.fillStyle = "#ffcb54";
    for (const c of miniGame.huntCoins) {
      if (c.collected) continue;
      const p = toMap(c.x, c.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (miniGame.active === "sprint") {
    const gate = SPRINT_GATES[miniGame.sprintIdx];
    if (gate) {
      const p = toMap(gate.x, gate.z);
      const pulse = 4.5 + Math.sin(t * 9) * 1.6;
      ctx.strokeStyle = "#ffcb54";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (islandEvent.active === "hartaKarun" && !islandEvent.chestFound) {
    const p = toMap(islandEvent.chestX, islandEvent.chestZ);
    ctx.fillStyle = "#ffcb54";
    ctx.strokeStyle = "#f6372b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.2 + Math.sin(t * 8) * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (islandEvent.active === "paradeNaga") {
    const p = toMap(islandEvent.dragonX, islandEvent.dragonZ);
    ctx.fillStyle = "#f6372b";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Titik distrik + angka shortcut 1-6
  ctx.font = '700 10px "Barlow Condensed",sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const d of SOCIAL_DISTRICTS) {
    const p = toMap(d.x, d.z);
    ctx.fillStyle = "#11213e";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#fff6da";
    ctx.fillText(d.key, p.x, p.y + 0.5);
  }

  // Teman mabar
  for (const peer of peers.values()) {
    const p = toMap(peer.sx, peer.sz);
    ctx.fillStyle = peerBadgeColor(peer.pilot);
    ctx.strokeStyle = "#11213e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Posisi pemain lokal + panah arah hadap
  const me = toMap(socialLocal.sx, socialLocal.sz);
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(-socialLocal.yaw);
  ctx.fillStyle = "#f6372b";
  ctx.strokeStyle = "#fff6da";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -7.2);
  ctx.lineTo(5.2, 5.2);
  ctx.lineTo(0, 2.4);
  ctx.lineTo(-5.2, 5.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Ring tepi minimap
  ctx.strokeStyle = "#ffcb54";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rMap + 2, 0, Math.PI * 2);
  ctx.stroke();
}

// Hit-test tap minimap untuk teleport langsung ke distrik yang diketuk!
export function hitTestMinimapDistrict(
  normX: number, // 0..1
  normY: number, // 0..1
): SocialDistrictId | null {
  const wx = (normX - 0.5) * 2 * ((ISLAND_RADIUS + 4) / 0.88);
  const wz = (normY - 0.5) * 2 * ((ISLAND_RADIUS + 4) / 0.88);
  let best: SocialDistrictId | null = null;
  let bestDist = 18;
  for (const d of SOCIAL_DISTRICTS) {
    const dist = Math.hypot(wx - d.x, wz - d.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = d.id;
    }
  }
  return best;
}

// ---------- 3D Expanded Social Island World Builder ----------
export function createSocialWorld(
  birdTemplate: T.Group,
  gateTemplate: T.Group,
  treeTemplate: T.Group,
  roundShadeTex: T.CanvasTexture,
  craneShadeTex: T.CanvasTexture,
) {
  const scene = new T.Scene();
  const fog = new T.FogExp2(0xffdfb8, 0.0014);
  scene.fog = fog;

  const hemiLight = new T.HemisphereLight(0xfff5de, 0x3b4d82, 1.34);
  scene.add(hemiLight);
  const sunLight = new T.DirectionalLight(0xffe1b0, 2.25);
  sunLight.position.set(42, 48, -56);
  scene.add(sunLight);
  const rimLight = new T.DirectionalLight(0xff9b6b, 0.78);
  rimLight.position.set(-40, 22, 38);
  scene.add(rimLight);

  const fxTex = getFxTextures();
  const ink = 0x11213e;
  const red = 0xe52e23;
  const gold = 0xffcb54;
  const cream = 0xfff4d8;

  const matCache = new Map<number, T.MeshToonMaterial>();
  const toon = (col: number, doubleSide = false) => {
    const key = col + (doubleSide ? 0x1000000 : 0);
    let m = matCache.get(key);
    if (!m) {
      m = new T.MeshToonMaterial({
        color: col,
        side: doubleSide ? T.DoubleSide : T.FrontSide,
      });
      matCache.set(key, m);
    }
    return m;
  };
  const basic = (col: number, opacity = 1) =>
    new T.MeshBasicMaterial({
      color: col,
      transparent: opacity < 1,
      opacity,
      side: T.DoubleSide,
      depthWrite: opacity >= 1,
    });

  const box = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(1, 1, 1, 12);
  const cone = new T.ConeGeometry(1, 1, 8);
  const roofGeo = new T.CylinderGeometry(0.22, 1, 1, 4).rotateY(Math.PI / 4);
  const sph = new T.SphereGeometry(1, 10, 7);
  const leafletGeo = new T.IcosahedronGeometry(1, 0);
  const rockGeo = new T.DodecahedronGeometry(1, 0);

  function addMesh(
    geo: T.BufferGeometry,
    mat: T.Material,
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }

  // --- 1. Dynamic Day/Senja/Malam + Rain Sky Dome ---
  const skyDayTex = makePosterTexture(2048, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, "#134775");
    g.addColorStop(0.18, "#257aa8");
    g.addColorStop(0.34, "#6cc2cf");
    g.addColorStop(0.45, "#ffe9b8");
    g.addColorStop(0.56, "#ffa862");
    g.addColorStop(0.7, "#ffcca4");
    g.addColorStop(1, "#ffe4c2");
    c.fillStyle = g;
    c.fillRect(0, 0, 2048, 1024);

    let seed = 4219;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 64; i++) {
      const sx = rnd() * 2048;
      const sy = 90 + rnd() * 310;
      const len = 60 + rnd() * 170;
      c.fillStyle = sy < 230 ? "rgba(235,252,255,0.22)" : "rgba(255,244,212,0.34)";
      c.beginPath();
      c.ellipse(sx, sy, len, 2 + rnd() * 5, -0.04, 0, Math.PI * 2);
      c.fill();
    }

    const drawFuji = (fx: number, fy: number, sc: number) => {
      c.save();
      c.translate(fx, fy);
      c.scale(sc, sc);
      c.fillStyle = "#192d4f";
      c.beginPath();
      c.moveTo(-258, 134);
      c.lineTo(-46, -4);
      c.lineTo(46, -4);
      c.lineTo(258, 134);
      c.closePath();
      c.fill();
      c.fillStyle = "#2b5682";
      c.beginPath();
      c.moveTo(-248, 134);
      c.lineTo(-42, 0);
      c.lineTo(42, 0);
      c.lineTo(248, 134);
      c.closePath();
      c.fill();
      for (let i = 0; i < 12; i++) {
        const u = -1 + (i / 11) * 2;
        c.fillStyle = i % 3 === 0 ? "#1b3d64" : i % 2 ? "#3e709c" : "#224a74";
        c.beginPath();
        c.moveTo(u * 30, 0);
        c.lineTo(u * 235, 134);
        c.lineTo(u * 235 + 26, 134);
        c.closePath();
        c.fill();
      }
      c.fillStyle = "#fff7de";
      c.beginPath();
      c.moveTo(-108, 52);
      c.lineTo(-42, 0);
      c.lineTo(42, 0);
      c.lineTo(108, 52);
      c.lineTo(74, 38);
      c.lineTo(54, 62);
      c.lineTo(24, 38);
      c.lineTo(2, 66);
      c.lineTo(-22, 39);
      c.lineTo(-56, 62);
      c.lineTo(-78, 40);
      c.closePath();
      c.fill();
      c.restore();
    };
    drawFuji(520, 398, 1.02);
    drawFuji(1715, 425, 0.72);

    const paintHorizonBand = (
      yBase: number,
      rad: number,
      rim: string,
      top: string,
      mid: string,
      shade: string,
    ) => {
      const puffs: [number, number, number, number][] = [];
      for (let x = -rad; x <= 2048 + rad; x += rad * 0.65) {
        const rr = rad * (0.68 + rnd() * 0.55);
        puffs.push([x, yBase + (rnd() - 0.5) * rad * 0.35, rr * 1.15, rr]);
      }
      for (const [x, y, rx, ry] of puffs) {
        c.fillStyle = rim;
        c.beginPath();
        c.ellipse(x, y, rx + 2, ry + 2.5, 0, 0, Math.PI * 2);
        c.fill();
      }
      for (const [x, y, rx, ry] of puffs) {
        c.fillStyle = top;
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        c.fill();
      }
      for (const [x, y, rx, ry] of puffs) {
        c.fillStyle = mid;
        c.beginPath();
        c.ellipse(x, y + ry * 0.22, rx, ry * 0.85, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = shade;
        c.beginPath();
        c.ellipse(x - 10, y + ry * 0.45, rx * 0.92, ry * 0.58, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = mid;
      c.fillRect(0, yBase + rad * 0.55, 2048, 1024 - (yBase + rad * 0.55));
    };
    paintHorizonBand(545, 52, "#ba7c70", "#fff7de", "#ffdeb5", "#eca688");
    paintHorizonBand(632, 74, "#cf8a74", "#fff4d2", "#ffd2a0", "#ea9a7d");
  });
  skyDayTex.wrapS = T.RepeatWrapping;

  const skyUniforms = {
    uDayMap: { value: skyDayTex },
    uDusk: { value: 0 },
    uNight: { value: 0 },
    uRain: { value: 0 },
    uTime: { value: 0 },
  };
  const skyDome = new T.Mesh(
    new T.SphereGeometry(280, 32, 18),
    new T.ShaderMaterial({
      uniforms: skyUniforms,
      side: T.BackSide,
      fog: false,
      vertexShader: `varying vec2 vUv;varying vec3 vDir;
        void main(){vUv=uv;vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D uDayMap;uniform float uDusk;uniform float uNight;uniform float uRain;uniform float uTime;
        varying vec2 vUv;varying vec3 vDir;
        float hash21(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
        void main(){
          vec3 dayCol = texture2D(uDayMap, vUv).rgb;
          float h = clamp(vDir.y, -0.2, 1.0);
          // Senja poster palette (ungu senja + oranye keemasan hangat)
          vec3 duskSky = mix(vec3(0.95, 0.42, 0.25), vec3(0.16, 0.12, 0.36), smoothstep(-0.04, 0.55, h));
          vec3 duskCol = mix(dayCol * vec3(1.06, 0.66, 0.52), duskSky, 0.52);
          // Malam poster indigo bersih + bintang berkedip tajam
          vec3 nightSky = mix(vec3(0.08, 0.14, 0.32), vec3(0.02, 0.04, 0.13), smoothstep(-0.02, 0.62, h));
          vec3 nightCol = mix(dayCol * vec3(0.16, 0.22, 0.42), nightSky, 0.64);
          if(uNight > 0.08 && h > 0.04){
            vec2 gv = floor(vUv * vec2(170.0, 85.0));
            float rnd = hash21(gv);
            if(rnd > 0.962){
              vec2 lv = fract(vUv * vec2(170.0, 85.0)) - 0.5;
              float star = smoothstep(0.32, 0.04, length(lv));
              float tw = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 4.0) + rnd * 50.0);
              vec3 sCol = rnd > 0.985 ? vec3(1.0, 0.92, 0.66) : vec3(0.84, 0.95, 1.0);
              nightCol += sCol * star * tw * uNight * smoothstep(0.04, 0.18, h) * (1.0 - uRain * 0.65);
            }
          }
          vec3 col = dayCol * max(0.0, 1.0 - uDusk - uNight) + duskCol * uDusk + nightCol * uNight;
          // Nuansa awan mendung saat hujan (tetap bersih, bukan kusam abu)
          vec3 rainTint = mix(vec3(0.28, 0.37, 0.52), vec3(0.07, 0.11, 0.22), uNight);
          col = mix(col, mix(col * 0.62, rainTint, 0.46), uRain * 0.85);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  scene.add(skyDome);

  // Matahari 3D & Bulan 3D (muncul sesuai siklus siang/senja/malam!)
  const sunDisc = new T.Group();
  addMesh(new T.CircleGeometry(15, 32), basic(0xff4224), sunDisc, 0, 0, 0);
  addMesh(new T.RingGeometry(15, 16.5, 32), basic(0xfff7db), sunDisc, 0, 0, -0.1);
  addMesh(new T.CircleGeometry(24, 32), basic(0xffe8b0, 0.25), sunDisc, 0, 0, -0.2);
  scene.add(sunDisc);

  const moonDisc = new T.Group();
  addMesh(new T.CircleGeometry(13, 32), basic(0xfff7dd), moonDisc, 0, 0, 0);
  addMesh(new T.CircleGeometry(21, 32), basic(0x9ee0ff, 0.22), moonDisc, 0, 0, -0.2);
  scene.add(moonDisc);

  // --- 2. Expanded Main Island (Radius 65.5m grass cap, faceted cliff underside) ---
  const island = new T.Group();
  scene.add(island);

  const grassTex = makePosterTexture(1024, 1024, (c) => {
    const rg = c.createRadialGradient(512, 512, 95, 512, 512, 512);
    rg.addColorStop(0, "#50b37c");
    rg.addColorStop(0.48, "#3e9e72");
    rg.addColorStop(0.8, "#2b8264");
    rg.addColorStop(0.95, "#1f6657");
    rg.addColorStop(1, "#184b47");
    c.fillStyle = rg;
    c.fillRect(0, 0, 1024, 1024);

    let s = 9173;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 65; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 110 + rnd() * 355;
      const rad = 32 + rnd() * 64;
      c.fillStyle = i % 2 ? "rgba(130,224,148,0.16)" : "rgba(18,74,64,0.14)";
      c.beginPath();
      c.ellipse(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, rad, rad * 0.72, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < 1200; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 95 + Math.sqrt(rnd()) * 395;
      const gx = 512 + Math.cos(a) * d;
      const gy = 512 + Math.sin(a) * d;
      c.strokeStyle =
        i % 3 === 0 ? "rgba(18,74,60,0.42)" : i % 2 ? "rgba(148,232,146,0.4)" : "rgba(98,198,128,0.38)";
      c.lineWidth = 2;
      c.lineCap = "round";
      const h = 5 + rnd() * 8;
      for (let b = -1; b <= 1; b++) {
        c.beginPath();
        c.moveTo(gx + b * 2.5, gy);
        c.lineTo(gx + b * 5, gy - h);
        c.stroke();
      }
    }
    for (let i = 0; i < 420; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 100 + rnd() * 388;
      c.fillStyle =
        i % 3 === 0 ? "#ff9bb5" : i % 3 === 1 ? "#ffd8e4" : i % 5 === 0 ? "#ffdf78" : "#fff7dc";
      c.beginPath();
      c.ellipse(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, 2.4, 1.4, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }
    // Stone garden border ring near edge
    c.strokeStyle = "rgba(25,52,72,0.38)";
    c.lineWidth = 10;
    c.beginPath();
    c.arc(512, 512, 492, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "rgba(176,228,166,0.3)";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(512, 512, 480, 0, Math.PI * 2);
    c.stroke();
  });
  grassTex.anisotropy = 8;

  const grassSideMat = toon(0x28785d);
  const grassTopMat = new T.MeshToonMaterial({ map: grassTex });
  const topGrass = new T.Mesh(
    new T.CylinderGeometry(65.5, 63.2, 2.6, 48),
    [grassSideMat, grassTopMat, grassSideMat],
  );
  topGrass.position.y = -1.3;
  island.add(topGrass);

  // Faceted rocky cliff underside
  const cliffUpper = new T.Mesh(
    new T.CylinderGeometry(63.2, 42, 18, 20),
    toon(0x2e3b5c),
  );
  cliffUpper.position.y = -11.4;
  island.add(cliffUpper);
  const cliffLower = new T.Mesh(
    new T.ConeGeometry(42, 32, 16),
    toon(0x1f2a47),
  );
  cliffLower.rotation.x = Math.PI;
  cliffLower.position.y = -36;
  island.add(cliffLower);

  // Static toon batching container + contact shadow queue
  const staticBatchGroup = new T.Group();
  island.add(staticBatchGroup);
  const shadowSpecs: [number, number, number, number, number][] = [];
  function queueShadow(x: number, z: number, rx: number, rz = rx, y = 0.085) {
    shadowSpecs.push([x, y, z, rx, rz]);
  }

  // Rapi perimeter boulders, stone lanterns, & floral bushes along r ~61..63.8 (skipping Pantai sea bay!)
  const bushCols = [0x227866, 0x359c78, 0x1a5f59];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + 0.08;
    const rad = 62.6 + (i % 2) * 1.1;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    // Biarkan bibir laut Pantai Koi terbuka di barat daya
    if (rx < -24 && rz > 20) continue;
    if (i % 3 === 0) {
      const rk = addMesh(
        rockGeo,
        toon(i % 2 ? 0x455575 : 0x354361),
        staticBatchGroup,
        rx,
        0.65,
        rz,
        1.9 + (i % 3) * 0.45,
        1.0 + (i % 2) * 0.45,
        1.7 + (i % 2) * 0.4,
      );
      rk.rotation.set(i * 0.4, i * 1.1, i * 0.2);
    } else {
      addMesh(sph, toon(bushCols[i % bushCols.length]), staticBatchGroup, rx, 0.7, rz, 2.2, 1.3, 2.0);
      addMesh(
        sph,
        toon(i % 2 ? 0xff89ab : 0xffcb54),
        staticBatchGroup,
        rx + Math.cos(a + 0.5) * 0.9,
        1.45,
        rz + Math.sin(a + 0.5) * 0.9,
        0.52,
        0.46,
        0.52,
      );
    }
  }

  // Multi-puff 3D clouds drifting below the expanded island (1 draw call!)
  type CloudSpec = { baseAng: number; rad: number; y: number; spd: number; sc: number };
  const cloudSpecs: CloudSpec[] = [];
  const CLOUD_PUFFS: [number, number, number, number, number, number, number][] = [
    [0, -0.8, 0, 8.8, 2.6, 6.2, 0xffd7b0],
    [-4.2, 0.4, 0.6, 5.0, 2.9, 4.5, 0xfff7e2],
    [0.6, 1.4, -0.3, 5.8, 3.6, 5.0, 0xfff9ea],
    [5.0, 0.3, 0.4, 4.6, 2.6, 4.1, 0xfff5db],
    [-1.8, 0.5, -2.6, 4.4, 2.5, 3.8, 0xffe6c4],
  ];
  for (let i = 0; i < 16; i++) {
    cloudSpecs.push({
      baseAng: (i / 16) * Math.PI * 2,
      rad: 84 + (i % 3) * 16,
      y: -9.5 - (i % 3) * 4.2,
      spd: 0.007 + (i % 3) * 0.003,
      sc: 0.95 + (i % 4) * 0.24,
    });
  }
  const cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.93 });
  const cloudInst = new T.InstancedMesh(sph, cloudMat, cloudSpecs.length * CLOUD_PUFFS.length);
  cloudInst.frustumCulled = false;
  cloudInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  {
    const cCol = new T.Color();
    let ci = 0;
    for (let i = 0; i < cloudSpecs.length; i++) {
      for (const p of CLOUD_PUFFS) cloudInst.setColorAt(ci++, cCol.setHex(p[6]));
    }
    if (cloudInst.instanceColor) cloudInst.instanceColor.needsUpdate = true;
  }
  island.add(cloudInst);
  const cloudTmpObj = new T.Object3D();
  const cloudParentObj = new T.Object3D();
  const cloudMatTmp = new T.Matrix4();

  // --- Helper: Stylized Poster Sakura Trees ---
  const canopyPoints: T.Vector3[][] = [[], [], []];
  const canopyMats = [0, 1, 2].map(
    (k) =>
      new T.MeshBasicMaterial({
        map: flowers(k, 0),
        alphaTest: 0.46,
        side: T.DoubleSide,
      }),
  );
  function styleTree(raw: T.Group, kind: number) {
    const tr = raw.clone();
    const pal = [
      [0xe65a88, 0xff93b0, 0xffd5de],
      [0xf2769f, 0xffadc2, 0xfff0f4],
      [0x196973, 0x2a8e84, 0x5eb88d],
    ][kind % 3];
    tr.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.material = o.material.clone();
      if (/Crown|Bloom/.test(o.name)) {
        o.geometry = leafletGeo;
        o.scale.multiplyScalar(0.45);
        o.material.color.setHex(pal[o.name === "Crown" ? 2 : Math.round(o.position.y * 5) % 2]);
      } else {
        o.material.color.setHex(0x4b2938);
      }
    });
    return tr;
  }
  function registerTreeCanopy(tr: T.Group, kind: number) {
    tr.updateWorldMatrix(true, true);
    let bi = 0;
    tr.traverse((o) => {
      if (!(o instanceof T.Mesh) || !/Crown|Bloom/.test(o.name)) return;
      if (o.name === "Crown" || bi++ % 2 === 0) {
        canopyPoints[kind % 3].push(o.getWorldPosition(new T.Vector3()));
      }
    });
  }

  // --- 3. Central Plaza (0, 0) + Connecting Flagstone Roads to ALL Districts ---
  const plazaTex = makePosterTexture(1024, 1024, (c) => {
    const pg = c.createRadialGradient(512, 512, 80, 512, 512, 512);
    pg.addColorStop(0, "#fff2d2");
    pg.addColorStop(0.6, "#f2ddb2");
    pg.addColorStop(0.92, "#dfc494");
    pg.addColorStop(1, "#c2a272");
    c.fillStyle = pg;
    c.fillRect(0, 0, 1024, 1024);

    c.save();
    c.translate(512, 512);
    for (let ring = 0; ring < 3; ring++) {
      const rIn = 185 + ring * 82;
      const rOut = rIn + 78;
      const segs = 16 + ring * 8;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        c.fillStyle =
          (i + ring) % 3 === 0 ? "rgba(255,250,235,0.22)" : (i + ring) % 2 ? "rgba(184,142,88,0.12)" : "rgba(17,33,62,0.05)";
        c.beginPath();
        c.arc(0, 0, rOut, a0, a1);
        c.arc(0, 0, rIn, a1, a0, true);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(38,48,74,0.26)";
        c.lineWidth = 3;
        c.stroke();
      }
    }
    c.restore();

    c.strokeStyle = "#11213e";
    c.lineWidth = 22;
    c.beginPath();
    c.arc(512, 512, 480, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#e52e23";
    c.lineWidth = 34;
    c.beginPath();
    c.arc(512, 512, 442, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#ffcb54";
    c.lineWidth = 8;
    c.beginPath();
    c.arc(512, 512, 418, 0, Math.PI * 2);
    c.stroke();

    c.fillStyle = "#11213e";
    c.beginPath();
    c.arc(512, 512, 174, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ffcb54";
    c.lineWidth = 9;
    c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.save();
      c.translate(512, 512);
      c.rotate(a);
      c.fillStyle = i % 2 === 0 ? "#ffcb54" : "#fff2c2";
      c.beginPath();
      c.moveTo(0, i % 2 === 0 ? -156 : -122);
      c.lineTo(24, -34);
      c.lineTo(0, 0);
      c.lineTo(-24, -34);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.fillStyle = "#f6372b";
    c.beginPath();
    c.arc(512, 512, 44, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#fff6da";
    c.lineWidth = 6;
    c.stroke();
  });
  plazaTex.anisotropy = 8;

  addMesh(new T.CylinderGeometry(11.45, 11.85, 0.2, 40), toon(0x3a4766), island, 0, 0.04, 0);
  const plazaMesh = new T.Mesh(
    new T.CylinderGeometry(10.95, 11.2, 0.24, 40),
    [toon(0x4b5775), new T.MeshToonMaterial({ map: plazaTex }), toon(0x4b5775)],
  );
  plazaMesh.position.y = 0.08;
  island.add(plazaMesh);

  const pathTex = makePosterTexture(512, 512, (c) => {
    c.fillStyle = "#48546d";
    c.fillRect(0, 0, 512, 512);
    let ps = 2311;
    const pr = () => (ps = (ps * 16807) % 2147483647) / 2147483647;
    const tones = ["#ebd7af", "#e3ca9c", "#f3e2be", "#d8be8f", "#e8d2a6"];
    const rows = 8;
    const rh = 512 / rows;
    for (let row = 0; row < rows; row++) {
      const cols = row % 2 === 0 ? 4 : 3;
      const cw = 512 / cols;
      const offset = row % 2 === 0 ? 0 : cw * 0.45;
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        const y = row * rh;
        c.fillStyle = tones[Math.floor(pr() * tones.length)];
        c.beginPath();
        c.roundRect(x + 4.5, y + 4.5, cw - 9, rh - 9, 7);
        c.fill();
        c.fillStyle = "rgba(255,252,240,0.3)";
        c.fillRect(x + 8, y + 6, cw - 16, 5);
      }
    }
    for (const ex of [0, 488]) {
      c.fillStyle = "#2b3754";
      c.fillRect(ex, 0, 24, 512);
      c.fillStyle = "#526387";
      c.fillRect(ex + 4, 0, 16, 512);
    }
  });
  pathTex.wrapS = pathTex.wrapT = T.RepeatWrapping;
  pathTex.anisotropy = 8;

  // Helper jalan batu penghubung dari (x1,z1) ke (x2,z2)
  function addRoad(x1: number, z1: number, x2: number, z2: number, width = 3.8) {
    const dx = x2 - x1,
      dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const texClone = pathTex.clone();
    texClone.needsUpdate = true;
    texClone.repeat.set(1, Math.max(1, Math.round(len / width)));
    const pMat = new T.MeshToonMaterial({ map: texClone });
    const sideMat = toon(0x364362);
    const p = new T.Mesh(box, [sideMat, sideMat, pMat, sideMat, sideMat, sideMat]);
    p.position.set((x1 + x2) * 0.5, 0.05, (z1 + z2) * 0.5);
    p.scale.set(width, 0.12, len);
    p.rotation.y = Math.atan2(dx, dz);
    island.add(p);
  }

  // Jalan inner & jalan utama ke semua 4 distrik baru!
  addRoad(0, 10, 0, 26, 4.3); // Plaza -> Torii Selatan
  addRoad(0, -10, 0, -18, 4.3); // Plaza -> Panggung Emot
  addRoad(10, 2, 21, 5, 3.3); // Plaza -> Papan Rank
  addRoad(10, 11, 15, 20, 3.2); // Plaza -> Portal Menu
  addRoad(-8, -3, -15, -6, 3.2); // Plaza -> Kolam
  addRoad(-8, 7, -30, 27, 4.0); // Plaza -> Area Foto -> PANTAI KOI!
  addRoad(10, 1, 34, 2, 4.2); // Plaza -> PASAR SAKURA!
  addRoad(-8, -7, -28, -24, 4.0); // Plaza -> TAMAN BUNGA!
  addRoad(8, -7, 29, -27, 4.0); // Plaza -> RUMAH POHON!
  // Jalan lingkar antar distrik
  addRoad(-27, -23, 0, -21, 3.2); // Taman -> Panggung
  addRoad(0, -21, 27, -26, 3.2); // Panggung -> Rumah Pohon
  addRoad(36, -24, 42, -8, 3.2); // Rumah Pohon -> Pasar Sakura

  // --- Papan Petunjuk Arah di Plaza (7.5, 9.5) ke semua distrik ---
  const dirPost = new T.Group();
  dirPost.position.set(7.5, 0, 9.5);
  addMesh(cyl, toon(0x4a2926), staticBatchGroup, 7.5, 2.2, 9.5, 0.22, 4.4, 0.22);
  addMesh(sph, toon(gold), staticBatchGroup, 7.5, 4.5, 9.5, 0.28, 0.28, 0.28);
  const arrowSigns: [string, string, number, number][] = [
    ["PANTAI KOI →", "#21e6e3", 3.9, 0.65],
    ["PASAR SAKURA →", "#ff7bac", 3.3, -0.05],
    ["TAMAN BUNGA →", "#46dc82", 2.7, 2.35],
    ["RUMAH POHON →", "#ff9b27", 2.1, -0.82],
  ];
  for (const [label, col, y, rot] of arrowSigns) {
    const tex = makePosterTexture(320, 72, (c) => {
      c.fillStyle = "#11213e";
      c.fillRect(0, 0, 320, 72);
      c.strokeStyle = col;
      c.lineWidth = 6;
      c.strokeRect(4, 4, 312, 64);
      c.fillStyle = "#fff6da";
      c.font = '700 30px "Barlow Condensed",sans-serif';
      c.textAlign = "center";
      c.fillText(label, 160, 46);
    });
    const m = new T.Mesh(
      new T.PlaneGeometry(2.8, 0.62),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
    );
    m.position.set(0, y, 0);
    m.rotation.y = rot;
    dirPost.add(m);
  }
  island.add(dirPost);
  queueShadow(7.5, 9.5, 1.4, 1.4);

  // --- Shared glowing shoji material + night lantern halo anchors ---
  const shojiTex = makePosterTexture(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#fff5ba");
    g.addColorStop(0.55, "#ffd466");
    g.addColorStop(1, "#ff9e3b");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#3a1d2a";
    c.lineWidth = 10;
    c.strokeRect(5, 5, 246, 246);
    c.lineWidth = 6;
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(i * 64, 0);
      c.lineTo(i * 64, 256);
      c.moveTo(0, i * 64);
      c.lineTo(256, i * 64);
      c.stroke();
    }
  });
  const shojiMat = new T.MeshBasicMaterial({ map: shojiTex });
  const nightGlowAnchors: [number, number, number, number][] = []; // [x, y, z, colorHex]

  // --- 4. Grand Crimson Torii Gate (South 0, 24) ---
  const southTorii = gateTemplate.clone();
  southTorii.position.set(0, 0, 24);
  southTorii.scale.set(1.15, 1.05, 1.15);
  staticBatchGroup.add(southTorii);
  queueShadow(-6.4, 24, 3.2, 2.8);
  queueShadow(6.4, 24, 3.2, 2.8);
  const welcomeBanner = new T.Mesh(
    new T.PlaneGeometry(6.6, 1.7),
    new T.MeshBasicMaterial({
      map: makeSign("SOCIAL ISLAND", "PULAU SANTAI • 4 DISTRIK BARU"),
      side: T.DoubleSide,
    }),
  );
  welcomeBanner.position.set(0, 5.2, 23.6);
  island.add(welcomeBanner);

  // --- 5. Illustrated Sakura & Pine Trees across the expanded island ---
  const treeSpots: [number, number, number, number][] = [
    [-25, 4, 1.55, 0],
    [-19, 25, 1.4, 1],
    [-11, -24, 1.52, 0],
    [12, -25, 1.48, 1],
    [27, -7, 1.55, 0],
    [25, 16, 1.38, 1],
    [-8, 25, 1.38, 0],
    [-28, -16, 1.45, 2],
    [28, -20, 1.35, 2],
    // Pohon perimeter distrik baru
    [-54, 12, 1.55, 0],
    [-14, 48, 1.5, 1],
    [16, 46, 1.55, 0],
    [42, 34, 1.5, 2],
    [56, 18, 1.45, 0],
    [56, -20, 1.5, 1],
    [16, -48, 1.52, 0],
    [-16, -50, 1.55, 1],
    [-54, -14, 1.48, 2],
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, sc, kind] = treeSpots[i];
    const tr = styleTree(treeTemplate, kind);
    tr.position.set(tx, 0, tz);
    tr.scale.setScalar(sc);
    tr.rotation.y = i * 1.15;
    staticBatchGroup.add(tr);
    registerTreeCanopy(tr, kind);
    queueShadow(tx, tz, 4.4 * sc, 4.0 * sc);
  }

  // --- 6. Multi-Story Pagoda (18, -15) ---
  const pagoda = new T.Group();
  pagoda.position.set(18, 0, -15);
  const pagodaWindows = new T.Group();
  pagodaWindows.position.set(18, 0, -15);
  island.add(pagodaWindows);
  queueShadow(18, -15, 7.8, 7.6);
  addMesh(box, toon(0x2c3754), pagoda, 0, 0.3, 0, 8.8, 0.6, 8.8);
  addMesh(box, toon(0x465578), pagoda, 0, 0.72, 0, 7.8, 0.34, 7.8);
  for (let lv = 0; lv < 4; lv++) {
    const w = 5.9 - lv * 1.02;
    const h = lv === 3 ? 2.1 : 2.65;
    const y = 2.1 + lv * 3.05;
    addMesh(box, toon(0xb52527), pagoda, 0, y, 0, w, h, w);
    for (const s of [-1, 1]) {
      addMesh(box, shojiMat, pagodaWindows, 0, y - 0.05, s * (w * 0.505), w * 0.46, h * 0.48, 0.1);
      addMesh(box, shojiMat, pagodaWindows, s * (w * 0.505), y - 0.05, 0, 0.1, h * 0.48, w * 0.46);
    }
    nightGlowAnchors.push([18, y, -15 + w * 0.58, 0xffb847]);
    addMesh(box, toon(0xff7838), pagoda, 0, y + h * 0.46, 0, w * 1.42, 0.22, w * 1.42);
    addMesh(roofGeo, toon(ink), pagoda, 0, y + h * 0.5 + 0.85, 0, w * 1.28, 1.85, w * 1.28);
  }
  addMesh(cone, toon(gold), pagoda, 0, 14.3, 0, 0.36, 2.8, 0.36);
  addMesh(sph, basic(0xfff5b8), pagodaWindows, 0, 15.85, 0, 0.38, 0.38, 0.38);
  staticBatchGroup.add(pagoda);

  // --- 7. Koi Pond & Waterfall (-19, -7) ---
  const pondGroup = new T.Group();
  pondGroup.position.set(-19, 0, -7);
  queueShadow(-19, -7, 11.2, 8.8, 0.05);
  const pondRim = new T.Mesh(new T.CylinderGeometry(8.7, 9.3, 0.36, 28), toon(0x3a4966));
  pondRim.scale.set(1.16, 1, 0.86);
  pondRim.position.y = 0.08;
  pondGroup.add(pondRim);
  const pondStatic = new T.Group();
  pondStatic.position.set(-19, 0, -7);
  staticBatchGroup.add(pondStatic);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    addMesh(
      rockGeo,
      toon(i % 2 ? 0x3b4a68 : 0x526485),
      pondStatic,
      Math.cos(a) * 9.8,
      0.34,
      Math.sin(a) * 7.4,
      1.05,
      0.6,
      0.95,
    );
  }
  const pondUniforms = { uTime: { value: 0 }, uNight: { value: 0 } };
  const pondMat = new T.ShaderMaterial({
    uniforms: pondUniforms,
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float uTime;uniform float uNight;varying vec2 vUv;
      void main(){
        vec2 p=(vUv-.5)*2.;
        float d=length(p);
        float w=sin(vUv.x*28.+uTime*2.8)+cos(vUv.y*26.-uTime*2.2);
        vec3 deep=mix(vec3(.07,.45,.66),vec3(.04,.16,.34),uNight);
        vec3 shallow=mix(vec3(.22,.84,.88),vec3(.11,.42,.58),uNight);
        vec3 base=mix(deep,shallow,smoothstep(0.,.95,d)*.65+smoothstep(-1.2,1.6,w)*.35);
        float caustic=smoothstep(1.35,2.05,sin(vUv.x*54.+uTime*3.6)+cos(vUv.y*50.-uTime*2.9));
        float shoreFoam=smoothstep(.84,.98,d)*(.55+.45*sin(atan(p.y,p.x)*14.+uTime*2.6));
        vec3 col=base+vec3(.24,.42,.42)*caustic+vec3(.92,.99,1.)*shoreFoam*.65;
        gl_FragColor=vec4(col,0.95);
      }`,
    transparent: true,
  });
  const pondWater = new T.Mesh(new T.CircleGeometry(8.2, 32), pondMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(1.13, 0.83, 1);
  pondWater.position.y = 0.28;
  pondGroup.add(pondWater);
  const koiFish: T.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const kf = new T.Group();
    addMesh(sph, basic(i % 2 ? 0xff5126 : 0xfff3d4), kf, 0, 0.34, 0, 0.24, 0.15, 0.58);
    addMesh(cone, basic(i % 2 ? 0xffcb54 : 0xf6372b), kf, 0, 0.34, 0.62, 0.2, 0.42, 0.2).rotation.x = -Math.PI / 2;
    pondGroup.add(kf);
    koiFish.push(kf);
  }
  addMesh(cyl, toon(0x364769), pondStatic, -5.2, 3.8, -5.5, 4.8, 8.0, 4.3);
  addMesh(cyl, toon(0x44a67a), pondStatic, -5.2, 7.85, -5.5, 5.1, 0.78, 4.5);
  const fallUniforms = { uTime: { value: 0 } };
  const waterfall = new T.Mesh(
    new T.PlaneGeometry(3.8, 7.9),
    new T.ShaderMaterial({
      uniforms: fallUniforms,
      side: T.DoubleSide,
      transparent: true,
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float uTime;varying vec2 vUv;
        void main(){
          float edge=smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x);
          float s1=sin(vUv.x*22.+sin(vUv.y*10.+uTime*8.5))*.5+.5;
          float s2=sin(vUv.x*38.-uTime*2.+vUv.y*16.+uTime*12.)*.5+.5;
          float c=smoothstep(.34,.92,s1*.6+s2*.5);
          vec3 col=mix(vec3(.2,.84,.96),vec3(.98,1.,1.),clamp(c*.68+smoothstep(.32,0.,vUv.y)*.9,0.,1.));
          gl_FragColor=vec4(col,edge*.94);
        }`,
    }),
  );
  waterfall.position.set(-2.35, 4.0, -2.0);
  waterfall.rotation.y = 0.72;
  pondGroup.add(waterfall);
  const plungeFoam = new T.Mesh(
    new T.CircleGeometry(2.6, 20),
    new T.MeshBasicMaterial({ color: 0xf4ffff, map: fxTex.puff, transparent: true, opacity: 0.88, depthWrite: false }),
  );
  plungeFoam.rotation.x = -Math.PI / 2;
  plungeFoam.position.set(-2.0, 0.34, -1.7);
  pondGroup.add(plungeFoam);
  island.add(pondGroup);

  // --- 8. Panggung Emot (0, -21), Area Foto (-16, 15), Papan Rank (21, 5), Portal (15, 20) ---
  const stageGroup = new T.Group();
  stageGroup.position.set(0, 0, -21);
  queueShadow(0, -21, 8.6, 8.2);
  addMesh(new T.CylinderGeometry(6.9, 7.6, 0.7, 12), toon(0xb82424), stageGroup, 0, 0.35, 0);
  addMesh(new T.CylinderGeometry(6.35, 6.35, 0.1, 12), toon(0xffe7b0), stageGroup, 0, 0.7, 0);
  addMesh(box, toon(0xd4a464), stageGroup, 0, 0.22, 6.8, 3.8, 0.44, 1.5);
  for (const s of [-1, 1]) {
    addMesh(cyl, toon(red), stageGroup, s * 4.8, 3.2, -3.5, 0.26, 5.7, 0.26);
    addMesh(sph, basic(gold), stageGroup, s * 4.8, 6.25, -3.5, 0.38, 0.38, 0.38);
  }
  const stageSign = new T.Mesh(
    new T.PlaneGeometry(8.8, 2.0),
    new T.MeshBasicMaterial({ map: makeSign("PANGGUNG EMOT", "TAMPIL & BEREMOT BARENG!", "#ffcb54"), side: T.DoubleSide }),
  );
  stageSign.position.set(0, 5.3, -3.5);
  stageGroup.add(stageSign);
  const stageRing = new T.Mesh(new T.RingGeometry(5.6, 6.15, 36), basic(0xffcb54, 0.86));
  stageRing.rotation.x = -Math.PI / 2;
  stageRing.position.y = 0.76;
  stageGroup.add(stageRing);
  island.add(stageGroup);

  const photoGroup = new T.Group();
  photoGroup.position.set(-16, 0, 15);
  photoGroup.rotation.y = 0.65;
  queueShadow(-16, 15, 4.6, 3.2);
  addMesh(box, toon(0x8c472b), photoGroup, 0, 0.72, 0, 4.4, 0.22, 1.15);
  addMesh(box, toon(0x8c472b), photoGroup, 0, 1.32, -0.48, 4.4, 0.8, 0.18);
  for (const s of [-3.1, 3.1]) addMesh(cyl, toon(red), photoGroup, s, 2.2, -1.1, 0.2, 4.4, 0.2);
  addMesh(box, toon(red), photoGroup, 0, 4.3, -1.1, 6.8, 0.34, 0.34);
  const photoSign = new T.Mesh(
    new T.PlaneGeometry(4.4, 1.15),
    new T.MeshBasicMaterial({ map: makeSign("AREA FOTO", "MODE FOTO • POSE!", "#21e6e3"), side: T.DoubleSide }),
  );
  photoSign.position.set(0, 4.95, -1.1);
  photoGroup.add(photoSign);
  island.add(photoGroup);

  // Papan Rank Global (21, 5)
  const rankGroup = new T.Group();
  rankGroup.position.set(21, 0, 5);
  rankGroup.rotation.y = -Math.PI * 0.44;
  queueShadow(21, 5, 4.2, 2.6);
  for (const s of [-2.8, 2.8]) addMesh(cyl, toon(0x4a2926), rankGroup, s, 2.4, 0, 0.22, 4.8, 0.22);
  addMesh(box, toon(ink), rankGroup, 0, 2.9, 0, 6.4, 3.8, 0.28);
  addMesh(roofGeo, toon(ink), rankGroup, 0, 5.25, 0, 5.2, 1.25, 1.9);
  const rankCanvas = document.createElement("canvas");
  rankCanvas.width = 512;
  rankCanvas.height = 320;
  const rankTex = new T.CanvasTexture(rankCanvas);
  rankTex.colorSpace = T.SRGBColorSpace;
  const rankFace = new T.Mesh(new T.PlaneGeometry(5.9, 3.35), new T.MeshBasicMaterial({ map: rankTex }));
  rankFace.position.set(0, 2.9, 0.16);
  rankGroup.add(rankFace);
  island.add(rankGroup);

  function paintRankBoard(entries: LeaderboardEntry[]) {
    const c = rankCanvas.getContext("2d")!;
    c.fillStyle = "#11213e";
    c.fillRect(0, 0, 512, 320);
    c.strokeStyle = "#ffcb54";
    c.lineWidth = 8;
    c.strokeRect(8, 8, 496, 304);
    c.fillStyle = "#f6372b";
    c.fillRect(14, 14, 484, 58);
    c.textAlign = "center";
    c.fillStyle = "#fff6da";
    c.font = '700 38px "Racing Sans One",sans-serif';
    c.fillText("PAPAN RANK GLOBAL", 256, 55);
    c.textAlign = "left";
    c.font = '700 28px "Barlow Condensed",sans-serif';
    if (!entries.length) {
      c.textAlign = "center";
      c.fillStyle = "#b8c7e6";
      c.fillText("Selesaikan balapan untuk", 256, 165);
      c.fillText("tampil di Papan Rank!", 256, 205);
    } else {
      entries.slice(0, 5).forEach((e, idx) => {
        const y = 112 + idx * 42;
        c.fillStyle = idx === 0 ? "#ffcb54" : "#fff6da";
        c.fillText(`#${idx + 1}  ${e.name}`, 36, y);
        c.textAlign = "right";
        c.fillStyle = "#59e88c";
        c.fillText(`${e.points} POIN`, 476, y);
        c.textAlign = "left";
      });
    }
    rankTex.needsUpdate = true;
  }
  paintRankBoard([]);

  // Papan Guild 3D di Plaza (-9.5, 7.5) + Pasar Sakura (45, 13.5)
  const guildCanvas = document.createElement("canvas");
  guildCanvas.width = 512;
  guildCanvas.height = 280;
  const guildTex = new T.CanvasTexture(guildCanvas);
  guildTex.colorSpace = T.SRGBColorSpace;
  function makeGuildBoard(x: number, z: number, rotY: number) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    for (const s of [-2.2, 2.2]) addMesh(cyl, toon(0x4a2926), g, s, 1.9, 0, 0.18, 3.8, 0.18);
    addMesh(box, toon(ink), g, 0, 2.4, 0, 5.0, 2.8, 0.24);
    addMesh(roofGeo, toon(red), g, 0, 4.1, 0, 4.2, 0.95, 1.6);
    const face = new T.Mesh(new T.PlaneGeometry(4.6, 2.45), new T.MeshBasicMaterial({ map: guildTex }));
    face.position.set(0, 2.4, 0.14);
    g.add(face);
    island.add(g);
    queueShadow(x, z, 3.2, 2.0);
  }
  makeGuildBoard(-9.8, 7.2, 0.65);
  makeGuildBoard(45, 14.5, Math.PI);

  function paintGuildBoard(guild: GuildInfo | null) {
    const c = guildCanvas.getContext("2d")!;
    c.fillStyle = "#11213e";
    c.fillRect(0, 0, 512, 280);
    const acc = guild?.color || "#ffcb54";
    c.strokeStyle = acc;
    c.lineWidth = 9;
    c.strokeRect(8, 8, 496, 264);
    c.fillStyle = acc;
    c.fillRect(14, 14, 484, 54);
    c.textAlign = "center";
    c.fillStyle = "#11213e";
    c.font = '700 34px "Racing Sans One",sans-serif';
    c.fillText("PAPAN GUILD PULAU", 256, 52);
    if (!guild) {
      c.fillStyle = "#fff6da";
      c.font = '700 30px "Barlow Condensed",sans-serif';
      c.fillText("BELUM GABUNG GUILD", 256, 142);
      c.fillStyle = "#ffcb54";
      c.font = '700 24px "Barlow Condensed",sans-serif';
      c.fillText("Tekan tombol GUILD di HUD!", 256, 188);
    } else {
      c.fillStyle = "#fff6da";
      c.font = '700 44px "Racing Sans One",sans-serif';
      c.fillText(guild.name, 256, 134, 460);
      c.fillStyle = acc;
      c.font = '700 28px "Barlow Condensed",sans-serif';
      c.fillText(`KODE: ${guild.code}   •   ANGGOTA: ${guild.members.length}`, 256, 184);
      c.fillStyle = "#b8c7e6";
      c.font = '700 22px "Barlow Condensed",sans-serif';
      const namesTxt = guild.members.slice(0, 4).map((m) => m.name).join(" • ");
      c.fillText(namesTxt, 256, 228, 460);
    }
    guildTex.needsUpdate = true;
  }
  paintGuildBoard(null);

  // Portal Menu (15, 20)
  const portalGroup = new T.Group();
  portalGroup.position.set(15, 0, 20);
  portalGroup.rotation.y = -0.68;
  queueShadow(15, 20, 4.2, 2.8);
  for (const s of [-2.5, 2.5]) addMesh(cyl, toon(ink), portalGroup, s, 2.5, 0, 0.26, 5.0, 0.26);
  addMesh(box, toon(ink), portalGroup, 0, 5.1, 0, 6.2, 0.45, 0.55);
  const portalOuter = new T.Mesh(new T.TorusGeometry(2.1, 0.16, 8, 28), basic(0x21e6e3));
  portalOuter.position.y = 2.4;
  const portalInner = new T.Mesh(new T.TorusGeometry(1.5, 0.11, 8, 24), basic(0xffcb54));
  portalInner.position.y = 2.4;
  const portalCore = new T.Mesh(new T.CircleGeometry(1.45, 24), basic(0x21e6e3, 0.32));
  portalCore.position.y = 2.4;
  const portalSign = new T.Mesh(
    new T.PlaneGeometry(4.6, 1.15),
    new T.MeshBasicMaterial({ map: makeSign("GERBANG MENU", "BALIK KE MENU UTAMA", "#21e6e3"), side: T.DoubleSide }),
  );
  portalSign.position.set(0, 6.0, 0);
  portalGroup.add(portalOuter, portalInner, portalCore, portalSign);
  island.add(portalGroup);

  // =========================================================================
  // NEW DISTRICT 1: PANTAI KOI + DERMAGA (South-West -38, 34)
  // =========================================================================
  const sandTex = makePosterTexture(512, 512, (c) => {
    const g = c.createRadialGradient(256, 256, 40, 256, 256, 256);
    g.addColorStop(0, "#fae2a0");
    g.addColorStop(0.65, "#f0cd7e");
    g.addColorStop(0.9, "#dfba6d");
    g.addColorStop(1, "#caa45c");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    let ss = 4123;
    const sr = () => (ss = (ss * 16807) % 2147483647) / 2147483647;
    // Riak pasir lembut & kerikil pantai
    c.strokeStyle = "rgba(182,138,68,0.22)";
    c.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      const yy = 40 + i * 28;
      c.moveTo(40, yy);
      c.quadraticCurveTo(256, yy + (i % 2 ? 16 : -16), 472, yy);
      c.stroke();
    }
    for (let i = 0; i < 240; i++) {
      c.fillStyle = i % 3 === 0 ? "rgba(255,250,230,0.45)" : "rgba(155,112,56,0.26)";
      c.beginPath();
      c.arc(sr() * 512, sr() * 512, 1.5 + sr() * 2.5, 0, Math.PI * 2);
      c.fill();
    }
  });
  const beachSand = new T.Mesh(
    new T.CircleGeometry(21.5, 36).rotateX(-Math.PI / 2),
    new T.MeshToonMaterial({ map: sandTex }),
  );
  beachSand.position.set(-37, 0.06, 33);
  island.add(beachSand);

  // Teluk air laut berkilau animasi (kurva di sisi luar SW)
  const seaUniforms = { uTime: { value: 0 }, uNight: { value: 0 } };
  const seaWater = new T.Mesh(
    new T.CircleGeometry(15.5, 36).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: seaUniforms,
      transparent: true,
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float uTime;uniform float uNight;varying vec2 vUv;
        void main(){
          vec2 p=(vUv-.5)*2.;
          float r=length(p);
          float wave=sin(r*24.-uTime*3.4)+cos(p.x*18.+p.y*16.+uTime*2.1)*.5;
          vec3 deep=mix(vec3(.04,.52,.78),vec3(.03,.18,.38),uNight);
          vec3 turq=mix(vec3(.13,.88,.92),vec3(.08,.44,.62),uNight);
          vec3 col=mix(deep,turq,smoothstep(-.8,1.2,wave)*.55+smoothstep(0.,1.,r)*.45);
          float spark=smoothstep(1.5,2.0,sin(vUv.x*64.+uTime*4.2)+cos(vUv.y*60.-uTime*3.5));
          float foam=smoothstep(.76,.98,r)*(.5+.5*sin(atan(p.y,p.x)*16.+uTime*3.2));
          col+=vec3(.7,.96,1.)*spark*.65+vec3(.96,1.,1.)*foam*.75;
          gl_FragColor=vec4(col,0.96);
        }`,
    }),
  );
  seaWater.position.set(-46.5, 0.11, 42.5);
  island.add(seaWater);

  // Dermaga Kayu (-35, 34 -> -49, 43) dengan papan kayu, tiang, tali, lentera!
  const pierGroup = new T.Group();
  pierGroup.position.set(-42, 0, 38.5);
  pierGroup.rotation.y = Math.atan2(-14, 9);
  for (let i = -7; i <= 7; i++) {
    addMesh(box, toon(i % 2 ? 0x9e5c34 : 0x8a4d2a), pierGroup, 0, 0.36, i * 1.1, 4.3, 0.16, 0.98);
  }
  for (let i = -6; i <= 6; i += 3) {
    for (const s of [-2.05, 2.05]) {
      addMesh(cyl, toon(0x4d2a1d), pierGroup, s, 0.45, i * 1.1, 0.22, 1.35, 0.22);
      addMesh(sph, toon(gold), pierGroup, s, 1.2, i * 1.1, 0.2, 0.2, 0.2);
    }
  }
  // Lentera ujung dermaga (spot Pancing Koi!)
  addMesh(cyl, toon(ink), pierGroup, 2.05, 1.8, 7.6, 0.14, 2.6, 0.14);
  addMesh(box, shojiMat, island, -48.5, 2.9, 44.3, 0.55, 0.65, 0.55);
  nightGlowAnchors.push([-48.5, 2.9, 44.3, 0xffcb54]);
  staticBatchGroup.add(pierGroup);

  // Perahu Kayu Tradisional mengapung di samping dermaga (-44, 46)
  const boatGroup = new T.Group();
  boatGroup.position.set(-44.5, 0.26, 46.8);
  boatGroup.rotation.y = 0.55;
  addMesh(box, toon(0xa6582e), boatGroup, 0, 0.28, 0, 2.2, 0.55, 5.2);
  addMesh(cone, toon(0xc42e24), boatGroup, 0, 0.35, 3.2, 1.3, 1.6, 1.3).rotation.x = Math.PI / 2;
  addMesh(box, toon(0xf6372b), boatGroup, 0, 0.56, 0, 2.32, 0.14, 5.1);
  addMesh(box, toon(0xffe7b0), boatGroup, 0, 0.42, -0.6, 1.9, 0.12, 0.7);
  addMesh(box, toon(0xffe7b0), boatGroup, 0, 0.42, 0.9, 1.9, 0.12, 0.7);
  addMesh(cyl, toon(0x4a281d), boatGroup, 0, 2.0, -0.4, 0.1, 3.4, 0.1);
  const sail = new T.Mesh(new T.PlaneGeometry(1.9, 2.1), toon(0xfff4d8, true));
  sail.position.set(0, 2.3, -0.2);
  boatGroup.add(sail);
  island.add(boatGroup);

  // 3 Payung Pantai + Kursi Santai warna-warni
  const beachSets: [number, number, number, number][] = [
    [-31, 35, 0.4, 0xf6372b],
    [-26, 30, 0.9, 0x21e6e3],
    [-37, 25, 0.2, 0xffcb54],
  ];
  for (const [bx, bz, rot, col] of beachSets) {
    const bg = new T.Group();
    bg.position.set(bx, 0.06, bz);
    bg.rotation.y = rot;
    addMesh(cyl, toon(0xfff4d8), bg, 0, 1.65, 0, 0.1, 3.3, 0.1);
    const umb = addMesh(cone, toon(col), bg, 0, 3.3, 0, 2.45, 0.85, 2.45);
    umb.rotation.y = rot;
    addMesh(cone, toon(0xfff4d8), bg, 0, 3.42, 0, 1.45, 0.45, 1.45);
    // Kursi santai
    addMesh(box, toon(0x8c472b), bg, 1.4, 0.35, 0.4, 1.0, 0.14, 2.1);
    addMesh(box, toon(col), bg, 1.4, 0.44, 0.4, 0.88, 0.08, 1.95);
    const back = addMesh(box, toon(col), bg, 1.4, 0.78, -0.58, 0.88, 0.85, 0.12);
    back.rotation.x = -0.45;
    staticBatchGroup.add(bg);
    queueShadow(bx, bz, 2.9, 2.9);
  }
  // Bintang laut & kerang warna cerah di pasir
  const shellSpots: [number, number, number][] = [
    [-35, 31, 0xff5a36],
    [-33, 38, 0xff8cb8],
    [-29, 34, 0xfff4d8],
    [-40, 29, 0xff5a36],
    [-32, 26, 0x21e6e3],
    [-36, 40, 0xffcb54],
  ];
  for (const [sx, sz, col] of shellSpots) {
    addMesh(sph, toon(col), staticBatchGroup, sx, 0.12, sz, 0.38, 0.12, 0.38);
    addMesh(box, toon(col), staticBatchGroup, sx, 0.12, sz, 0.72, 0.09, 0.18).rotation.y = sx;
    addMesh(box, toon(col), staticBatchGroup, sx, 0.12, sz, 0.18, 0.09, 0.72).rotation.y = sx + 0.8;
  }
  // Papan Nama Pantai Koi (menghadap ke arah datang dari Plaza di Timur Laut)
  const pantaiSignGrp = new T.Group();
  pantaiSignGrp.position.set(-39.5, 0, 29.5);
  pantaiSignGrp.rotation.y = 2.32;
  for (const s of [-2.3, 2.3]) addMesh(cyl, toon(0x7a4224), pantaiSignGrp, s, 2.2, 0, 0.18, 4.4, 0.18);
  const pSignMesh = new T.Mesh(
    new T.PlaneGeometry(5.6, 1.5),
    new T.MeshBasicMaterial({ map: makeSign("PANTAI KOI", "DERMAGA • PERAHU • PANCING KOI", "#21e6e3"), side: T.DoubleSide }),
  );
  pSignMesh.position.set(0, 4.1, 0);
  pantaiSignGrp.add(pSignMesh);
  island.add(pantaiSignGrp);

  // =========================================================================
  // NEW DISTRICT 2: PASAR SAKURA (Pasar Malam — East 45, 2)
  // =========================================================================
  const marketTex = makePosterTexture(512, 512, (c) => {
    c.fillStyle = "#2b3654";
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      for (let x = 0; x < 512; x += 64) {
        const off = ((y / 32) % 2) * 32;
        c.fillStyle = (x + y) % 128 === 0 ? "#4c5b80" : "#3d4c70";
        c.fillRect(x + off + 2, y + 2, 60, 28);
      }
    }
    // Karpet festival merah tengah lorong
    c.fillStyle = "#c42424";
    c.fillRect(0, 210, 512, 92);
    c.fillStyle = "#ffcb54";
    c.fillRect(0, 210, 512, 8);
    c.fillRect(0, 294, 512, 8);
  });
  const marketFloor = new T.Mesh(
    new T.BoxGeometry(24, 0.12, 22),
    new T.MeshToonMaterial({ map: marketTex }),
  );
  marketFloor.position.set(45, 0.06, 2);
  island.add(marketFloor);

  // Gerbang Masuk Pasar Sakura (34, 2 — papan menghadap Barat/-X ke arah Plaza di atas palang!)
  const marketArch = new T.Group();
  marketArch.position.set(34, 0, 2);
  marketArch.rotation.y = -Math.PI * 0.5;
  for (const s of [-3.6, 3.6]) addMesh(cyl, toon(red), staticBatchGroup, 34, 2.7, 2 + s, 0.28, 5.4, 0.28);
  addMesh(box, toon(ink), staticBatchGroup, 34, 5.4, 2, 0.55, 0.5, 8.2);
  const mSign = new T.Mesh(
    new T.PlaneGeometry(6.8, 1.6),
    new T.MeshBasicMaterial({ map: makeSign("PASAR SAKURA", "PASAR MALAM • KULINER & LENTERA", "#ff7bac"), side: T.DoubleSide }),
  );
  mSign.position.set(0, 6.45, 0);
  marketArch.add(mSign);
  island.add(marketArch);

  // 6 Warung Warna-Warni Beratap + Papan Menu + Lentera Gantung
  const stalls: { x: number; z: number; rot: number; title: string; sub: string; col: number; hex: string }[] = [
    { x: 39, z: -6.5, rot: 0, title: "RAMEN KAZE", sub: "MIE HANGAT 15K", col: 0xe52e23, hex: "#ffcb54" },
    { x: 45, z: -6.5, rot: 0, title: "DANGO SAKURA", sub: "MANIS LEMBUT", col: 0xff5c97, hex: "#fff4d8" },
    { x: 51, z: -6.5, rot: 0, title: "MATCHA TEA", sub: "TEH HIJAU SEGAR", col: 0x26a66a, hex: "#ffcb54" },
    { x: 39, z: 10.5, rot: Math.PI, title: "TAKOYAKI HOT", sub: "GURITA PANAS", col: 0xff7b24, hex: "#fff4d8" },
    { x: 45, z: 10.5, rot: Math.PI, title: "TOPENG MATSURI", sub: "KOLEKSI KITSUNE", col: 0x3b4899, hex: "#ffcb54" },
    { x: 51, z: 10.5, rot: Math.PI, title: "ES SERUT SORA", sub: "SEGAR DINGIN", col: 0x16b8cf, hex: "#fff4d8" },
  ];
  for (const st of stalls) {
    const sg = new T.Group();
    sg.position.set(st.x, 0, st.z);
    sg.rotation.y = st.rot;
    // Tiang & meja konter kayu
    for (const sx of [-2.0, 2.0]) {
      for (const sz of [-1.4, 1.4]) {
        addMesh(box, toon(0x522c20), sg, sx, 1.85, sz, 0.22, 3.7, 0.22);
      }
    }
    addMesh(box, toon(0x8c4a2b), sg, 0, 0.72, 1.25, 4.2, 1.25, 0.68);
    addMesh(box, toon(0xffe6b8), sg, 0, 1.38, 1.25, 4.35, 0.14, 0.85);
    addMesh(box, toon(0x283554), sg, 0, 1.75, -1.38, 4.1, 3.2, 0.2);
    // Atap miring warna khas warung + tirai noren
    const awn = addMesh(box, toon(st.col), sg, 0, 3.75, 0.1, 4.7, 0.24, 3.7);
    awn.rotation.x = 0.22;
    addMesh(box, toon(0xfff4d8), sg, 0, 3.35, 1.82, 4.5, 0.18, 0.16);
    for (let k = -1; k <= 1; k++) {
      addMesh(box, toon(st.col), sg, k * 1.25, 2.95, 1.48, 1.0, 0.62, 0.08);
    }
    // Pajangan mangkuk / dagangan di atas konter
    for (let k = -1; k <= 1; k++) {
      addMesh(cyl, toon(k === 0 ? gold : 0xfff4d8), sg, k * 1.0, 1.56, 1.25, 0.24, 0.22, 0.24);
    }
    staticBatchGroup.add(sg);
    queueShadow(st.x, st.z, 3.2, 2.4);

    // Papan Menu terang di atas warung
    const menuSign = new T.Mesh(
      new T.PlaneGeometry(3.8, 0.95),
      new T.MeshBasicMaterial({ map: makeSign(st.title, st.sub, st.hex, 384, 112), side: T.DoubleSide }),
    );
    menuSign.position.set(st.x, 4.38, st.z + (st.rot === 0 ? 1.55 : -1.55));
    menuSign.rotation.y = st.rot;
    island.add(menuSign);

    // 2 Lentera menyala di depan tiap warung!
    for (const s of [-1.5, 1.5]) {
      const lx = st.x + s;
      const lz = st.z + (st.rot === 0 ? 1.9 : -1.9);
      addMesh(cyl, basic(0xffc952), island, lx, 2.85, lz, 0.24, 0.54, 0.24);
      addMesh(cyl, toon(ink), staticBatchGroup, lx, 3.16, lz, 0.26, 0.08, 0.26);
      nightGlowAnchors.push([lx, 2.85, lz, 0xffaa38]);
    }
  }
  // Deretan lentera gantung melintang di atas lorong Pasar Sakura!
  for (let i = 0; i < 6; i++) {
    const lx = 36.5 + i * 3.2;
    addMesh(box, toon(ink), staticBatchGroup, lx, 4.85, 2, 0.06, 0.06, 14);
    for (const lz of [-2.2, 2.0, 6.2]) {
      addMesh(sph, basic((i + Math.round(lz)) % 2 ? 0xff4538 : 0xffcb54), island, lx, 4.42, lz, 0.34, 0.42, 0.34);
      nightGlowAnchors.push([lx, 4.42, lz, (i + Math.round(lz)) % 2 ? 0xff5a3c : 0xffcb54]);
    }
  }
  // Gerobak kayu & area duduk santai di ujung timur Pasar Sakura (56.5, 2)
  for (const gz of [-2.5, 6.5]) {
    const cart = new T.Group();
    cart.position.set(55.8, 0, gz);
    cart.rotation.y = -Math.PI * 0.5;
    addMesh(box, toon(0x9e582e), cart, 0, 1.0, 0, 2.5, 0.95, 1.3);
    for (const s of [-1.0, 1.0]) addMesh(cyl, toon(ink), cart, s, 0.48, 0.72, 0.45, 0.14, 0.45).rotation.x = Math.PI / 2;
    addMesh(roofGeo, toon(red), cart, 0, 2.55, 0, 2.2, 0.75, 1.6);
    staticBatchGroup.add(cart);
  }
  for (const tz of [0.2, 3.8]) {
    addMesh(cyl, toon(0x8c4a2b), staticBatchGroup, 45, 0.65, tz, 0.9, 0.14, 0.9);
    addMesh(cyl, toon(0x4a281d), staticBatchGroup, 45, 0.32, tz, 0.18, 0.64, 0.18);
    for (const sx of [-1.25, 1.25]) addMesh(cyl, toon(red), staticBatchGroup, 45 + sx, 0.35, tz, 0.34, 0.42, 0.34);
  }

  // =========================================================================
  // NEW DISTRICT 3: TAMAN BUNGA + LABIRIN + AIR MANCUR + KUPU-KUPU (NW -38, -32)
  // =========================================================================
  const gardenFloorTex = makePosterTexture(512, 512, (c) => {
    const rg = c.createRadialGradient(256, 256, 30, 256, 256, 256);
    rg.addColorStop(0, "#f2e2be");
    rg.addColorStop(0.24, "#e6cf9e");
    rg.addColorStop(0.26, "#42b878");
    rg.addColorStop(0.75, "#33a36c");
    rg.addColorStop(1, "#26825c");
    c.fillStyle = rg;
    c.fillRect(0, 0, 512, 512);
    // 4 jalan taman silang
    c.fillStyle = "#ecdab2";
    c.fillRect(236, 0, 40, 512);
    c.fillRect(0, 236, 512, 40);
    c.strokeStyle = "#fff4d8";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(256, 256, 240, 0, Math.PI * 2);
    c.stroke();
  });
  const gardenFloor = new T.Mesh(
    new T.CircleGeometry(18.5, 36).rotateX(-Math.PI / 2),
    new T.MeshToonMaterial({ map: gardenFloorTex }),
  );
  gardenFloor.position.set(-38, 0.06, -32);
  island.add(gardenFloor);

  // Pagar Tanaman Pendek Labirin (tinggi 1.15m — rapi & bisa dilompati!)
  for (const w of HEDGE_WALLS) {
    const mx = (w.x0 + w.x1) * 0.5;
    const mz = (w.z0 + w.z1) * 0.5;
    const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0) + 0.35;
    const ang = Math.atan2(w.x1 - w.x0, w.z1 - w.z0);
    const hMesh = addMesh(box, toon(0x1f8255), staticBatchGroup, mx, 0.58, mz, 0.95, 1.15, len);
    hMesh.rotation.y = ang;
    // Bunga warna-warni di atas pagar tanaman
    const fCol = [0xff5c97, 0xffcb54, 0x21e6e3, 0xff4838][Math.abs(Math.round(mx + mz)) % 4];
    addMesh(sph, toon(fCol), staticBatchGroup, mx, 1.22, mz, 0.34, 0.24, 0.34);
  }

  // Kebun Bunga Warna-Warni melingkari Taman Bunga
  const flowerPalette = [0xf6372b, 0xffcb54, 0xff6da4, 0x21e6e3, 0xa86bff, 0xfff4d8];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const rad = i % 2 === 0 ? 14.2 : 16.4;
    const fx = -38 + Math.cos(a) * rad;
    const fz = -32 + Math.sin(a) * rad;
    // Biarkan pintu masuk menuju Plaza terbuka
    if (fx > -31 && fz > -26) continue;
    addMesh(cyl, toon(0x22784f), staticBatchGroup, fx, 0.28, fz, 0.95, 0.5, 0.95);
    const fc = flowerPalette[i % flowerPalette.length];
    addMesh(sph, toon(fc), staticBatchGroup, fx - 0.3, 0.68, fz, 0.42, 0.34, 0.42);
    addMesh(sph, toon(flowerPalette[(i + 2) % flowerPalette.length]), staticBatchGroup, fx + 0.35, 0.64, fz + 0.25, 0.36, 0.3, 0.36);
  }

  // Air Mancur Tengah Taman Bunga (-38, -32)
  const ftnGroup = new T.Group();
  ftnGroup.position.set(-38, 0, -32);
  addMesh(new T.CylinderGeometry(3.2, 3.5, 0.72, 16), toon(0xd6dce8), ftnGroup, 0, 0.36, 0);
  addMesh(new T.CylinderGeometry(2.75, 2.75, 0.14, 16), basic(0x2be3f5, 0.9), ftnGroup, 0, 0.68, 0);
  addMesh(cyl, toon(0xb8c4d9), ftnGroup, 0, 1.55, 0, 0.55, 2.0, 0.55);
  addMesh(new T.CylinderGeometry(1.5, 0.7, 0.45, 14), toon(0xe6ecf5), ftnGroup, 0, 2.35, 0);
  addMesh(cyl, toon(0xb8c4d9), ftnGroup, 0, 3.0, 0, 0.28, 1.1, 0.28);
  const ftnJet = addMesh(cone, basic(0x8ff7ff, 0.85), ftnGroup, 0, 4.1, 0, 0.55, 1.8, 0.55);
  island.add(ftnGroup);
  queueShadow(-38, -32, 4.2, 4.2);

  // Bangku taman & Gerbang Papan Nama Taman Bunga
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI * 0.5) + 0.78;
    const bx = -38 + Math.cos(a) * 13.0;
    const bz = -32 + Math.sin(a) * 13.0;
    const bench = new T.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = -a + Math.PI * 0.5;
    addMesh(box, toon(0xfff4d8), bench, 0, 0.58, 0, 2.6, 0.16, 0.85);
    addMesh(box, toon(0xfff4d8), bench, 0, 1.05, -0.36, 2.6, 0.62, 0.14);
    for (const s of [-1.0, 1.0]) addMesh(box, toon(ink), bench, s, 0.29, 0, 0.18, 0.58, 0.78);
    staticBatchGroup.add(bench);
  }
  const tamanSignGrp = new T.Group();
  tamanSignGrp.position.set(-31.2, 0, -26.2);
  tamanSignGrp.rotation.y = 0.78;
  for (const s of [-2.4, 2.4]) addMesh(cyl, toon(0x287855), tamanSignGrp, s, 2.3, 0, 0.2, 4.6, 0.2);
  const tSignMesh = new T.Mesh(
    new T.PlaneGeometry(5.6, 1.45),
    new T.MeshBasicMaterial({ map: makeSign("TAMAN BUNGA", "LABIRIN • AIR MANCUR • KUPU-KUPU", "#46dc82"), side: T.DoubleSide }),
  );
  tSignMesh.position.set(0, 4.45, 0);
  tamanSignGrp.add(tSignMesh);
  island.add(tamanSignGrp);

  // 14 Kupu-Kupu Beterbangan 3D (berkepak animasi!)
  type Butterfly = { grp: T.Group; lWing: T.Mesh; rWing: T.Mesh; ang: number; rad: number; spd: number; yBase: number; phase: number };
  const butterflies: Butterfly[] = [];
  const wingGeo = new T.PlaneGeometry(0.42, 0.34);
  wingGeo.translate(0.21, 0, 0);
  for (let i = 0; i < 14; i++) {
    const bg = new T.Group();
    const bCol = flowerPalette[i % flowerPalette.length];
    const wMat = basic(bCol);
    const lw = new T.Mesh(wingGeo, wMat);
    const rw = new T.Mesh(wingGeo, wMat);
    rw.scale.x = -1;
    bg.add(lw, rw);
    island.add(bg);
    butterflies.push({
      grp: bg,
      lWing: lw,
      rWing: rw,
      ang: (i / 14) * Math.PI * 2,
      rad: 4.0 + (i % 5) * 2.4,
      spd: 0.45 + (i % 4) * 0.16,
      yBase: 1.6 + (i % 4) * 0.7,
      phase: i * 1.3,
    });
  }

  // =========================================================================
  // NEW DISTRICT 4: RUMAH POHON BERTINGKAT (North-East 38, -36 — BISA NAIK!)
  // =========================================================================
  const thGroup = new T.Group();
  thGroup.position.set(TH_X, 0, TH_Z);
  queueShadow(TH_X, TH_Z, 12.5, 12.5);

  // Batang pohon raksasa + akar penopang + dahan
  addMesh(new T.CylinderGeometry(2.7, 3.6, 15.5, 12), toon(0x5c3428), thGroup, 0, 7.6, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rt = addMesh(box, toon(0x4b2920), thGroup, Math.cos(a) * 3.7, 1.1, Math.sin(a) * 3.7, 1.3, 2.4, 2.4);
    rt.rotation.y = -a;
    rt.rotation.x = 0.42;
  }
  // Kanopi raksasa di atas Rumah Pohon (tinggi y=12..17m) + titik blossom billboard!
  const giantCanopySpots: [number, number, number, number, number][] = [
    [0, 14.5, 0, 6.2, 0xff8bb0],
    [-5.8, 12.6, 3.2, 4.5, 0xf26492],
    [5.8, 12.8, 2.8, 4.6, 0xffa8c2],
    [3.5, 13.0, -5.6, 4.7, 0xffd2de],
    [-4.8, 12.5, -5.0, 4.4, 0xf26492],
    [0, 16.8, -1.0, 4.2, 0xffe4ec],
  ];
  for (const [cx, cy, cz, cr, cHex] of giantCanopySpots) {
    addMesh(leafletGeo, toon(cHex), thGroup, cx, cy, cz, cr, cr * 0.62, cr);
    canopyPoints[0].push(new T.Vector3(TH_X + cx, cy + 0.5, TH_Z + cz));
  }

  // Lantai 1 Deck (y = 3.8m, radius 9.0m) + Rumah Kayu Hangat
  addMesh(new T.CylinderGeometry(9.0, 8.7, 0.48, 16), toon(0x9e5e34), thGroup, 0, 3.58, 0);
  addMesh(new T.CylinderGeometry(8.8, 8.8, 0.1, 16), toon(0xc98249), thGroup, 0, 3.82, 0);
  // Pagar pengaman Lantai 1 (sisakan celah masuk Ramp 1 & Ramp 2)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if ((a > 0.1 && a < 0.7) || (a > 5.7 || a < 0.1)) continue;
    addMesh(cyl, toon(0x522c20), thGroup, Math.cos(a) * 8.6, 4.45, Math.sin(a) * 8.6, 0.14, 1.2, 0.14);
  }
  // Kabin Rumah Pohon di sisi NE Lantai 1 (y = 3.8..7.2)
  addMesh(box, toon(0x7d3f26), thGroup, 3.2, 5.45, -3.2, 3.8, 3.1, 3.8);
  addMesh(box, shojiMat, island, TH_X + 3.2, 5.5, TH_Z - 1.25, 1.8, 1.5, 0.12);
  addMesh(box, shojiMat, island, TH_X + 1.25, 5.5, TH_Z - 3.2, 0.12, 1.5, 1.8);
  nightGlowAnchors.push([TH_X + 3.2, 5.5, TH_Z - 1.1, 0xffc654]);

  // Lantai 2 Balkon Pandang (y = 7.4m, radius 7.4m) + Teropong + Bendera!
  addMesh(new T.CylinderGeometry(7.4, 7.1, 0.45, 16), toon(0xa86438), thGroup, 0, 7.18, 0);
  addMesh(new T.CylinderGeometry(7.2, 7.2, 0.1, 16), toon(0xdba060), thGroup, 0, 7.42, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    // Sisakan celah untuk mulut Perosotan SW dan ujung Ramp 2 NW
    if ((a > 2.1 && a < 2.6) || (a > 3.9 && a < 4.5)) continue;
    addMesh(cyl, toon(0x4d281c), thGroup, Math.cos(a) * 7.0, 8.05, Math.sin(a) * 7.0, 0.13, 1.15, 0.13);
  }
  // Teropong pandang di Balkon Lantai 2 menghadap Plaza
  addMesh(cyl, toon(ink), thGroup, -4.6, 8.1, 4.4, 0.1, 1.2, 0.1);
  const scope = addMesh(cyl, toon(gold), thGroup, -4.6, 8.75, 4.4, 0.16, 1.1, 0.16);
  scope.rotation.set(Math.PI * 0.48, 0.78, 0);
  // Papan Nama Rumah Pohon di depan batang pohon menghadap ke jalan Plaza & terlihat dari bawah dan balkon
  const thSignMat = new T.MeshBasicMaterial({
    map: makeSign("RUMAH POHON", "NAIK TANGGA / LIFT • PEROSOTAN", "#ff9b27"),
  });
  const thSign = new T.Mesh(new T.PlaneGeometry(6.2, 1.55), thSignMat);
  thSign.position.set(TH_X - 2.6, 10.6, TH_Z + 2.6);
  thSign.rotation.y = -0.78;
  island.add(thSign);
  const thSignBack = new T.Mesh(new T.PlaneGeometry(6.2, 1.55), thSignMat);
  thSignBack.position.set(TH_X - 2.55, 10.6, TH_Z + 2.55);
  thSignBack.rotation.y = Math.PI - 0.78;
  island.add(thSignBack);

  // Tangga / Ramp Spiral 1 (Tanah y=0 -> Lantai 1 y=3.8) — anak tangga kayu jelas & mulus!
  const steps1 = 20;
  for (let i = 0; i <= steps1; i++) {
    const u = i / steps1;
    const ang = 2.08 - u * (2.08 - 0.22);
    const rad = 10.3;
    const sx = Math.cos(ang) * rad;
    const sz = Math.sin(ang) * rad;
    const sy = u * 3.8;
    const plank = addMesh(box, toon(i % 2 ? 0xb56d3b : 0x99582e), thGroup, sx, sy - 0.08, sz, 3.2, 0.22, 1.35);
    plank.rotation.y = -ang;
    if (i % 3 === 0) {
      addMesh(cyl, toon(0x4d281c), thGroup, Math.cos(ang) * 11.7, sy * 0.5, Math.sin(ang) * 11.7, 0.15, Math.max(0.6, sy + 0.9), 0.15);
    }
  }
  // Tangga / Ramp Spiral 2 (Lantai 1 y=3.8 -> Balkon Lantai 2 y=7.4)
  const steps2 = 16;
  for (let i = 0; i <= steps2; i++) {
    const u = i / steps2;
    const ang = -0.18 - u * (2.1 - 0.18);
    const rad = 8.2;
    const sx = Math.cos(ang) * rad;
    const sz = Math.sin(ang) * rad;
    const sy = 3.8 + u * 3.6;
    const plank = addMesh(box, toon(i % 2 ? 0xc98249 : 0xa66234), thGroup, sx, sy - 0.08, sz, 2.5, 0.22, 1.25);
    plank.rotation.y = -ang;
  }

  // Lift Pohon Pad menyala hijau-emas di dasar (30.5, -29.8)
  const liftPadMesh = new T.Group();
  liftPadMesh.position.set(LIFT_X, 0.12, LIFT_Z);
  addMesh(new T.CylinderGeometry(2.0, 2.2, 0.24, 18), toon(0x46dc82), liftPadMesh, 0, 0, 0);
  const liftRing = new T.Mesh(new T.RingGeometry(1.4, 1.85, 24), basic(0xffcb54, 0.92));
  liftRing.rotation.x = -Math.PI / 2;
  liftRing.position.y = 0.15;
  liftPadMesh.add(liftRing);
  island.add(liftPadMesh);
  const liftSign = new T.Mesh(
    new T.PlaneGeometry(3.1, 0.85),
    new T.MeshBasicMaterial({ map: makeSign("LIFT POHON", "NAIK KE BALKON ▲", "#46dc82", 320, 96), side: T.DoubleSide }),
  );
  liftSign.position.set(LIFT_X, 2.2, LIFT_Z);
  liftSign.rotation.y = -0.78;
  island.add(liftSign);

  // Perosotan Turun Merah-Emas dari Balkon (33.4, 7.4, -32.2) ke Tanah (24.8, 0, -24.2)!
  const slideSegs = 14;
  for (let i = 0; i < slideSegs; i++) {
    const u = i / (slideSegs - 1);
    const sx = T.MathUtils.lerp(SLIDE_TOP_X, SLIDE_BOT_X, u);
    const sz = T.MathUtils.lerp(SLIDE_TOP_Z, SLIDE_BOT_Z, u);
    const sy = 7.35 * Math.pow(1 - u, 1.45) + 0.14;
    const ch = addMesh(box, toon(i % 2 ? 0xf6372b : 0xffcb54), staticBatchGroup, sx, sy, sz, 1.7, 0.18, 1.25);
    ch.rotation.y = -0.78;
    ch.rotation.x = 0.56 * (1 - u * 0.4);
  }

  // Ayunan di dahan barat Rumah Pohon (28.5, -39.5) — berayun animasi!
  addMesh(box, toon(0x5c3428), thGroup, -6.8, 7.2, -3.5, 6.2, 0.65, 0.65);
  const swingPivot = new T.Group();
  swingPivot.position.set(TH_X - 8.6, 7.0, TH_Z - 3.5);
  for (const s of [-0.65, 0.65]) addMesh(cyl, toon(0xfff4d8), swingPivot, s, -2.8, 0, 0.05, 5.6, 0.05);
  addMesh(box, toon(red), swingPivot, 0, -5.6, 0, 1.7, 0.18, 0.72);
  island.add(swingPivot);

  staticBatchGroup.add(thGroup);

  // --- 9. Teleport Pads di Plaza & Tiap Distrik (glowing ring + label) ---
  const padRings: T.Mesh[] = [];
  for (const d of SOCIAL_DISTRICTS) {
    const g = new T.Group();
    g.position.set(d.padX, 0.1, d.padZ);
    const colHex = parseInt(d.color.slice(1), 16);
    addMesh(new T.CylinderGeometry(1.9, 2.2, 0.18, 20), toon(ink), g, 0, 0, 0);
    const ring = new T.Mesh(new T.RingGeometry(1.2, 1.72, 24), basic(colHex, 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    g.add(ring);
    padRings.push(ring);
    island.add(g);
    nightGlowAnchors.push([d.padX, 0.8, d.padZ, colHex]);
  }

  // --- 10. Trampolin 3D (Taman Bunga, Pantai Koi, Bukit Utara) ---
  const trampMeshes: T.Mesh[] = [];
  for (const tr of SOCIAL_TRAMPOLINES) {
    const g = new T.Group();
    g.position.set(tr.x, 0.14, tr.z);
    addMesh(new T.CylinderGeometry(tr.r, tr.r * 1.08, 0.34, 18), toon(ink), g, 0, 0, 0);
    const bounceTop = new T.Mesh(new T.CylinderGeometry(tr.r * 0.84, tr.r * 0.84, 0.1, 18), basic(0xffcb54));
    bounceTop.position.y = 0.2;
    g.add(bounceTop);
    const ring = new T.Mesh(new T.RingGeometry(tr.r * 0.52, tr.r * 0.75, 24), basic(0xf6372b));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.27;
    g.add(ring);
    trampMeshes.push(bounceTop);
    island.add(g);
    queueShadow(tr.x, tr.z, tr.r * 1.15, tr.r * 1.15);
  }

  // --- 11. Warm Glowing Japanese Lanterns lining roads to all districts ---
  const lanternCoords: [number, number][] = [
    [-5.2, 13.8], [5.2, 13.8], [-9, -2], [9, -2], [-6, -13], [6, -13],
    [-18, 16], [-23, 24], [19, -2.5], [27, -2.6], [-18, -14], [-21.5, -24],
    [16, -12], [22, -20], [34, -22], [38, 13],
  ];
  for (const [lx, lz] of lanternCoords) {
    addMesh(cyl, toon(0x465575), staticBatchGroup, lx, 0.18, lz, 0.46, 0.36, 0.46);
    addMesh(cyl, toon(0x283452), staticBatchGroup, lx, 1.2, lz, 0.19, 2.05, 0.19);
    addMesh(box, shojiMat, island, lx, 2.55, lz, 0.66, 0.72, 0.66);
    addMesh(roofGeo, toon(ink), staticBatchGroup, lx, 3.16, lz, 0.84, 0.56, 0.84);
    nightGlowAnchors.push([lx, 2.55, lz, 0xffb342]);
    queueShadow(lx, lz, 1.4, 1.4);
  }

  // Bake all static meshes & blossom canopies & contact shadows!
  staticBatchGroup.updateMatrixWorld(true);
  const batchedByGeo = new Map<T.BufferGeometry, T.Mesh[]>();
  staticBatchGroup.traverse((o) => {
    if (o instanceof T.Mesh) {
      let arr = batchedByGeo.get(o.geometry);
      if (!arr) {
        arr = [];
        batchedByGeo.set(o.geometry, arr);
      }
      arr.push(o);
    }
  });
  staticBatchGroup.clear();
  const batchedToonMat = new T.MeshToonMaterial({ color: 0xffffff });
  for (const [geo, list] of batchedByGeo) {
    const inst = new T.InstancedMesh(geo, batchedToonMat, list.length);
    for (let i = 0; i < list.length; i++) {
      inst.setMatrixAt(i, list[i].matrixWorld);
      inst.setColorAt(i, (list[i].material as T.MeshToonMaterial).color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    staticBatchGroup.add(inst);
  }

  const canopyGeo = new T.PlaneGeometry(1, 1);
  const canopyGroups = canopyPoints.map((pts, k) => {
    const m = new T.InstancedMesh(canopyGeo, canopyMats[k], Math.max(1, pts.length));
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
    return { mesh: m, pts };
  });

  const staticShadows = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: fxTex.contactShadow,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    Math.max(1, shadowSpecs.length),
  );
  const tmpShObj = new T.Object3D();
  shadowSpecs.forEach(([x, y, z, rx, rz], idx) => {
    tmpShObj.position.set(x, y, z);
    tmpShObj.rotation.set(0, 0, 0);
    tmpShObj.scale.set(rx, 1, rz);
    tmpShObj.updateMatrix();
    staticShadows.setMatrixAt(idx, tmpShObj.matrix);
  });
  staticShadows.instanceMatrix.needsUpdate = true;
  island.add(staticShadows);

  // --- 12. Dynamic Mini-Game & Event 3D Meshes (Instanced Coins, Rings, Sprint Gate, Parade Dragon, Treasure Chest) ---
  const coinGeo = new T.CylinderGeometry(0.68, 0.68, 0.18, 16).rotateX(Math.PI * 0.5);
  const mgCoinInst = new T.InstancedMesh(coinGeo, basic(0xffcb54), 36);
  mgCoinInst.frustumCulled = false;
  mgCoinInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mgCoinInst);

  const ringGeo = new T.TorusGeometry(2.1, 0.24, 8, 24);
  const mgRingInst = new T.InstancedMesh(ringGeo, basic(0x21e6e3), 12);
  mgRingInst.frustumCulled = false;
  mgRingInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mgRingInst);

  // Sprint Checkpoint Beacon
  const sprintBeacon = new T.Group();
  addMesh(new T.TorusGeometry(3.2, 0.22, 8, 28), basic(0xffcb54), sprintBeacon, 0, 3.2, 0);
  addMesh(new T.CylinderGeometry(0.18, 0.18, 12, 8), basic(0x21e6e3, 0.45), sprintBeacon, 0, 6.0, 0);
  sprintBeacon.visible = false;
  scene.add(sprintBeacon);

  // Peti Harta Karun 3D (Event Harta Karun)
  const chestGroup = new T.Group();
  addMesh(box, toon(0x7d3f22), chestGroup, 0, 0.5, 0, 1.8, 1.0, 1.2);
  addMesh(box, toon(gold), chestGroup, 0, 1.05, 0, 1.9, 0.22, 1.3);
  addMesh(box, basic(0xfff5b0), chestGroup, 0, 0.72, 0.62, 0.36, 0.36, 0.1);
  chestGroup.visible = false;
  scene.add(chestGroup);

  // Naga Parade 3D Artikulasi (Event Parade Naga!)
  const paradeDragon = new T.Group();
  const dragonSegs: T.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const sc = i === 0 ? 1.55 : Math.max(0.55, 1.25 - i * 0.06);
    const seg = new T.Mesh(
      i === 0 ? box : sph,
      basic(i % 2 === 0 ? 0xf6372b : 0xffcb54),
    );
    seg.scale.set(sc, sc * 0.85, sc * 1.15);
    paradeDragon.add(seg);
    dragonSegs.push(seg);
  }
  paradeDragon.visible = false;
  scene.add(paradeDragon);

  // Ikan Koi Melompat (animasi Pancing Koi!)
  const catchKoi = new T.Group();
  addMesh(sph, basic(0xff5a26), catchKoi, 0, 0, 0, 0.4, 0.25, 0.95);
  addMesh(cone, basic(0xffcb54), catchKoi, 0, 0, 0.95, 0.35, 0.65, 0.3).rotation.x = -Math.PI * 0.5;
  catchKoi.visible = false;
  scene.add(catchKoi);

  // --- 13. Pooled Brutal FX Meshes (5 Draw Calls!) ---
  const quadGeo = new T.PlaneGeometry(1, 1);
  const fxPetal = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({ map: fxTex.petal, transparent: true, alphaTest: 0.04, side: T.DoubleSide, depthWrite: false }),
    620,
  );
  const fxGlow = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({ map: fxTex.glow, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false }),
    640,
  );
  const fxStreak = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({ map: fxTex.streak, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false }),
    520,
  );
  const fxPuff = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({ map: fxTex.puff, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false }),
    300,
  );
  const fxStar = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({ map: fxTex.star, transparent: true, opacity: 0.96, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false }),
    420,
  );
  const fxMeshes = [fxPetal, fxGlow, fxStreak, fxPuff, fxStar];
  for (const m of fxMeshes) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
  }
  const fxObj = new T.Object3D();
  const fxCol = new T.Color();
  const canopyObj = new T.Object3D();
  const dynObj = new T.Object3D();
  const FW_COLS = [0xf6372b, 0xffcb54, 0x21e6e3, 0xff7bac, 0x49dd98];
  const PETAL_COLS = [0xfff2f6, 0xffb3c8, 0xff7ba4, 0xff5a8a, 0xffd7e3];

  function put3D(
    m: T.InstancedMesh,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    hex: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (m.count >= m.instanceMatrix.count) return;
    fxObj.position.set(x, y, z);
    fxObj.rotation.set(rx, ry, rz);
    fxObj.scale.set(sx, sy, 1);
    fxObj.updateMatrix();
    m.setColorAt(m.count, fxCol.setHex(hex));
    m.setMatrixAt(m.count++, fxObj.matrix);
  }
  function putBillboard(
    m: T.InstancedMesh,
    camQuat: T.Quaternion,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    hex: number,
    roll = 0,
  ) {
    if (m.count >= m.instanceMatrix.count) return;
    fxObj.position.set(x, y, z);
    fxObj.quaternion.copy(camQuat);
    if (roll !== 0) fxObj.rotateZ(roll);
    fxObj.scale.set(sx, sy, 1);
    fxObj.updateMatrix();
    m.setColorAt(m.count, fxCol.setHex(hex));
    m.setMatrixAt(m.count++, fxObj.matrix);
  }

  // --- 14. Local & Remote Avatars ---
  let localAvatar: T.Group | null = null;
  let localKey = "";
  const shadowGeo = new T.PlaneGeometry(4.4, 3.2).rotateX(-Math.PI / 2);
  const localShadow = new T.Mesh(
    shadowGeo,
    new T.MeshBasicMaterial({
      color: ink,
      transparent: true,
      opacity: 0.44,
      map: craneShadeTex,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  scene.add(localShadow);
  const peerGroup = new T.Group();
  scene.add(peerGroup);

  const camTarget = new T.Vector3();
  const camGoal = new T.Vector3();
  let camInit = false;
  camResetHook = () => {
    camInit = false;
  };

  function ensureLocalAvatar(pilot: number, mySkin: Skin, tier: number) {
    const lod = tier >= 2 ? 2 : tier === 1 ? 1 : 0;
    const key = `${pilot}:${mySkin.char},${mySkin.veh}:L${lod}`;
    if (key === localKey && localAvatar) return;
    if (localAvatar) scene.remove(localAvatar);
    localKey = key;
    localAvatar = makeRider(birdTemplate, pilot, false, true, mySkin, tier);
    scene.add(localAvatar);
    const mat = localShadow.material as T.MeshBasicMaterial;
    mat.map = mySkin.veh >= 8 ? roundShadeTex : craneShadeTex;
    mat.needsUpdate = true;
  }

  function syncRemoteAvatars(tier: number) {
    const lod = tier >= 2 ? 2 : tier === 1 ? 1 : 0;
    for (const child of [...peerGroup.children]) {
      const pid = child.userData.peerId as string | undefined;
      if (!pid || !peers.has(pid)) peerGroup.remove(child);
    }
    for (const peer of peers.values()) {
      const desiredKey = `${peer.pilot}:${peer.skin.char},${peer.skin.veh}:L${lod}`;
      if (peer.skinKey === desiredKey && peer.mesh) continue;
      if (peer.mesh) peerGroup.remove(peer.mesh);
      if (peer.shadow) peerGroup.remove(peer.shadow);
      const m = makeRider(birdTemplate, peer.pilot, false, false, peer.skin, tier);
      m.userData.peerId = peer.id;
      const sh = new T.Mesh(
        shadowGeo,
        new T.MeshBasicMaterial({
          color: ink,
          transparent: true,
          opacity: 0.42,
          map: peer.skin.veh >= 8 ? roundShadeTex : craneShadeTex,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      sh.userData.peerId = peer.id;
      peerGroup.add(m, sh);
      peer.mesh = m;
      peer.shadow = sh;
      peer.skinKey = desiredKey;
    }
  }

  const cFogDay = new T.Color(0xffdfb8);
  const cFogDusk = new T.Color(0xe68468);
  const cFogNight = new T.Color(0x0c1738);
  const cFogRain = new T.Color(0x3a4f70);
  const cSunDay = new T.Color(0xffe1b0);
  const cSunDusk = new T.Color(0xff8e4b);
  const cSunNight = new T.Color(0x7eaef5);
  const cSkyDay = new T.Color(0xfff5de);
  const cSkyDusk = new T.Color(0xffb58a);
  const cSkyNight = new T.Color(0x3a5a96);
  const tmpColor = new T.Color();

  function draw(
    renderer: T.WebGLRenderer,
    cam: T.PerspectiveCamera,
    t: number,
    dt: number,
    pilot: number,
    mySkin: Skin,
    tier: number,
  ): number {
    ensureLocalAvatar(pilot, mySkin, tier);
    syncRemoteAvatars(tier);

    // --- Update Dynamic Time-of-Day & Weather Lighting ---
    const dW = socialEnv.dayWeight;
    const uW = socialEnv.duskWeight;
    const nW = socialEnv.nightWeight;
    const rW = socialEnv.rainLevel;
    skyUniforms.uDusk.value = uW;
    skyUniforms.uNight.value = nW;
    skyUniforms.uRain.value = rW;
    skyUniforms.uTime.value = t;

    tmpColor.setRGB(
      cFogDay.r * dW + cFogDusk.r * uW + cFogNight.r * nW,
      cFogDay.g * dW + cFogDusk.g * uW + cFogNight.g * nW,
      cFogDay.b * dW + cFogDusk.b * uW + cFogNight.b * nW,
    );
    if (rW > 0.01) tmpColor.lerp(cFogRain, rW * 0.55);
    fog.color.copy(tmpColor);
    fog.density = 0.0014 + nW * 0.0005 + rW * 0.0014;

    hemiLight.color.setRGB(
      cSkyDay.r * dW + cSkyDusk.r * uW + cSkyNight.r * nW,
      cSkyDay.g * dW + cSkyDusk.g * uW + cSkyNight.g * nW,
      cSkyDay.b * dW + cSkyDusk.b * uW + cSkyNight.b * nW,
    );
    hemiLight.intensity = (1.34 * dW + 1.15 * uW + 0.78 * nW) * (1 - rW * 0.2);

    sunLight.color.setRGB(
      cSunDay.r * dW + cSunDusk.r * uW + cSunNight.r * nW,
      cSunDay.g * dW + cSunDusk.g * uW + cSunNight.g * nW,
      cSunDay.b * dW + cSunDusk.b * uW + cSunNight.b * nW,
    );
    sunLight.intensity = (2.25 * dW + 1.8 * uW + 0.92 * nW) * (1 - rW * 0.35);
    cloudMat.color.setHex(rW > 0.4 ? 0x6b7f9e : nW > 0.5 ? 0x415b8c : 0xffffff);

    // Posisi Matahari & Bulan
    const sunElev = Math.max(-0.2, dW * 0.55 + uW * 0.16 - nW * 0.35);
    sunDisc.visible = nW < 0.75 && rW < 0.7;
    sunDisc.position.set(85, 22 + sunElev * 130, -195);
    sunDisc.lookAt(0, 0, 0);

    moonDisc.visible = nW > 0.15;
    moonDisc.position.set(-75, 20 + nW * 95, -195);
    moonDisc.lookAt(0, 0, 0);

    // Update shaders & props animasi
    pondUniforms.uTime.value = t;
    pondUniforms.uNight.value = nW;
    seaUniforms.uTime.value = t;
    seaUniforms.uNight.value = nW;
    fallUniforms.uTime.value = t;
    plungeFoam.rotation.z = t * 0.9;
    boatGroup.position.y = 0.25 + Math.sin(t * 2.1) * 0.12;
    boatGroup.rotation.z = Math.sin(t * 1.6) * 0.05;
    swingPivot.rotation.z = Math.sin(t * 2.2) * 0.28;
    ftnJet.scale.y = 0.9 + Math.sin(t * 9) * 0.14;
    liftRing.rotation.z = t * 1.8;
    padRings.forEach((rm, idx) => {
      rm.rotation.z = t * (idx % 2 ? 1.5 : -1.5);
      rm.scale.setScalar(0.95 + 0.08 * Math.sin(t * 4 + idx));
    });
    trampMeshes.forEach((tm, idx) => {
      tm.scale.y = 1 + 0.18 * Math.sin(t * 5 + idx);
    });

    // Kupu-kupu beterbangan di Taman Bunga
    for (const bf of butterflies) {
      const a = bf.ang + t * bf.spd;
      bf.grp.position.set(
        -38 + Math.cos(a) * bf.rad,
        bf.yBase + Math.sin(t * 3.1 + bf.phase) * 0.45,
        -32 + Math.sin(a) * bf.rad,
      );
      bf.grp.rotation.y = -a;
      const flap = Math.sin(t * 18 + bf.phase) * 0.85;
      bf.lWing.rotation.y = flap;
      bf.rWing.rotation.y = -flap;
    }

    // Drift 3D multi-puff clouds
    let cloudIdx = 0;
    for (let i = 0; i < cloudSpecs.length; i++) {
      const cl = cloudSpecs[i];
      const a = cl.baseAng + t * cl.spd;
      cloudParentObj.position.set(
        Math.cos(a) * cl.rad,
        cl.y + Math.sin(t * 0.6 + cl.baseAng * 3) * 0.65,
        Math.sin(a) * cl.rad,
      );
      cloudParentObj.rotation.set(0, a + Math.PI * 0.5, 0);
      cloudParentObj.scale.setScalar(1);
      cloudParentObj.updateMatrix();
      for (const p of CLOUD_PUFFS) {
        cloudTmpObj.position.set(p[0] * cl.sc, p[1] * cl.sc, p[2] * cl.sc);
        cloudTmpObj.rotation.set(0, 0, 0);
        cloudTmpObj.scale.set(p[3] * cl.sc, p[4] * cl.sc, p[5] * cl.sc);
        cloudTmpObj.updateMatrix();
        cloudMatTmp.multiplyMatrices(cloudParentObj.matrix, cloudTmpObj.matrix);
        cloudInst.setMatrixAt(cloudIdx++, cloudMatTmp);
      }
    }
    cloudInst.instanceMatrix.needsUpdate = true;

    koiFish.forEach((kf, i) => {
      const ang = t * (0.45 + i * 0.08) + i * 1.35;
      kf.position.set(Math.cos(ang) * (3 + (i % 3) * 1.3), 0, Math.sin(ang) * (2 + (i % 2) * 1.1));
      kf.rotation.y = -ang;
    });

    portalOuter.rotation.z = t * 1.3;
    portalInner.rotation.z = -t * 2.1;
    stageRing.scale.setScalar(
      currentZone === "stage" || socialStageBurst > 0 || islandEvent.active === "kembangApi"
        ? 1.05 + 0.07 * Math.sin(t * 10)
        : 1,
    );

    // Mini Game 3D Coins (Koin Hunt + Hujan Koin Event!)
    mgCoinInst.count = 0;
    if (miniGame.active === "koin") {
      for (let i = 0; i < miniGame.huntCoins.length; i++) {
        const c = miniGame.huntCoins[i];
        if (c.collected) continue;
        dynObj.position.set(c.x, c.y + Math.sin(t * 4.5 + i) * 0.25, c.z);
        dynObj.rotation.set(0, t * 3.4 + i, 0);
        dynObj.scale.setScalar(1.25);
        dynObj.updateMatrix();
        mgCoinInst.setMatrixAt(mgCoinInst.count++, dynObj.matrix);
      }
    }
    if (islandEvent.active === "hujanKoin") {
      for (let i = 0; i < islandEvent.rainCoins.length; i++) {
        const c = islandEvent.rainCoins[i];
        if (c.taken || mgCoinInst.count >= 36) continue;
        dynObj.position.set(c.x, c.y, c.z);
        dynObj.rotation.set(0, t * 5 + i, 0);
        dynObj.scale.setScalar(1.35);
        dynObj.updateMatrix();
        mgCoinInst.setMatrixAt(mgCoinInst.count++, dynObj.matrix);
      }
    }
    if (mgCoinInst.count > 0) mgCoinInst.instanceMatrix.needsUpdate = true;

    // Mini Game 3D Jump Rings
    mgRingInst.count = 0;
    if (miniGame.active === "ring") {
      for (let i = 0; i < miniGame.rings.length; i++) {
        const rg = miniGame.rings[i];
        if (rg.passed) continue;
        dynObj.position.set(rg.x, rg.y + Math.sin(t * 3 + i) * 0.25, rg.z);
        dynObj.rotation.set(0, t * 1.4 + i, 0);
        dynObj.scale.setScalar(1.0 + 0.06 * Math.sin(t * 6 + i));
        dynObj.updateMatrix();
        mgRingInst.setMatrixAt(mgRingInst.count++, dynObj.matrix);
      }
      if (mgRingInst.count > 0) mgRingInst.instanceMatrix.needsUpdate = true;
    }

    // Mini Game Sprint Gate
    if (miniGame.active === "sprint" && SPRINT_GATES[miniGame.sprintIdx]) {
      const g = SPRINT_GATES[miniGame.sprintIdx];
      sprintBeacon.visible = true;
      sprintBeacon.position.set(g.x, 0, g.z);
      sprintBeacon.rotation.y = t * 1.5;
    } else {
      sprintBeacon.visible = false;
    }

    // Pancing Koi leaping fish animation
    if (miniGame.fishSplash > 0.02) {
      const u = 1 - miniGame.fishSplash / 1.25;
      catchKoi.visible = true;
      catchKoi.position.set(-46 + u * 3.2, 0.4 + Math.sin(u * Math.PI) * 3.6, 41.5 - u * 2.2);
      catchKoi.rotation.set(u * Math.PI * 2, 0.85, 0);
    } else {
      catchKoi.visible = false;
    }

    // Event Harta Karun Chest
    if (islandEvent.active === "hartaKarun" && !islandEvent.chestFound) {
      chestGroup.visible = true;
      chestGroup.position.set(
        islandEvent.chestX,
        islandEvent.chestY + Math.sin(t * 3.5) * 0.12,
        islandEvent.chestZ,
      );
      chestGroup.rotation.y = t * 1.1;
    } else {
      chestGroup.visible = false;
    }

    // Event Parade Naga 3D Dragon
    if (islandEvent.active === "paradeNaga") {
      paradeDragon.visible = true;
      for (let i = 0; i < dragonSegs.length; i++) {
        const a = islandEvent.dragonAngle - i * 0.085;
        dragonSegs[i].position.set(
          Math.cos(a) * 36,
          13.5 + Math.sin(a * 2.5) * 3.5 + Math.sin(t * 5 - i * 0.6) * 0.55,
          Math.sin(a) * 36,
        );
        dragonSegs[i].rotation.y = -a;
      }
    } else {
      paradeDragon.visible = false;
    }

    // Local avatar & contact shadow
    if (localAvatar) {
      const grounded = isGroundedVehicle(mySkin.veh);
      const bob = grounded ? 0 : 0.25 + 0.08 * Math.sin(t * 3.5);
      localAvatar.position.set(socialLocal.sx, socialLocal.sy + bob, socialLocal.sz);
      localAvatar.rotation.set(0, socialLocal.yaw, -socialLocal.steer * (grounded ? 0.06 : 0.16));
      animateRider(localAvatar, t, {
        speed: Math.abs(socialLocal.v) * 10 + (grounded ? 0 : 40),
        steer: socialLocal.steer,
        drift: 0,
        air: grounded ? Math.max(0, socialLocal.sy) : 1.5 + socialLocal.sy,
        turbo: socialLocal.hopFx > 0.3 || socialLocal.slideTimer > 0 ? 1 : 0,
        slow: 0,
        hero: false,
        detail: true,
      });
      const floorY = groundHeightAt(socialLocal.sx, socialLocal.sz, socialLocal.sy);
      const lift = Math.max(0, socialLocal.sy - floorY);
      localShadow.position.set(socialLocal.sx, floorY + 0.11, socialLocal.sz);
      localShadow.rotation.y = socialLocal.yaw;
      localShadow.scale.setScalar((mySkin.veh >= 8 ? 0.68 : 0.92) * Math.max(0.5, 1 - lift * 0.06));
      (localShadow.material as T.MeshBasicMaterial).opacity = Math.max(0.14, 0.46 - lift * 0.04);
    }

    // Remote avatars
    for (const peer of peers.values()) {
      if (!peer.mesh || !peer.shadow) continue;
      const grounded = isGroundedVehicle(peer.skin.veh);
      const bob = grounded ? 0 : 0.25 + 0.08 * Math.sin(t * 3.5 + peer.pilot);
      peer.mesh.position.set(peer.sx, peer.sy + bob, peer.sz);
      peer.mesh.rotation.set(0, peer.yaw, -peer.steer * (grounded ? 0.06 : 0.16));
      animateRider(peer.mesh, t, {
        speed: Math.abs(peer.v) * 10 + (grounded ? 0 : 40),
        steer: peer.steer,
        drift: 0,
        air: grounded ? Math.max(0, peer.sy) : 1.5 + peer.sy,
        turbo: peer.act === 2 || peer.act === 3 ? 1 : 0,
        slow: 0,
        hero: false,
        detail: true,
      });
      const pf = groundHeightAt(peer.sx, peer.sz, peer.sy);
      peer.shadow.position.set(peer.sx, pf + 0.11, peer.sz);
      peer.shadow.rotation.y = peer.yaw;
      peer.shadow.scale.setScalar(peer.skin.veh >= 8 ? 0.68 : 0.92);
    }

    // --- Camera Update FIRST ---
    cam.clearViewOffset();
    cam.fov = 56;
    cam.updateProjectionMatrix();
    const camYaw = socialLocal.yaw + socialCamYawOffset;
    const onHighBalcony = socialLocal.sy > 5.8 && Math.hypot(socialLocal.sx - TH_X, socialLocal.sz - TH_Z) < 10;
    const distBack = onHighBalcony ? 6.8 : 9.6;
    camGoal.set(
      socialLocal.sx + Math.sin(camYaw) * distBack,
      socialLocal.sy + (onHighBalcony ? 3.2 : 4.45),
      socialLocal.sz + Math.cos(camYaw) * distBack,
    );
    if (!camInit || dt <= 0) {
      cam.position.copy(camGoal);
      camInit = true;
    } else {
      cam.position.lerp(camGoal, 1 - Math.exp(-dt * 7.5));
    }
    camTarget.set(
      socialLocal.sx - Math.sin(camYaw) * 3.8,
      socialLocal.sy + 1.9,
      socialLocal.sz - Math.cos(camYaw) * 3.8,
    );
    cam.lookAt(camTarget);
    cam.updateMatrixWorld();
    const camQ = cam.quaternion;

    // Blossom canopy billboards (distance culled cleanly)
    const maxCanopyDistSq = tier === 0 ? 0 : tier === 1 ? 65 * 65 : 120 * 120;
    for (const cg of canopyGroups) {
      cg.mesh.count = 0;
      if (maxCanopyDistSq > 0) {
        for (let i = 0; i < cg.pts.length; i++) {
          const p = cg.pts[i];
          if (p.distanceToSquared(cam.position) > maxCanopyDistSq) continue;
          const w = 5.2 + 0.55 * Math.cos(i * 11.7);
          canopyObj.position.copy(p);
          canopyObj.position.y += 0.2 + 0.08 * Math.sin(i + t * 1.4);
          canopyObj.quaternion.copy(camQ);
          canopyObj.translateZ(0.85);
          canopyObj.rotateZ(0.14 * Math.sin(t * 0.65 + i));
          canopyObj.scale.set(w, w * 0.94, 1);
          canopyObj.updateMatrix();
          cg.mesh.setMatrixAt(cg.mesh.count++, canopyObj.matrix);
        }
      }
      if (cg.mesh.count > 0) {
        cg.mesh.instanceMatrix.clearUpdateRanges();
        cg.mesh.instanceMatrix.addUpdateRange(0, cg.mesh.count * 16);
        cg.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    // --- Pooled Brutal Effects (scaled safely for phone AUTO!) ---
    for (const m of fxMeshes) m.count = 0;
    const reduced = tier === 0;
    const scaleTier = tier >= 3 ? 1.3 : tier === 2 ? 1.05 : tier === 1 ? 0.68 : 0.34;

    // 1) Swirling Sakura petals around the player (always lush in every district!)
    const petalCount = Math.round((rW > 0.5 ? 60 : 185) * scaleTier);
    for (let i = 0; i < petalCount; i++) {
      const u = (i * 0.3717 + t * (0.065 + (i % 5) * 0.011)) % 1;
      const ang = i * 2.3999 + t * 0.14;
      const rad = 2.5 + ((i * 7.31) % 34);
      const px = socialLocal.sx + Math.cos(ang) * rad + Math.sin(t * 1.5 + i) * 1.5;
      const pz = socialLocal.sz + Math.sin(ang) * rad + Math.cos(t * 1.2 + i) * 1.2;
      const py = socialLocal.sy + 16.0 - u * 15.8;
      const sz = 0.36 + (i % 5) * 0.1;
      put3D(
        fxPetal,
        px,
        Math.max(0.22, py),
        pz,
        sz,
        sz * 0.78,
        PETAL_COLS[i % PETAL_COLS.length],
        t * 2.4 + i,
        t * 1.8 + i,
        t * 2.8,
      );
    }

    // 2) Rain Weather FX (slanted 3D rain streaks + ground splash rings around player!)
    if (rW > 0.05) {
      const rainDrops = Math.round(210 * scaleTier * rW);
      for (let i = 0; i < rainDrops; i++) {
        const u = (t * (1.85 + (i % 5) * 0.16) + i * 0.137) % 1;
        const ang = i * 2.399;
        const rad = 2.0 + ((i * 3.7) % 28);
        const rx = socialLocal.sx + Math.cos(ang) * rad - u * 2.2;
        const rz = socialLocal.sz + Math.sin(ang) * rad;
        const ry = socialLocal.sy + 18.0 - u * 18.5;
        if (ry > 0.35) {
          putBillboard(fxStreak, camQ, rx, ry, rz, 1.85, 0.11, i % 3 === 0 ? 0xdbf7ff : 0x8ad8ff, 1.44);
        } else {
          // Splash percikan di tanah/air!
          const sp = 0.75 + (i % 3) * 0.28;
          putBillboard(fxStar, camQ, rx, 0.25, rz, sp, sp * 0.45, 0xd8f8ff);
        }
      }
    }

    // 3) Lantern & Night Market Halos (semakin menyala terang saat senja & malam!)
    const nightBoost = 1.0 + uW * 0.45 + nW * 1.15;
    for (let i = 0; i < nightGlowAnchors.length; i++) {
      const [gx, gy, gz, hex] = nightGlowAnchors[i];
      const dxC = gx - cam.position.x,
        dzC = gz - cam.position.z;
      if (dxC * dxC + dzC * dzC > (reduced ? 48 * 48 : 88 * 88)) continue;
      const pulse = (0.88 + 0.15 * Math.sin(t * 4.2 + i)) * nightBoost;
      putBillboard(fxGlow, camQ, gx, gy, gz, 2.0 * pulse, 2.0 * pulse, hex);
    }

    // 4) Fireflies (terlebih ramai di malam & senja!)
    const fireflyCount = Math.round((44 + (uW + nW) * 48) * scaleTier);
    for (let i = 0; i < fireflyCount; i++) {
      const ang = i * 1.93 + t * 0.28;
      const rad = 4.0 + ((i * 6.13) % 32);
      const fx = socialLocal.sx + Math.cos(ang) * rad;
      const fz = socialLocal.sz + Math.sin(ang) * rad;
      const fy = 1.0 + (i % 6) * 1.2 + Math.sin(t * 2.5 + i) * 0.55;
      const pulse = 0.55 + 0.45 * Math.sin(t * 5.2 + i * 2.1);
      const gsz = (0.65 + (i % 3) * 0.24) * pulse * (1 + nW * 0.45);
      putBillboard(fxGlow, camQ, fx, fy, fz, gsz, gsz, i % 3 === 0 ? 0xffa836 : 0xffe27a);
      if (i % 2 === 0) putBillboard(fxStar, camQ, fx, fy, fz, gsz * 0.52, gsz * 0.52, 0xfffbe0, t + i);
    }

    // 5) Fountain Spray (Taman Bunga) & Waterfall Mist (Kolam) & Fishing Splash (Pantai Koi)
    const ftnSpray = Math.round(18 * scaleTier);
    for (let i = 0; i < ftnSpray; i++) {
      const u = (i / Math.max(1, ftnSpray) + t * 1.6) % 1;
      const a = i * 2.4 + t;
      putBillboard(
        fxStar,
        camQ,
        -38 + Math.cos(a) * u * 2.4,
        1.1 + Math.sin(u * Math.PI) * 3.3,
        -32 + Math.sin(a) * u * 2.4,
        0.55,
        0.55,
        0xb8faff,
        t * 2,
      );
    }
    const mistCount = Math.round(14 * scaleTier);
    for (let i = 0; i < mistCount; i++) {
      const u = (i / Math.max(1, mistCount) + t * 0.65) % 1;
      putBillboard(fxPuff, camQ, -21 + Math.sin(i * 19) * 1.8 + u * 2, 0.4 + u * 1.5, -8.7 + Math.cos(i * 13) * 1.5 + u * 1.8, 0.9 + u * 1.4, 0.9 + u * 1.4, 0xe8fdff);
    }
    if (miniGame.fishSplash > 0.05) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + t * 2;
        const u = 1 - miniGame.fishSplash / 1.25;
        putBillboard(fxPuff, camQ, -46 + Math.cos(a) * u * 3.4, 0.4 + Math.sin(u * Math.PI) * 2.4, 41.5 + Math.sin(a) * u * 3.4, 1.0, 1.0, 0xd8fdff);
        putBillboard(fxStar, camQ, -46 + Math.cos(a) * u * 3.0, 0.7 + Math.sin(u * Math.PI) * 3.0, 41.5 + Math.sin(a) * u * 3.0, 0.7, 0.7, 0xffcb54, t * 4);
      }
    }

    // 6) Fireworks (regular ambient + MASSIVE Kembang Api Festival Event + Stage Burst!)
    const isFwEvent = islandEvent.active === "kembangApi";
    const fwLoops = isFwEvent ? 3 : 1;
    const fwOrigins: [number, number][] = [
      [0, -24], [18, -16], [-18, -12], [38, -32], [-34, 28], [44, 2],
    ];
    for (let f = 0; f < fwLoops; f++) {
      const rate = isFwEvent ? 0.55 : 0.28;
      const fwCycle = (t * rate + f * 0.33) % 1;
      const fwIdx = Math.floor(t * rate + f * 0.33) + f * 2;
      const [fwX, fwZ] = fwOrigins[fwIdx % fwOrigins.length];
      const fwCol = FW_COLS[fwIdx % FW_COLS.length];
      if (fwCycle < 0.22) {
        const u = fwCycle / 0.22;
        putBillboard(fxGlow, camQ, fwX, 4 + u * 16, fwZ, 1.6, 1.6, 0xffe480);
      } else if (fwCycle < 0.84) {
        const u = (fwCycle - 0.22) / 0.62;
        const fade = 1 - u * 0.72;
        const cnt = Math.round((isFwEvent ? 42 : 34) * scaleTier);
        for (let i = 0; i < cnt; i++) {
          const theta = i * 2.399;
          const phi = Math.acos(1 - (2 * (i + 0.5)) / cnt);
          const rad = u * (isFwEvent ? 11.5 : 9.2);
          const bx = fwX + Math.sin(phi) * Math.cos(theta) * rad;
          const by = 20 + Math.cos(phi) * rad - u * u * 3.2;
          const bz = fwZ + Math.sin(phi) * Math.sin(theta) * rad;
          putBillboard(fxGlow, camQ, bx, by, bz, 1.2 * fade, 1.2 * fade, i % 3 === 0 ? 0xfff8d6 : fwCol);
          putBillboard(fxStar, camQ, bx, by, bz, 0.72 * fade, 0.72 * fade, 0xffffff, t * 2 + i);
        }
      }
    }
    if (socialStageBurst > 0) {
      const u = 1 - socialStageBurst / 1.2;
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        putBillboard(fxGlow, camQ, Math.cos(a) * u * 7.4, 6.2 + Math.sin(u * Math.PI) * 5.2, -21 + Math.sin(a) * u * 7.4, 1.3 * (1 - u * 0.5), 1.3 * (1 - u * 0.5), FW_COLS[i % FW_COLS.length]);
      }
    }

    // 7) Parade Dragon Sparks & Treasure Chest Beam
    if (islandEvent.active === "paradeNaga") {
      for (let i = 0; i < 16; i++) {
        const a = islandEvent.dragonAngle - i * 0.07;
        putBillboard(fxGlow, camQ, Math.cos(a) * 36, 13.0 + Math.sin(a * 2.5) * 3.5, Math.sin(a) * 36, 2.2, 2.2, i % 2 ? 0xffcb54 : 0xf6372b);
        putBillboard(fxStar, camQ, Math.cos(a) * 36 + Math.sin(t * 4 + i), 11.5 + Math.sin(a * 2.5) * 3.2 - (i % 4), Math.sin(a) * 36, 0.9, 0.9, 0xfff6c0, t * 3 + i);
      }
    }
    if (islandEvent.active === "hartaKarun" && !islandEvent.chestFound) {
      for (let i = 0; i < 8; i++) {
        putBillboard(fxGlow, camQ, islandEvent.chestX, islandEvent.chestY + 1 + i * 1.4, islandEvent.chestZ, 2.0 - i * 0.15, 2.0 - i * 0.15, 0xffcb54);
      }
    }

    // 8) Local action FX: Hop, Slide wind, Teleport swirl, Trampoline shockwave!
    if (socialLocal.hopFx > 0.04 || socialLocal.trampolineFx > 0.04) {
      const fxVal = Math.max(socialLocal.hopFx, socialLocal.trampolineFx);
      const u = 1 - fxVal;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 2;
        const rad = 0.7 + u * 3.2;
        put3D(fxPetal, socialLocal.sx + Math.cos(a) * rad, socialLocal.sy + 0.35 + u * 1.5, socialLocal.sz + Math.sin(a) * rad, 0.44 * fxVal, 0.34 * fxVal, i % 2 ? 0xff7da4 : 0xffcb54, t * 3, a, t * 2);
      }
    }
    if (socialLocal.teleportFx > 0.04) {
      const u = 1 - socialLocal.teleportFx;
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + t * 5;
        const rad = 1.2 + u * 3.5;
        putBillboard(fxGlow, camQ, socialLocal.sx + Math.cos(a) * rad, socialLocal.sy + 0.6 + u * 3.8, socialLocal.sz + Math.sin(a) * rad, 1.1 * socialLocal.teleportFx, 1.1 * socialLocal.teleportFx, i % 2 ? 0x21e6e3 : 0xffcb54);
        putBillboard(fxStar, camQ, socialLocal.sx + Math.cos(a) * rad, socialLocal.sy + 0.8 + u * 3.5, socialLocal.sz + Math.sin(a) * rad, 0.7 * socialLocal.teleportFx, 0.7 * socialLocal.teleportFx, 0xffffff, t * 4);
      }
    }
    if (socialLocal.slideTimer > 0) {
      for (let i = 0; i < 8; i++) {
        putBillboard(fxStar, camQ, socialLocal.sx + (Math.sin(i * 9 + t * 8) * 0.9), socialLocal.sy + 0.7 + (i % 3) * 0.4, socialLocal.sz + (Math.cos(i * 7 + t * 8) * 0.9), 0.75, 0.75, i % 2 ? 0xffcb54 : 0x21e6e3, t * 6);
      }
    }

    let totalParticles = 0;
    for (const m of fxMeshes) {
      totalParticles += m.count;
      if (m.count > 0) {
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, m.count * 16);
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) {
          m.instanceColor.clearUpdateRanges();
          m.instanceColor.addUpdateRange(0, m.count * 3);
          m.instanceColor.needsUpdate = true;
        }
      }
    }

    renderer.render(scene, cam);
    return totalParticles;
  }

  const tmpProj = new T.Vector3();
  const tmpFwd = new T.Vector3();
  function project(cam: T.PerspectiveCamera, x: number, y: number, z: number) {
    tmpProj.set(x, y, z);
    cam.getWorldDirection(tmpFwd);
    if (tmpProj.clone().sub(cam.position).dot(tmpFwd) <= 0) return null;
    tmpProj.project(cam);
    if (tmpProj.z > 1 || Math.abs(tmpProj.x) > 1.08 || Math.abs(tmpProj.y) > 1.08) return null;
    return {
      x: (tmpProj.x * 0.5 + 0.5) * innerWidth,
      y: (-tmpProj.y * 0.5 + 0.5) * innerHeight,
    };
  }

  return {
    draw,
    project,
    paintRankBoard,
    paintGuildBoard,
    resetCamera: () => {
      camInit = false;
    },
  };
}

export function peerBadgeColor(pilot: number) {
  return riderColors[pilot] || "#ffcb54";
}
