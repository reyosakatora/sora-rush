// Mode SOCIAL ISLAND: pulau melayang santai khas Sora Rush (solo + mabar real-time maks 8 pemain).
// Tanpa lap, tanpa timer balap, tanpa AI pembalap, tanpa rintangan menyakiti.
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
import { getFxTextures } from "./fxTextures";
import { flowers } from "./garden";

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
};

export type SocialZone =
  | ""
  | "plaza"
  | "stage"
  | "photo"
  | "rank"
  | "portal"
  | "pond";

export const QUICK_CHATS = [
  "Halo semua!",
  "Ayo foto bareng!",
  "Keren skinnya!",
  "Naik panggung yuk!",
  "Santai dulu",
  "Mantap jiwa!",
  "Gas balap habis ini?",
  "Sampai jumpa!",
];

export const socialLocal = {
  sx: 0,
  sz: 12,
  sy: 0,
  vy: 0,
  yaw: 0, // 0 = menghadap -Z (ke arah plaza tengah & panggung)
  v: 0,
  steer: 0,
  act: 0,
  hopFx: 0,
};

export let currentZone: SocialZone = "plaza";
export let socialCamYawOffset = 0;
let socialStageBurst = 0;

// Analog virtual joystick state for smooth 360-degree phone free-roam in Social Island
export const socialAnalog = { x: 0, y: 0, active: false };
export function setSocialAnalog(x: number, y: number, active: boolean) {
  socialAnalog.x = T.MathUtils.clamp(x, -1, 1);
  socialAnalog.y = T.MathUtils.clamp(y, -1, 1);
  socialAnalog.active = active;
}

type RemotePeer = {
  id: string;
  name: string;
  pilot: number;
  skin: Skin;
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

// Obstacles solid ringan agar avatar tidak menembus pagoda/batu air terjun/papan rank
const SOLIDS: [number, number, number][] = [
  [18, -15, 5.2], // Pagoda kecil
  [-24, -13, 4.4], // Tebing sumber air terjun
  [21, 5, 2.6], // Papan rank
];
const ISLAND_RADIUS = 34.5;

export function nudgeSocialCam(deltaYaw: number) {
  socialCamYawOffset = T.MathUtils.clamp(
    socialCamYawOffset + deltaYaw,
    -Math.PI,
    Math.PI,
  );
}

export function resetSocial(spawnIdx = 0, total = 1) {
  const angle = (spawnIdx / Math.max(1, total)) * Math.PI * 2;
  const spread = total > 1 ? 3.8 : 0;
  socialLocal.sx = Math.cos(angle) * spread;
  socialLocal.sz = 13 + Math.sin(angle) * spread;
  socialLocal.sy = 0;
  socialLocal.vy = 0;
  socialLocal.yaw = 0;
  socialLocal.v = 0;
  socialLocal.steer = 0;
  socialLocal.act = 0;
  socialLocal.hopFx = 0;
  socialCamYawOffset = 0;
  socialAnalog.x = 0;
  socialAnalog.y = 0;
  socialAnalog.active = false;
  currentZone = "plaza";
  headBubbles.clear();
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
      if (existing.skinKey !== skinKey) {
        existing.skinKey = ""; // paksa rebuild avatar di frame berikutnya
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
  // Jika pemain di atas panggung emot, nyalakan kembang api panggung!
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

function groundHeightAt(x: number, z: number): number {
  // Panggung Emot sedikit terangkat di utara (0, -21)
  const dStage = Math.hypot(x, z + 21);
  if (dStage < 6.4) return 0.65;
  if (dStage < 7.8) return 0.65 * (1 - (dStage - 6.4) / 1.4);
  return 0;
}

export function stepSocial(dt: number) {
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
    // Camera-relative free-roam movement: push stick any direction to glide & steer smoothly!
    const clampedMag = Math.min(1, (mag - 0.12) / 0.88);
    const camYaw = socialLocal.yaw + socialCamYawOffset;
    const stickAngle = Math.atan2(-socialAnalog.x, -socialAnalog.y);
    const goalYaw = camYaw + stickAngle;
    let dyaw = goalYaw - socialLocal.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const maxTurnStep = 5.4 * dt;
    const turnStep = T.MathUtils.clamp(dyaw, -maxTurnStep, maxTurnStep);
    socialLocal.yaw += turnStep;
    if (socialLocal.yaw > Math.PI) socialLocal.yaw -= Math.PI * 2;
    if (socialLocal.yaw < -Math.PI) socialLocal.yaw += Math.PI * 2;

    const steerTarget = T.MathUtils.clamp(-dyaw * 1.4, -1, 1);
    socialLocal.steer += (steerTarget - socialLocal.steer) * Math.min(1, dt * 11);

    const targetV = 16.0 * clampedMag;
    const dv = targetV - socialLocal.v;
    socialLocal.v += T.MathUtils.clamp(dv, -36 * dt, 36 * dt);

    // Move along smooth facing direction for natural turning arc
    socialLocal.sx += -Math.sin(socialLocal.yaw) * socialLocal.v * dt;
    socialLocal.sz += -Math.cos(socialLocal.yaw) * socialLocal.v * dt;
  } else {
    // Classic keyboard WASD/Arrows & D-pad control
    socialLocal.steer += (-keyTurn - socialLocal.steer) * Math.min(1, dt * 10);
    socialLocal.yaw += keyTurn * 2.15 * dt;
    if (socialLocal.yaw > Math.PI) socialLocal.yaw -= Math.PI * 2;
    if (socialLocal.yaw < -Math.PI) socialLocal.yaw += Math.PI * 2;

    const targetV = keyFwd > 0 ? 15.5 : keyFwd < 0 ? -8.5 : 0;
    const accel = targetV !== 0 ? 34 : 26;
    const dv = targetV - socialLocal.v;
    socialLocal.v += T.MathUtils.clamp(dv, -accel * dt, accel * dt);

    socialLocal.sx += -Math.sin(socialLocal.yaw) * socialLocal.v * dt;
    socialLocal.sz += -Math.cos(socialLocal.yaw) * socialLocal.v * dt;
  }

  // Gently recenter camera orbit when driving
  if (Math.abs(socialLocal.v) > 2.5 && Math.abs(socialCamYawOffset) > 0.005) {
    socialCamYawOffset *= Math.exp(-dt * 2.2);
  }

  // Soft island rim containment
  const r = Math.hypot(socialLocal.sx, socialLocal.sz);
  if (r > ISLAND_RADIUS) {
    const k = ISLAND_RADIUS / r;
    socialLocal.sx *= k;
    socialLocal.sz *= k;
  }

  // Soft collision around buildings/rocks
  for (const [ox, oz, rad] of SOLIDS) {
    const dx = socialLocal.sx - ox;
    const dz = socialLocal.sz - oz;
    const dist = Math.hypot(dx, dz);
    if (dist < rad && dist > 0.001) {
      socialLocal.sx = ox + (dx / dist) * rad;
      socialLocal.sz = oz + (dz / dist) * rad;
    }
  }

  // Playful hop
  const floorY = groundHeightAt(socialLocal.sx, socialLocal.sz);
  if (hop && socialLocal.sy <= floorY + 0.05 && socialLocal.vy <= 0) {
    socialLocal.vy = 8.4;
    socialLocal.hopFx = 1;
  }
  socialLocal.vy -= 21 * dt;
  socialLocal.sy += socialLocal.vy * dt;
  if (socialLocal.sy <= floorY) {
    socialLocal.sy = floorY;
    socialLocal.vy = 0;
  }
  socialLocal.hopFx = Math.max(0, socialLocal.hopFx - dt * 2.4);
  socialStageBurst = Math.max(0, socialStageBurst - dt);
  socialLocal.act =
    socialLocal.sy > floorY + 0.2
      ? 2
      : Math.abs(socialLocal.v) > 1.2
        ? 1
        : 0;

  // Detect active interactive zone
  const dStage = Math.hypot(socialLocal.sx, socialLocal.sz + 21);
  const dPhoto = Math.hypot(socialLocal.sx + 16, socialLocal.sz - 15);
  const dRank = Math.hypot(socialLocal.sx - 21, socialLocal.sz - 5);
  const dPortal = Math.hypot(socialLocal.sx - 15, socialLocal.sz - 20);
  const dPond = Math.hypot(socialLocal.sx + 19, socialLocal.sz + 7);
  const dPlaza = Math.hypot(socialLocal.sx, socialLocal.sz);
  if (dPortal < 5.5) currentZone = "portal";
  else if (dStage < 7.6) currentZone = "stage";
  else if (dPhoto < 6.5) currentZone = "photo";
  else if (dRank < 6.8) currentZone = "rank";
  else if (dPond < 10.5) currentZone = "pond";
  else if (dPlaza < 9.5) currentZone = "plaza";
  else currentZone = "";

  // Interpolate remote peers smoothly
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

  // Expire bubbles using clamped simulation dt (matches race.ts notice timing)
  for (const [k, b] of headBubbles) {
    b.left -= dt;
    if (b.left <= 0) headBubbles.delete(k);
  }
}

// ---------- CanvasTexture helpers for flat poster signs & rank board ----------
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
) {
  const map = makePosterTexture(w, h, (c) => {
    c.fillStyle = "#11213e";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = accent;
    c.lineWidth = 10;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#f6372b";
    c.fillRect(14, 14, 22, h - 28);
    c.fillRect(w - 36, 14, 22, h - 28);
    c.textAlign = "center";
    c.fillStyle = "#fff6da";
    c.font = '700 54px "Racing Sans One",sans-serif';
    c.fillText(title, w / 2, h * 0.54, w - 100);
    if (sub) {
      c.fillStyle = accent;
      c.font = '700 28px "Barlow Condensed",sans-serif';
      c.fillText(sub, w / 2, h * 0.83, w - 100);
    }
  });
  return map;
}

// ---------- 3D Social Island Builder & Renderer (Stylized Japanese Poster + Brutal Pooled FX) ----------
export function createSocialWorld(
  birdTemplate: T.Group,
  gateTemplate: T.Group,
  treeTemplate: T.Group,
  roundShadeTex: T.CanvasTexture,
  craneShadeTex: T.CanvasTexture,
) {
  const scene = new T.Scene();
  // Warm golden atmospheric haze (subtle so colors stay bold, crisp, never washed out)
  scene.fog = new T.FogExp2(0xffdfb8, 0.0017);

  // 3-point stylized poster lighting: rich sky/ground contrast + warm sun key + coral-gold rim light
  scene.add(new T.HemisphereLight(0xfff5de, 0x3b4d82, 1.32));
  const sunLight = new T.DirectionalLight(0xffe1b0, 2.25);
  sunLight.position.set(36, 42, -52);
  scene.add(sunLight);
  const rimLight = new T.DirectionalLight(0xff9b6b, 0.78);
  rimLight.position.set(-34, 20, 32);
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

  // --- 1. Sky Dome Panorama (2048x1024 poster sky, unobstructed radiant sun, crisp Fuji, billowy clouds) ---
  const skyTex = makePosterTexture(2048, 1024, (c) => {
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

    // Subtle sunlit upper sky streaks (ukiyo-e brushwork)
    let seed = 4219;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 64; i++) {
      const sx = rnd() * 2048;
      const sy = 90 + rnd() * 310;
      const len = 60 + rnd() * 170;
      const h = 2 + rnd() * 5;
      c.fillStyle = sy < 230 ? "rgba(235,252,255,0.22)" : "rgba(255,244,212,0.34)";
      c.beginPath();
      c.ellipse(sx, sy, len, h, -0.04, 0, Math.PI * 2);
      c.fill();
    }

    // Radiant unobstructed Japanese poster sun (fully visible inside North viewport!)
    const sunX = 1475,
      sunY = 428;
    for (const [rad, col] of [
      [106, "rgba(255,240,196,0.16)"],
      [80, "rgba(255,244,210,0.28)"],
      [60, "rgba(255,247,222,0.45)"],
      [50, "#1b294a"],
      [47.5, "#fff7db"],
      [42.5, "#ff4224"],
    ] as const) {
      c.beginPath();
      c.arc(sunX, sunY, rad, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
    }
    // Warm crimson-to-tangerine gradient + subtle poster lines inside sun disc
    c.save();
    c.beginPath();
    c.arc(sunX, sunY, 42.5, 0, Math.PI * 2);
    c.clip();
    const sg = c.createLinearGradient(sunX, sunY - 42.5, sunX, sunY + 42.5);
    sg.addColorStop(0, "#f51e28");
    sg.addColorStop(1, "#ff7b33");
    c.fillStyle = sg;
    c.fillRect(sunX - 43, sunY - 43, 86, 86);
    c.fillStyle = "rgba(255,196,112,0.24)";
    for (let j = 0; j < 9; j++) {
      c.fillRect(sunX - 43, sunY + 5 + j * 4.2, 86, 1.3 + j * 0.14);
    }
    c.restore();

    // Soft painted high-altitude rounded cloud clusters (well behind & clear of sun)
    const drawSkyCloud = (cx: number, cy: number, sc: number) => {
      c.save();
      c.translate(cx, cy);
      c.scale(sc, sc);
      const puffs: [number, number, number, number][] = [
        [-58, 12, 34, 20],
        [-22, 0, 42, 26],
        [24, 4, 38, 23],
        [62, 14, 28, 17],
        [0, 14, 54, 18],
      ];
      for (const [px, py, rx, ry] of puffs) {
        c.fillStyle = "rgba(232,160,126,0.52)";
        c.beginPath();
        c.ellipse(px, py + 7, rx * 1.03, ry * 0.9, 0, 0, Math.PI * 2);
        c.fill();
      }
      for (const [px, py, rx, ry] of puffs) {
        c.fillStyle = "#fff5dc";
        c.beginPath();
        c.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    };
    drawSkyCloud(260, 315, 0.85);
    drawSkyCloud(890, 290, 0.92);
    drawSkyCloud(1210, 340, 0.72);
    drawSkyCloud(1830, 320, 0.9);

    // Illustrated Mount Fuji with dark ink outline, ridge brushwork & jagged snow cap
    const drawFuji = (fx: number, fy: number, sc: number) => {
      c.save();
      c.translate(fx, fy);
      c.scale(sc, sc);
      // Bold ink silhouette border
      c.fillStyle = "#192d4f";
      c.beginPath();
      c.moveTo(-258, 134);
      c.lineTo(-46, -4);
      c.lineTo(46, -4);
      c.lineTo(258, 134);
      c.closePath();
      c.fill();
      // Indigo mountain body
      c.fillStyle = "#2b5682";
      c.beginPath();
      c.moveTo(-248, 134);
      c.lineTo(-42, 0);
      c.lineTo(42, 0);
      c.lineTo(248, 134);
      c.closePath();
      c.fill();
      // Faceted light & shadow ridges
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
      // Crisp cream-white snow cap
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
      // Cool glacier shadow on left slope of snow cap
      c.fillStyle = "#b9d7e6";
      c.beginPath();
      c.moveTo(-42, 0);
      c.lineTo(-8, 0);
      c.lineTo(-34, 48);
      c.lineTo(-56, 62);
      c.lineTo(-78, 40);
      c.lineTo(-108, 52);
      c.closePath();
      c.fill();
      c.restore();
    };
    drawFuji(520, 398, 1.02);
    drawFuji(1715, 425, 0.72);

    // Distant flying crane silhouettes
    const drawFlock = (bx: number, by: number, sc: number) => {
      c.fillStyle = "#1c3354";
      for (let j = 0; j < 4; j++) {
        const x = bx + j * 28 * sc;
        const y = by + Math.abs(j - 1) * 10 * sc;
        c.beginPath();
        c.moveTo(x - 12 * sc, y - 5 * sc);
        c.lineTo(x, y);
        c.lineTo(x + 12 * sc, y - 5 * sc);
        c.lineTo(x, y + 4 * sc);
        c.closePath();
        c.fill();
      }
    };
    drawFlock(1140, 265, 0.9);
    drawFlock(340, 250, 0.75);

    // Layered billowing Japanese poster clouds along the lower horizon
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
  skyTex.wrapS = T.RepeatWrapping;
  const skyDome = new T.Mesh(
    new T.SphereGeometry(240, 32, 18),
    new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false }),
  );
  scene.add(skyDome);

  // --- 2. Floating Main Island (Textured Grass Meadow + Faceted Cliffs + Multi-Puff Clouds) ---
  const island = new T.Group();
  scene.add(island);

  // Rich procedural grass ground texture (radial gradient + painted tufts + clover + fallen sakura petals)
  const grassTex = makePosterTexture(1024, 1024, (c) => {
    const rg = c.createRadialGradient(512, 512, 85, 512, 512, 512);
    rg.addColorStop(0, "#50b37c");
    rg.addColorStop(0.45, "#3f9f72");
    rg.addColorStop(0.78, "#2c8264");
    rg.addColorStop(0.95, "#216758");
    rg.addColorStop(1, "#194f4a");
    c.fillStyle = rg;
    c.fillRect(0, 0, 1024, 1024);

    // Subtle sunlit meadow patches & shaded pockets
    let s = 9173;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 42; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 140 + rnd() * 310;
      const px = 512 + Math.cos(a) * d;
      const py = 512 + Math.sin(a) * d;
      const rad = 38 + rnd() * 68;
      c.fillStyle = i % 2 ? "rgba(130,224,148,0.16)" : "rgba(18,74,64,0.14)";
      c.beginPath();
      c.ellipse(px, py, rad, rad * (0.65 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }

    // Hand-painted grass blade tufts across the meadow
    for (let i = 0; i < 950; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 135 + Math.sqrt(rnd()) * 355;
      const gx = 512 + Math.cos(a) * d;
      const gy = 512 + Math.sin(a) * d;
      const dark = i % 3 === 0;
      c.strokeStyle = dark
        ? "rgba(18,74,60,0.45)"
        : i % 2
          ? "rgba(148,232,146,0.42)"
          : "rgba(98,198,128,0.4)";
      c.lineWidth = 2.2;
      c.lineCap = "round";
      const h = 6 + rnd() * 9;
      for (let b = -1; b <= 1; b++) {
        c.beginPath();
        c.moveTo(gx + b * 3, gy);
        c.lineTo(gx + b * 6 + (rnd() - 0.5) * 3, gy - h);
        c.stroke();
      }
    }

    // Tiny clover/wildflower dots + scattered fallen sakura petals on the grass
    for (let i = 0; i < 340; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 148 + rnd() * 340;
      const fx = 512 + Math.cos(a) * d;
      const fy = 512 + Math.sin(a) * d;
      c.fillStyle =
        i % 3 === 0
          ? "#ff9bb5"
          : i % 3 === 1
            ? "#ffd8e4"
            : i % 5 === 0
              ? "#ffdf78"
              : "#fff7dc";
      c.beginPath();
      c.ellipse(fx, fy, 2.5 + rnd() * 2.5, 1.5 + rnd() * 1.4, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }

    // Crisp stone-rim garden border ring near the island edge
    c.strokeStyle = "rgba(25,52,72,0.35)";
    c.lineWidth = 10;
    c.beginPath();
    c.arc(512, 512, 488, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "rgba(176,228,166,0.28)";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(512, 512, 476, 0, Math.PI * 2);
    c.stroke();
  });
  grassTex.anisotropy = 8;

  // Main grass disc (top cap uses textured grass, side lip uses rich moss toon)
  const grassSideMat = toon(0x28785d);
  const grassTopMat = new T.MeshToonMaterial({ map: grassTex });
  const topGrass = new T.Mesh(
    new T.CylinderGeometry(37.6, 36.2, 2.2, 36),
    [grassSideMat, grassTopMat, grassSideMat],
  );
  topGrass.position.y = -1.1;
  island.add(topGrass);

  // Faceted rocky cliff underside (rich indigo-slate strata)
  const cliffUpper = new T.Mesh(
    new T.CylinderGeometry(36.2, 24.5, 13.5, 16),
    toon(0x2e3b5c),
  );
  cliffUpper.position.y = -8.9;
  island.add(cliffUpper);
  const cliffLower = new T.Mesh(
    new T.ConeGeometry(24.5, 22, 14),
    toon(0x1f2a47),
  );
  cliffLower.rotation.x = Math.PI;
  cliffLower.position.y = -26.5;
  island.add(cliffLower);

  // Static toon batching container (collapses hundreds of static prop meshes into ~6 InstancedMesh draw calls!)
  const staticBatchGroup = new T.Group();
  island.add(staticBatchGroup);

  // Perimeter decorative boulders & garden flower bushes around island edge
  const bushCols = [0x227866, 0x359c78, 0x1a5f59];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.14;
    const rad = 34.4 + (i % 2) * 1.1;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    // Leave clearings near south Torii & waterfall
    if (Math.abs(rx) < 8 && rz > 22) continue;
    if (rx < -14 && rz < -2 && rz > -18) continue;
    const isRock = i % 3 === 0;
    if (isRock) {
      const rk = addMesh(
        rockGeo,
        toon(i % 2 ? 0x455575 : 0x354361),
        staticBatchGroup,
        rx,
        0.55,
        rz,
        1.4 + (i % 3) * 0.35,
        0.85 + (i % 2) * 0.35,
        1.25 + (i % 2) * 0.3,
      );
      rk.rotation.set(i * 0.4, i * 1.1, i * 0.2);
    } else {
      addMesh(
        sph,
        toon(bushCols[i % bushCols.length]),
        staticBatchGroup,
        rx,
        0.55,
        rz,
        1.65,
        1.05,
        1.55,
      );
      addMesh(
        sph,
        toon(0xff89ab),
        staticBatchGroup,
        rx + Math.cos(a + 0.5) * 0.8,
        1.15,
        rz + Math.sin(a + 0.5) * 0.8,
        0.42,
        0.38,
        0.42,
      );
    }
  }

  // Real multi-puff 3D cloud clusters (all 70 puffs rendered in 1 single InstancedMesh draw call!)
  type CloudSpec = { baseAng: number; rad: number; y: number; spd: number; sc: number };
  const cloudSpecs: CloudSpec[] = [];
  const CLOUD_PUFFS: [number, number, number, number, number, number, number][] = [
    [0, -0.8, 0, 7.6, 2.3, 5.4, 0xffd7b0],
    [-3.8, 0.4, 0.6, 4.4, 2.6, 4.0, 0xfff7e2],
    [0.6, 1.3, -0.3, 5.2, 3.2, 4.5, 0xfff9ea],
    [4.6, 0.3, 0.4, 4.0, 2.4, 3.6, 0xfff5db],
    [-1.6, 0.5, -2.4, 3.8, 2.2, 3.4, 0xffe6c4],
  ];
  for (let i = 0; i < 14; i++) {
    cloudSpecs.push({
      baseAng: (i / 14) * Math.PI * 2,
      rad: 52 + (i % 3) * 14,
      y: -7.5 - (i % 3) * 3.8,
      spd: 0.008 + (i % 3) * 0.004,
      sc: 0.85 + (i % 4) * 0.22,
    });
  }
  const cloudInst = new T.InstancedMesh(
    sph,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.93 }),
    cloudSpecs.length * CLOUD_PUFFS.length,
  );
  cloudInst.frustumCulled = false;
  cloudInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  {
    const cCol = new T.Color();
    let ci = 0;
    for (let i = 0; i < cloudSpecs.length; i++) {
      for (const p of CLOUD_PUFFS) {
        cloudInst.setColorAt(ci++, cCol.setHex(p[6]));
      }
    }
    if (cloudInst.instanceColor) cloudInst.instanceColor.needsUpdate = true;
  }
  island.add(cloudInst);
  const cloudTmpObj = new T.Object3D();
  const cloudParentObj = new T.Object3D();
  const cloudMatTmp = new T.Matrix4();

  // --- Helper: Stylized Poster Sakura Trees with Illustrated Blossom Canopies (`flowers` billboards!) ---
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
      [0xe65a88, 0xff93b0, 0xffd5de], // Deep vibrant sakura
      [0xf2769f, 0xffadc2, 0xfff0f4], // Soft blossom sakura
      [0x196973, 0x2a8e84, 0x5eb88d], // Lush pine-jade accent
    ][kind % 3];
    tr.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.material = o.material.clone();
      if (/Crown|Bloom/.test(o.name)) {
        // Low-poly faceted bloom core (20 tris vs 500 tris = 25x faster!) paired with painted blossom canopies
        o.geometry = leafletGeo;
        o.scale.multiplyScalar(0.45);
        o.material.color.setHex(
          pal[o.name === "Crown" ? 2 : Math.round(o.position.y * 5) % 2],
        );
      } else {
        // Rich dark Japanese cherry-wood trunk & branches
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
      // Keep Crown + every 2nd Bloom (5-6 lush billboards per tree, 50% less fill-rate overdraw!)
      if (o.name === "Crown" || bi++ % 2 === 0) {
        canopyPoints[kind % 3].push(o.getWorldPosition(new T.Vector3()));
      }
    });
  }

  // 3 Floating Satellite Islets with stylized trees
  const miniIslets: [number, number, number, number, number][] = [
    [-58, 3.5, -38, 1.15, 0],
    [62, 5.5, -35, 1.05, 1],
    [55, -1.5, 42, 0.95, 2],
  ];
  for (const [ix, iy, iz, sc, kind] of miniIslets) {
    const g = new T.Group();
    g.position.set(ix, iy, iz);
    addMesh(
      new T.CylinderGeometry(8.5 * sc, 3.0 * sc, 11.5 * sc, 8),
      toon(0x283554),
      g,
      0,
      -5.8 * sc,
      0,
    );
    addMesh(
      new T.CylinderGeometry(9.3 * sc, 8.6 * sc, 1.5 * sc, 10),
      toon(0x3a926f),
      g,
      0,
      0,
      0,
    );
    const mt = styleTree(treeTemplate, kind);
    mt.position.set(0, 0.5, 0);
    mt.scale.setScalar(1.38 * sc);
    g.add(mt);
    staticBatchGroup.add(g);
    registerTreeCanopy(mt, kind);
  }

  // --- 3. Detailed Central Plaza (0, 0) + Textured Flagstone Paths ---
  const plazaTex = makePosterTexture(1024, 1024, (c) => {
    // Warm stone radial mosaic base
    const pg = c.createRadialGradient(512, 512, 80, 512, 512, 512);
    pg.addColorStop(0, "#fff2d2");
    pg.addColorStop(0.6, "#f2ddb2");
    pg.addColorStop(0.92, "#dfc494");
    pg.addColorStop(1, "#c2a272");
    c.fillStyle = pg;
    c.fillRect(0, 0, 1024, 1024);

    // Radial stone flagstone masonry lines & subtle stone tint variation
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
          (i + ring) % 3 === 0
            ? "rgba(255,250,235,0.22)"
            : (i + ring) % 2
              ? "rgba(184,142,88,0.12)"
              : "rgba(17,33,62,0.05)";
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

    // Crisp outer ink & vermilion festival rings + gold corner studs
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
    c.strokeStyle = "#11213e";
    c.lineWidth = 10;
    c.beginPath();
    c.arc(512, 512, 405, 0, Math.PI * 2);
    c.stroke();

    // Gold decorative rivets along outer ring
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      c.fillStyle = "#ffcb54";
      c.beginPath();
      c.arc(512 + Math.cos(a) * 442, 512 + Math.sin(a) * 442, 7.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#11213e";
      c.lineWidth = 2.5;
      c.stroke();
    }

    // Center Sora Rush compass medallion with depth ring
    c.fillStyle = "rgba(17,33,62,0.22)";
    c.beginPath();
    c.arc(518, 518, 178, 0, Math.PI * 2);
    c.fill();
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

  // Raised stone plaza base + dark slate step curb
  addMesh(
    new T.CylinderGeometry(11.45, 11.85, 0.2, 40),
    toon(0x3a4766),
    island,
    0,
    0.04,
    0,
  );
  const plazaMesh = new T.Mesh(
    new T.CylinderGeometry(10.95, 11.2, 0.24, 40),
    [toon(0x4b5775), new T.MeshToonMaterial({ map: plazaTex }), toon(0x4b5775)],
  );
  plazaMesh.position.y = 0.08;
  island.add(plazaMesh);

  // Textured Japanese flagstone paving (replaces plain cream slabs!)
  const pathTex = makePosterTexture(512, 512, (c) => {
    c.fillStyle = "#48546d"; // dark slate mortar grout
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
        const pad = 4.5;
        const colFill = tones[Math.floor(pr() * tones.length)];
        c.fillStyle = colFill;
        c.beginPath();
        c.roundRect(x + pad, y + pad, cw - pad * 2, rh - pad * 2, 7);
        c.fill();
        // Top sunlit bevel highlight
        c.fillStyle = "rgba(255,252,240,0.34)";
        c.fillRect(x + pad + 4, y + pad + 2, cw - pad * 2 - 8, 5);
        // Bottom stone shadow bevel
        c.fillStyle = "rgba(42,38,58,0.18)";
        c.fillRect(x + pad + 4, y + rh - pad - 6, cw - pad * 2 - 8, 5);
        // Subtle stone speckle
        for (let k = 0; k < 6; k++) {
          c.fillStyle = k % 2 ? "rgba(90,72,56,0.12)" : "rgba(255,250,235,0.2)";
          c.fillRect(x + 12 + pr() * (cw - 24), y + 10 + pr() * (rh - 20), 4, 3);
        }
      }
    }
    // Dark stone curb rails on left & right edges + subtle moss accents
    for (const ex of [0, 488]) {
      c.fillStyle = "#2b3754";
      c.fillRect(ex, 0, 24, 512);
      c.fillStyle = "#526387";
      c.fillRect(ex + 4, 0, 16, 512);
    }
    for (let m = 0; m < 14; m++) {
      c.fillStyle = "rgba(56,142,102,0.42)";
      c.beginPath();
      c.arc(m % 2 ? 26 : 486, 18 + m * 35, 6 + pr() * 5, 0, Math.PI * 2);
      c.fill();
    }
  });
  pathTex.wrapS = pathTex.wrapT = T.RepeatWrapping;
  pathTex.anisotropy = 8;

  // Jalan setapak batu menuju tiap landmark (width = across, depth = along, rotated cleanly)
  const paths: [number, number, number, number, number][] = [
    [0, 17, 4.3, 14, 0], // Plaza -> Torii selatan
    [0, -13, 4.3, 12, 0], // Plaza -> Panggung emot utara
    [13, 3, 3.3, 13, Math.PI / 2 + 0.22], // Plaza -> Papan rank timur
    [-11, 10, 3.2, 11, Math.PI / 2 - 0.75], // Plaza -> Area foto barat daya
    [10, 13, 3.2, 11, Math.PI / 2 + 0.68], // Plaza -> Gerbang portal tenggara
    [-12, -5, 3.2, 11, Math.PI / 2 - 0.35], // Plaza -> Kolam & air terjun
  ];
  for (const [px, pz, pw, pd, rot] of paths) {
    const texClone = pathTex.clone();
    texClone.needsUpdate = true;
    texClone.repeat.set(1, Math.max(1, Math.round(pd / pw)));
    const pMat = new T.MeshToonMaterial({ map: texClone });
    const sideMat = toon(0x364362);
    const p = new T.Mesh(box, [sideMat, sideMat, pMat, sideMat, sideMat, sideMat]);
    p.position.set(px, 0.05, pz);
    p.scale.set(pw, 0.14, pd);
    p.rotation.y = rot;
    island.add(p);
  }

  // --- Contact Shadow Batch (1 single draw call for all static island structures & trees!) ---
  const shadowSpecs: [number, number, number, number, number][] = [];
  function queueShadow(x: number, z: number, rx: number, rz = rx, y = 0.085) {
    shadowSpecs.push([x, y, z, rx, rz]);
  }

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
      map: makeSign("SOCIAL ISLAND", "PULAU SANTAI • SORA RUSH"),
      side: T.DoubleSide,
    }),
  );
  welcomeBanner.position.set(0, 5.2, 23.6);
  island.add(welcomeBanner);

  // --- 5. Illustrated Sakura Trees around the island (with blossom canopies + contact shadows!) ---
  const treeSpots: [number, number, number, number][] = [
    [-25, 4, 1.62, 0],
    [-22, 22, 1.42, 1],
    [-11, -24, 1.58, 0],
    [12, -25, 1.52, 1],
    [27, -7, 1.62, 0],
    [25, 15, 1.38, 1],
    [-8, 25, 1.42, 0],
    [-28, -16, 1.45, 2], // Pine-jade contrast beside waterfall cliff
    [28, -20, 1.35, 2],  // Pine-jade contrast behind pagoda
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, sc, kind] = treeSpots[i];
    const tr = styleTree(treeTemplate, kind);
    tr.position.set(tx, 0, tz);
    tr.scale.setScalar(sc);
    tr.rotation.y = i * 1.15;
    staticBatchGroup.add(tr);
    registerTreeCanopy(tr, kind);
    queueShadow(tx, tz, 4.6 * sc, 4.2 * sc);
  }

  // Bake instanced blossom canopy meshes (3 draw calls total for all lush illustrated canopies!)
  const canopyGeo = new T.PlaneGeometry(1, 1);
  const canopyGroups = canopyPoints.map((pts, k) => {
    const m = new T.InstancedMesh(canopyGeo, canopyMats[k], Math.max(1, pts.length));
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
    return { mesh: m, pts };
  });

  // --- 6. Detailed Multi-Story Japanese Pagoda (North-East 18, -15) ---
  const shojiTex = makePosterTexture(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#fff5ba");
    g.addColorStop(0.55, "#ffd466");
    g.addColorStop(1, "#ff9e3b");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    // Warm glowing paper grid lattice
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
  const pagoda = new T.Group();
  pagoda.position.set(18, 0, -15);
  const pagodaWindows = new T.Group();
  pagodaWindows.position.set(18, 0, -15);
  island.add(pagodaWindows);
  queueShadow(18, -15, 7.8, 7.6);
  // Two-tier carved stone foundation + entry steps
  addMesh(box, toon(0x2c3754), pagoda, 0, 0.3, 0, 8.8, 0.6, 8.8);
  addMesh(box, toon(0x465578), pagoda, 0, 0.72, 0, 7.8, 0.34, 7.8);
  addMesh(box, toon(0xd8be8f), pagoda, 0, 0.32, 4.7, 2.8, 0.64, 1.2);
  addMesh(box, toon(0xc4a776), pagoda, 0, 0.16, 5.5, 2.8, 0.32, 0.9);

  const pagodaGlowAnchors: [number, number, number][] = [];
  for (let lv = 0; lv < 4; lv++) {
    const w = 5.9 - lv * 1.02;
    const h = lv === 3 ? 2.1 : 2.65;
    const y = 2.1 + lv * 3.05;
    // Crimson lacquered walls + dark under-eave shadow band
    addMesh(box, toon(0xb52527), pagoda, 0, y, 0, w, h, w);
    addMesh(box, toon(0x5c1522), pagoda, 0, y + h * 0.42, 0, w * 1.03, 0.32, w * 1.03);
    // Corner ink pillars & gold railing posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addMesh(box, toon(ink), pagoda, sx * (w * 0.505), y, sz * (w * 0.505), 0.28, h + 0.15, 0.28);
        // Upturned roof corner eave fins
        const fin = addMesh(
          roofGeo,
          toon(ink),
          pagoda,
          sx * (w * 0.68),
          y + h * 0.55 + 0.35,
          sz * (w * 0.68),
          w * 0.28,
          0.95,
          w * 0.28,
        );
        fin.rotation.x = sz * 0.55;
        fin.rotation.z = -sx * 0.55;
      }
    }
    // Glowing shoji windows on all 4 faces
    for (const s of [-1, 1]) {
      addMesh(box, shojiMat, pagodaWindows, 0, y - 0.05, s * (w * 0.505), w * 0.46, h * 0.48, 0.1);
      addMesh(box, shojiMat, pagodaWindows, s * (w * 0.505), y - 0.05, 0, 0.1, h * 0.48, w * 0.46);
    }
    pagodaGlowAnchors.push([18, y, -15 + w * 0.58], [18 - w * 0.58, y, -15]);
    // Vermilion & gold eave fascia + layered dark tiled roof
    addMesh(box, toon(0xff7838), pagoda, 0, y + h * 0.46, 0, w * 1.42, 0.22, w * 1.42);
    addMesh(box, toon(gold), pagoda, 0, y + h * 0.46 - 0.14, 0, w * 1.36, 0.09, w * 1.36);
    addMesh(roofGeo, toon(ink), pagoda, 0, y + h * 0.5 + 0.85, 0, w * 1.28, 1.85, w * 1.28);
  }
  // Ornate golden sorin spire with sacred rings & glowing jewel top
  addMesh(cone, toon(gold), pagoda, 0, 14.3, 0, 0.36, 2.8, 0.36);
  for (let r = 0; r < 4; r++) {
    addMesh(cyl, toon(0xffe178), pagoda, 0, 13.5 + r * 0.42, 0, 0.46 - r * 0.07, 0.1, 0.46 - r * 0.07);
  }
  addMesh(sph, basic(0xfff5b8), pagodaWindows, 0, 15.85, 0, 0.38, 0.38, 0.38);
  staticBatchGroup.add(pagoda);

  // --- 7. Sparkling Koi Pond & Roaring Foaming Waterfall (West -19, -7) ---
  const pondGroup = new T.Group();
  pondGroup.position.set(-19, 0, -7);
  queueShadow(-19, -7, 11.2, 8.8, 0.05);
  // Carved dark-slate pond rim + ring of natural mossy river stones
  const pondRim = new T.Mesh(
    new T.CylinderGeometry(8.7, 9.3, 0.36, 28),
    toon(0x3a4966),
  );
  pondRim.scale.set(1.16, 1, 0.86);
  pondRim.position.y = 0.08;
  pondGroup.add(pondRim);
  const pondStatic = new T.Group();
  pondStatic.position.set(-19, 0, -7);
  staticBatchGroup.add(pondStatic);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const sx = Math.cos(a) * 9.8;
    const sz = Math.sin(a) * 7.4;
    const st = addMesh(
      rockGeo,
      toon(i % 3 === 0 ? 0x526485 : i % 2 ? 0x3b4a68 : 0x465878),
      pondStatic,
      sx,
      0.34,
      sz,
      0.9 + (i % 3) * 0.32,
      0.52 + (i % 2) * 0.22,
      0.85 + (i % 2) * 0.25,
    );
    st.rotation.set(i * 0.3, a, i * 0.2);
  }

  // Sparkling caustic water shader with shoreline foam & concentric ripples
  const pondUniforms = { uTime: { value: 0 } };
  const pondMat = new T.ShaderMaterial({
    uniforms: pondUniforms,
    vertexShader:
      "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float uTime;varying vec2 vUv;
      void main(){
        vec2 p=(vUv-.5)*2.;
        float d=length(p);
        float w=sin(vUv.x*28.+uTime*2.8)+cos(vUv.y*26.-uTime*2.2)+sin((vUv.x+vUv.y)*20.+uTime*1.8)*.5;
        vec3 deep=vec3(.07,.45,.66);
        vec3 shallow=vec3(.22,.84,.88);
        vec3 base=mix(deep,shallow,smoothstep(0.,.95,d)*.65+smoothstep(-1.2,1.6,w)*.35);
        float caustic=smoothstep(1.35,2.05,sin(vUv.x*54.+uTime*3.6)+cos(vUv.y*50.-uTime*2.9)+sin((vUv.x-vUv.y)*36.+uTime*2.1)*.5);
        float glint=smoothstep(1.72,2.,sin(vUv.x*76.+vUv.y*62.+uTime*4.8)+cos(vUv.x*58.-vUv.y*70.+uTime*3.1));
        float rip=smoothstep(.82,1.,sin(length(p-vec2(-.32,-.36))*28.-uTime*5.2))*smoothstep(.85,.05,length(p-vec2(-.32,-.36)));
        float shoreFoam=smoothstep(.84,.98,d)*(.55+.45*sin(atan(p.y,p.x)*14.+uTime*2.6));
        vec3 col=base+vec3(.24,.42,.42)*caustic+vec3(.78,.9,.86)*glint+vec3(.55,.88,.96)*rip*.45+vec3(.92,.99,1.)*shoreFoam*.65;
        gl_FragColor=vec4(col,0.95);
      }`,
    transparent: true,
  });
  const pondWater = new T.Mesh(new T.CircleGeometry(8.2, 32), pondMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(1.13, 0.83, 1);
  pondWater.position.y = 0.28;
  pondGroup.add(pondWater);

  // Lily pads & blooming lotus flowers
  for (let i = 0; i < 7; i++) {
    const a = i * 0.94 + 0.4;
    const lx = Math.cos(a) * 5.0;
    const lz = Math.sin(a) * 3.5;
    addMesh(cyl, toon(0x1e8474), pondGroup, lx, 0.32, lz, 0.82, 0.06, 0.82);
    if (i % 2 === 0) {
      addMesh(sph, basic(0xff8cb8), pondGroup, lx, 0.46, lz, 0.32, 0.24, 0.32);
      addMesh(sph, basic(0xffe178), pondGroup, lx, 0.56, lz, 0.14, 0.12, 0.14);
    }
  }
  // Animated swimming Koi fish
  const koiFish: T.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const kf = new T.Group();
    addMesh(sph, basic(i % 2 ? 0xff5126 : 0xfff3d4), kf, 0, 0.34, 0, 0.24, 0.15, 0.58);
    addMesh(cone, basic(i % 2 ? 0xffcb54 : 0xf6372b), kf, 0, 0.34, 0.62, 0.2, 0.42, 0.2).rotation.x = -Math.PI / 2;
    pondGroup.add(kf);
    koiFish.push(kf);
  }

  // Stepped rocky waterfall cliff + mossy cap + roaring foaming waterfall shader
  addMesh(cyl, toon(0x364769), pondStatic, -5.2, 3.8, -5.5, 4.8, 8.0, 4.3);
  addMesh(cyl, toon(0x4a5e85), pondStatic, -3.4, 2.3, -6.9, 3.3, 5.0, 3.2);
  addMesh(cyl, toon(0x2d3c5c), pondStatic, -7.2, 2.4, -3.5, 2.8, 5.2, 2.7);
  addMesh(cyl, toon(0x44a67a), pondStatic, -5.2, 7.85, -5.5, 5.1, 0.78, 4.5);
  addMesh(cyl, toon(0x328f6c), pondStatic, -3.4, 4.85, -6.9, 3.5, 0.55, 3.3);
  const fallUniforms = { uTime: { value: 0 } };
  const fallMat = new T.ShaderMaterial({
    uniforms: fallUniforms,
    side: T.DoubleSide,
    transparent: true,
    vertexShader:
      "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float uTime;varying vec2 vUv;
      void main(){
        float edge=smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x);
        float streak1=sin(vUv.x*22.+sin(vUv.y*10.+uTime*8.5))*.5+.5;
        float streak2=sin(vUv.x*38.-uTime*2.+vUv.y*16.+uTime*12.)*.5+.5;
        float cascade=smoothstep(.34,.92,streak1*.6+streak2*.5);
        float topCrest=smoothstep(.82,1.,vUv.y);
        float bottomFoam=smoothstep(.32,0.,vUv.y);
        vec3 col=mix(vec3(.2,.84,.96),vec3(.98,1.,1.),clamp(cascade*.68+topCrest*.75+bottomFoam*.92,0.,1.));
        gl_FragColor=vec4(col,edge*(.92+bottomFoam*.08));
      }`,
  });
  const waterfall = new T.Mesh(new T.PlaneGeometry(3.8, 7.9), fallMat);
  waterfall.position.set(-2.35, 4.0, -2.0);
  waterfall.rotation.y = 0.72;
  pondGroup.add(waterfall);
  // Foaming plunge-pool ring at base of waterfall
  const plungeFoam = new T.Mesh(
    new T.CircleGeometry(2.6, 20),
    new T.MeshBasicMaterial({
      color: 0xf4ffff,
      map: fxTex.puff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  plungeFoam.rotation.x = -Math.PI / 2;
  plungeFoam.position.set(-2.0, 0.34, -1.7);
  pondGroup.add(plungeFoam);
  island.add(pondGroup);

  // --- 8. Emote Stage ("PANGGUNG EMOT" North 0, -21) ---
  const stageGroup = new T.Group();
  stageGroup.position.set(0, 0, -21);
  queueShadow(0, -21, 8.6, 8.2);
  addMesh(
    new T.CylinderGeometry(6.9, 7.6, 0.7, 12),
    toon(0xb82424),
    stageGroup,
    0,
    0.35,
    0,
  );
  addMesh(
    new T.CylinderGeometry(6.35, 6.35, 0.1, 12),
    toon(0xffe7b0),
    stageGroup,
    0,
    0.7,
    0,
  );
  addMesh(box, toon(0xd4a464), stageGroup, 0, 0.22, 6.8, 3.8, 0.44, 1.5);
  for (const s of [-1, 1]) {
    addMesh(cyl, toon(red), stageGroup, s * 4.8, 3.2, -3.5, 0.26, 5.7, 0.26);
    addMesh(sph, basic(gold), stageGroup, s * 4.8, 6.25, -3.5, 0.38, 0.38, 0.38);
    const drum = addMesh(cyl, toon(0xb52928), stageGroup, s * 4.4, 1.45, -1.5, 0.8, 1.1, 0.8);
    drum.rotation.z = Math.PI / 2;
    addMesh(cyl, toon(cream), stageGroup, s * 4.4, 1.45, -1.5, 0.83, 0.14, 0.83).rotation.z = Math.PI / 2;
  }
  const stageSign = new T.Mesh(
    new T.PlaneGeometry(8.8, 2.0),
    new T.MeshBasicMaterial({
      map: makeSign("PANGGUNG EMOT", "TAMPIL & BEREMOT BARENG!", "#ffcb54"),
      side: T.DoubleSide,
    }),
  );
  stageSign.position.set(0, 5.3, -3.5);
  stageGroup.add(stageSign);
  const stageRing = new T.Mesh(
    new T.RingGeometry(5.6, 6.15, 36),
    basic(0xffcb54, 0.86),
  );
  stageRing.rotation.x = -Math.PI / 2;
  stageRing.position.y = 0.76;
  stageGroup.add(stageRing);
  island.add(stageGroup);

  // --- 9. Bench & Photo Area ("AREA FOTO" South-West -16, 15) ---
  const photoGroup = new T.Group();
  photoGroup.position.set(-16, 0, 15);
  photoGroup.rotation.y = 0.65;
  queueShadow(-16, 15, 4.6, 3.2);
  addMesh(box, toon(0x8c472b), photoGroup, 0, 0.72, 0, 4.4, 0.22, 1.15);
  addMesh(box, toon(0x8c472b), photoGroup, 0, 1.32, -0.48, 4.4, 0.8, 0.18);
  for (const s of [-1.7, 1.7]) {
    addMesh(box, toon(ink), photoGroup, s, 0.36, 0, 0.24, 0.72, 1.0);
  }
  for (const s of [-3.1, 3.1]) {
    addMesh(cyl, toon(red), photoGroup, s, 2.2, -1.1, 0.2, 4.4, 0.2);
  }
  addMesh(box, toon(red), photoGroup, 0, 4.3, -1.1, 6.8, 0.34, 0.34);
  const photoSign = new T.Mesh(
    new T.PlaneGeometry(4.4, 1.15),
    new T.MeshBasicMaterial({
      map: makeSign("AREA FOTO", "MODE FOTO • POSE!", "#21e6e3"),
      side: T.DoubleSide,
    }),
  );
  photoSign.position.set(0, 4.95, -1.1);
  photoGroup.add(photoSign);
  island.add(photoGroup);

  // --- 10. Global Rank Board ("PAPAN RANK" East 21, 5) ---
  const rankGroup = new T.Group();
  rankGroup.position.set(21, 0, 5);
  rankGroup.rotation.y = -Math.PI * 0.44;
  queueShadow(21, 5, 4.2, 2.6);
  for (const s of [-2.8, 2.8]) {
    addMesh(cyl, toon(0x4a2926), rankGroup, s, 2.4, 0, 0.22, 4.8, 0.22);
  }
  addMesh(box, toon(ink), rankGroup, 0, 2.9, 0, 6.4, 3.8, 0.28);
  addMesh(roofGeo, toon(ink), rankGroup, 0, 5.25, 0, 5.2, 1.25, 1.9);
  const rankCanvas = document.createElement("canvas");
  rankCanvas.width = 512;
  rankCanvas.height = 320;
  const rankTex = new T.CanvasTexture(rankCanvas);
  rankTex.colorSpace = T.SRGBColorSpace;
  const rankFace = new T.Mesh(
    new T.PlaneGeometry(5.9, 3.35),
    new T.MeshBasicMaterial({ map: rankTex }),
  );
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

  // --- 11. Return Portal Gate ("GERBANG MENU" South-East 15, 20) ---
  const portalGroup = new T.Group();
  portalGroup.position.set(15, 0, 20);
  portalGroup.rotation.y = -0.68;
  queueShadow(15, 20, 4.2, 2.8);
  for (const s of [-2.5, 2.5]) {
    addMesh(cyl, toon(ink), portalGroup, s, 2.5, 0, 0.26, 5.0, 0.26);
  }
  addMesh(box, toon(ink), portalGroup, 0, 5.1, 0, 6.2, 0.45, 0.55);
  addMesh(box, basic(0x21e6e3), portalGroup, 0, 4.75, 0, 5.5, 0.16, 0.6);
  const portalOuter = new T.Mesh(
    new T.TorusGeometry(2.1, 0.16, 8, 28),
    basic(0x21e6e3),
  );
  portalOuter.position.y = 2.4;
  const portalInner = new T.Mesh(
    new T.TorusGeometry(1.5, 0.11, 8, 24),
    basic(0xffcb54),
  );
  portalInner.position.y = 2.4;
  const portalCore = new T.Mesh(
    new T.CircleGeometry(1.45, 24),
    basic(0x21e6e3, 0.32),
  );
  portalCore.position.y = 2.4;
  const portalSign = new T.Mesh(
    new T.PlaneGeometry(4.6, 1.15),
    new T.MeshBasicMaterial({
      map: makeSign("GERBANG MENU", "BALIK KE MENU UTAMA", "#21e6e3"),
      side: T.DoubleSide,
    }),
  );
  portalSign.position.set(0, 6.0, 0);
  portalGroup.add(portalOuter, portalInner, portalCore, portalSign);
  island.add(portalGroup);

  // --- 12. Warm Glowing Japanese Lanterns lining the island ---
  const lanternCoords: [number, number][] = [
    [-7, 11],
    [7, 11],
    [-9, -2],
    [9, -2],
    [-6, -13],
    [6, -13],
    [-11, 16],
    [12, 14],
    [15, -4],
    [-12, -14],
  ];
  for (const [lx, lz] of lanternCoords) {
    // Stone base + timber post + warm glowing shoji paper box + tiered roof + finial
    addMesh(cyl, toon(0x465575), staticBatchGroup, lx, 0.18, lz, 0.46, 0.36, 0.46);
    addMesh(cyl, toon(0x283452), staticBatchGroup, lx, 1.2, lz, 0.19, 2.05, 0.19);
    addMesh(box, toon(ink), staticBatchGroup, lx, 2.15, lz, 0.8, 0.14, 0.8);
    addMesh(box, shojiMat, island, lx, 2.55, lz, 0.66, 0.72, 0.66);
    addMesh(roofGeo, toon(ink), staticBatchGroup, lx, 3.16, lz, 0.84, 0.56, 0.84);
    addMesh(sph, toon(gold), staticBatchGroup, lx, 3.52, lz, 0.14, 0.14, 0.14);
    queueShadow(lx, lz, 1.45, 1.45);
  }

  // Collapse staticBatchGroup (pagoda, lanterns, rocks, bushes, pond cliff) into ~6 InstancedMeshes!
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

  // Bake all queued static contact shadows into 1 single InstancedMesh draw call!
  const staticShadowGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const staticShadowMat = new T.MeshBasicMaterial({
    map: fxTex.contactShadow,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const staticShadows = new T.InstancedMesh(
    staticShadowGeo,
    staticShadowMat,
    shadowSpecs.length,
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

  // --- 13. BRUTAL Pooled Instanced FX (ONLY 5 draw calls, zero per-frame allocations!) ---
  const quadGeo = new T.PlaneGeometry(1, 1);
  const fxPetal = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({
      map: fxTex.petal,
      transparent: true,
      alphaTest: 0.04,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    560,
  );
  const fxGlow = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({
      map: fxTex.glow,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    520,
  );
  const fxStreak = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({
      map: fxTex.streak,
      transparent: true,
      opacity: 0.78,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    340,
  );
  const fxPuff = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({
      map: fxTex.puff,
      transparent: true,
      opacity: 0.62,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    260,
  );
  const fxStar = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({
      map: fxTex.star,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    360,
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

  // --- 14. Local + Remote Avatars & Shadows ---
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

    pondUniforms.uTime.value = t;
    fallUniforms.uTime.value = t;
    plungeFoam.rotation.z = t * 0.9;
    plungeFoam.scale.setScalar(0.95 + 0.12 * Math.sin(t * 5));

    // Gentle drift of 3D multi-puff clouds (single InstancedMesh draw call!)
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

    // Koi swimming in pond
    koiFish.forEach((kf, i) => {
      const ang = t * (0.45 + i * 0.08) + i * 1.35;
      const rx = 3.0 + (i % 3) * 1.35;
      const rz = 2.0 + (i % 2) * 1.15;
      kf.position.set(Math.cos(ang) * rx, 0, Math.sin(ang) * rz);
      kf.rotation.y = -ang;
    });

    // Portal & stage ring animation
    portalOuter.rotation.z = t * 1.3;
    portalInner.rotation.z = -t * 2.1;
    portalCore.scale.setScalar(0.95 + 0.07 * Math.sin(t * 4.5));
    const stageGlow =
      currentZone === "stage" || socialStageBurst > 0
        ? 1.04 + 0.06 * Math.sin(t * 10)
        : 1;
    stageRing.scale.setScalar(stageGlow);

    // Local avatar & contact shadow
    if (localAvatar) {
      const grounded = isGroundedVehicle(mySkin.veh);
      const bob = grounded ? 0 : 0.25 + 0.08 * Math.sin(t * 3.5);
      localAvatar.position.set(
        socialLocal.sx,
        socialLocal.sy + bob,
        socialLocal.sz,
      );
      localAvatar.rotation.set(
        0,
        socialLocal.yaw,
        -socialLocal.steer * (grounded ? 0.06 : 0.16),
      );
      animateRider(localAvatar, t, {
        speed: Math.abs(socialLocal.v) * 10 + (grounded ? 0 : 40),
        steer: socialLocal.steer,
        drift: 0,
        air: grounded ? Math.max(0, socialLocal.sy) : 1.5 + socialLocal.sy,
        turbo: socialLocal.hopFx > 0.3 ? 1 : 0,
        slow: 0,
        hero: false,
        detail: true,
      });
      const floorY = groundHeightAt(socialLocal.sx, socialLocal.sz);
      const lift = Math.max(0, socialLocal.sy - floorY);
      localShadow.position.set(socialLocal.sx, floorY + 0.11, socialLocal.sz);
      localShadow.rotation.y = socialLocal.yaw;
      localShadow.scale.setScalar((mySkin.veh >= 8 ? 0.68 : 0.92) * Math.max(0.55, 1 - lift * 0.08));
      (localShadow.material as T.MeshBasicMaterial).opacity = Math.max(0.16, 0.46 - lift * 0.05);
    }

    // Remote avatars & contact shadows
    for (const peer of peers.values()) {
      if (!peer.mesh || !peer.shadow) continue;
      const grounded = isGroundedVehicle(peer.skin.veh);
      const bob = grounded ? 0 : 0.25 + 0.08 * Math.sin(t * 3.5 + peer.pilot);
      peer.mesh.position.set(peer.sx, peer.sy + bob, peer.sz);
      peer.mesh.rotation.set(
        0,
        peer.yaw,
        -peer.steer * (grounded ? 0.06 : 0.16),
      );
      animateRider(peer.mesh, t, {
        speed: Math.abs(peer.v) * 10 + (grounded ? 0 : 40),
        steer: peer.steer,
        drift: 0,
        air: grounded ? Math.max(0, peer.sy) : 1.5 + peer.sy,
        turbo: peer.act === 2 ? 1 : 0,
        slow: 0,
        hero: false,
        detail: true,
      });
      const pf = groundHeightAt(peer.sx, peer.sz);
      peer.shadow.position.set(peer.sx, pf + 0.11, peer.sz);
      peer.shadow.rotation.y = peer.yaw;
      peer.shadow.scale.setScalar(peer.skin.veh >= 8 ? 0.68 : 0.92);
    }

    // --- Update Camera FIRST so all billboard FX & blossom canopies orient to exact current-frame camera! ---
    cam.clearViewOffset();
    cam.fov = 56;
    cam.updateProjectionMatrix();
    const camYaw = socialLocal.yaw + socialCamYawOffset;
    const distBack = 9.4;
    camGoal.set(
      socialLocal.sx + Math.sin(camYaw) * distBack,
      socialLocal.sy + 4.35,
      socialLocal.sz + Math.cos(camYaw) * distBack,
    );
    if (!camInit || dt <= 0) {
      cam.position.copy(camGoal);
      camInit = true;
    } else {
      cam.position.lerp(camGoal, 1 - Math.exp(-dt * 7.5));
    }
    camTarget.set(
      socialLocal.sx - Math.sin(camYaw) * 3.5,
      socialLocal.sy + 1.85,
      socialLocal.sz - Math.cos(camYaw) * 3.5,
    );
    cam.lookAt(camTarget);
    cam.updateMatrixWorld();
    const camQ = cam.quaternion;

    // Orient illustrated tree blossom canopies smoothly toward camera with distance + tier culling
    const maxCanopyDistSq = tier === 0 ? 0 : tier === 1 ? 52 * 52 : 95 * 95;
    for (const cg of canopyGroups) {
      cg.mesh.count = 0;
      if (maxCanopyDistSq > 0) {
        for (let i = 0; i < cg.pts.length; i++) {
          const p = cg.pts[i];
          if (p.distanceToSquared(cam.position) > maxCanopyDistSq) continue;
          const w = 5.1 + 0.55 * Math.cos(i * 11.7);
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

    // --- BRUTAL yet Fill-Rate-Optimized Pooled Instanced Effects on Social Island ---
    for (const m of fxMeshes) m.count = 0;
    const reduced = tier === 0;
    const scaleTier = tier >= 3 ? 1.32 : tier === 2 ? 1.05 : tier === 1 ? 0.68 : 0.34;

    // 1) Dense layered swirling Sakura petals (real notched petal silhouette, multi-depth, varied size 0.36-0.80m!)
    const petalCount = Math.round(210 * scaleTier);
    const windX = Math.sin(t * 0.55) * 4.2;
    for (let i = 0; i < petalCount; i++) {
      const u = (i * 0.3717 + t * (0.065 + (i % 5) * 0.011)) % 1;
      const ang = i * 2.3999 + t * (0.12 + (i % 3) * 0.03);
      const rad = 2.5 + ((i * 7.31) % 33);
      const px = Math.cos(ang) * rad + windX * u + Math.sin(t * 1.7 + i) * 1.35;
      const pz = Math.sin(ang) * rad + Math.cos(t * 1.3 + i * 0.7) * 1.1;
      const py = 16.5 - u * 16.1 + Math.sin(t * 2.4 + i) * 0.35;
      const dxC = px - cam.position.x,
        dyC = py - cam.position.y,
        dzC = pz - cam.position.z;
      if (dxC * dxC + dyC * dyC + dzC * dzC < 5.5) continue;
      const sz = 0.36 + (i % 5) * 0.11;
      put3D(
        fxPetal,
        px,
        Math.max(0.22, py),
        pz,
        sz,
        sz * 0.78,
        PETAL_COLS[i % PETAL_COLS.length],
        t * 2.4 + i,
        t * 1.8 + i * 1.3,
        t * 2.9 + i * 0.7,
      );
    }

    // Extra petals drifting directly off the 7 sakura trees
    const treeCascade = reduced ? 3 : tier >= 2 ? 9 : 6;
    for (let ti = 0; ti < 7; ti++) {
      const [tx, tz, sc] = treeSpots[ti];
      for (let j = 0; j < treeCascade; j++) {
        const u = (j / treeCascade + t * 0.11 + ti * 0.17) % 1;
        const a = j * 2.1 + t * 0.7 + ti;
        const spread = (1.5 + u * 5.2) * sc;
        put3D(
          fxPetal,
          tx + Math.cos(a) * spread + windX * 0.35 * u,
          Math.max(0.2, 6.2 * sc - u * 5.8 * sc),
          tz + Math.sin(a) * spread,
          0.44,
          0.35,
          PETAL_COLS[(ti + j) % PETAL_COLS.length],
          t * 2.6 + j,
          a,
          t * 2.1,
        );
      }
    }

    // 2) Warm pulsing Lantern Halos + Pagoda glowing windows (compact radius to minimize fill-rate overdraw)
    for (let i = 0; i < lanternCoords.length; i++) {
      const [lx, lz] = lanternCoords[i];
      const pulse = 0.88 + 0.16 * Math.sin(t * 4.2 + i * 1.7);
      putBillboard(fxGlow, camQ, lx, 2.55, lz, 2.2 * pulse, 2.2 * pulse, 0xffb342);
    }
    if (!reduced) {
      for (let i = 0; i < pagodaGlowAnchors.length; i++) {
        const [gx, gy, gz] = pagodaGlowAnchors[i];
        const pulse = 0.85 + 0.15 * Math.sin(t * 3.1 + i);
        putBillboard(fxGlow, camQ, gx, gy, gz, 2.1 * pulse, 1.6 * pulse, 0xffb847);
      }
    }

    // 3) Swarms of glowing golden fireflies & sunlit floating motes
    const fireflyCount = Math.round(72 * scaleTier);
    for (let i = 0; i < fireflyCount; i++) {
      const ang = i * 1.93 + t * (0.28 + (i % 4) * 0.06);
      const rad = 4.5 + ((i * 5.17) % 27);
      const fx = Math.cos(ang) * rad;
      const fz = Math.sin(ang) * rad;
      const fy = 0.85 + (i % 6) * 1.15 + Math.sin(t * 2.6 + i * 1.3) * 0.55;
      const pulse = 0.55 + 0.45 * Math.sin(t * 5.2 + i * 2.1);
      const gsz = (0.68 + (i % 4) * 0.24) * pulse;
      putBillboard(fxGlow, camQ, fx, fy, fz, gsz, gsz, i % 3 === 0 ? 0xffa836 : 0xffe27a);
      if (i % 2 === 0) {
        putBillboard(fxStar, camQ, fx, fy, fz, gsz * 0.55, gsz * 0.55, 0xfffbe0, t * 0.8 + i);
      }
    }

    // 4) Subtle warm golden sunbeams (kept clear of sun disc!) & delicate sweeping sakura wind ribbons
    if (!reduced) {
      const rayCount = tier >= 2 ? 4 : 2;
      for (let i = 0; i < rayCount; i++) {
        const sway = Math.sin(t * 0.35 + i * 1.4) * 1.8;
        const rx = -15 + i * 10.5 + sway;
        const rz = -15 + (i % 2) * 11;
        putBillboard(fxStreak, camQ, rx, 7.6, rz, 12, 1.8, i % 2 ? 0x453014 : 0x3b2610, -0.52);
      }
      const windRibs = tier >= 2 ? 10 : 6;
      for (let i = 0; i < windRibs; i++) {
        const u = (t * 0.32 + i * 0.137) % 1;
        const wx = -26 + u * 52;
        const wz = -22 + ((i * 9.7) % 42);
        const wy = 1.4 + (i % 5) * 1.65 + Math.sin(t * 2.2 + i) * 0.55;
        put3D(
          fxStreak,
          wx,
          wy,
          wz,
          5.2 + (i % 3) * 1.6,
          0.26,
          i % 2 ? 0x997c84 : 0x9e5d72,
          0,
          0.12 * Math.sin(t + i),
          0.08 * Math.cos(t * 1.5 + i),
        );
      }
    }

    // 5) Roaring Waterfall Mist Billows (low overdraw, kept low at plunge pool so waterfall stays crisp!)
    const mistCount = Math.round(16 * scaleTier);
    for (let i = 0; i < mistCount; i++) {
      const u = (i / Math.max(1, mistCount) + t * 0.65) % 1;
      const mx = -21.0 + Math.sin(i * 19.3) * 1.8 + u * 2.0;
      const mz = -8.7 + Math.cos(i * 13.7) * 1.5 + u * 1.8;
      const my = 0.35 + u * 1.55;
      const sz = 0.9 + u * 1.45;
      putBillboard(fxPuff, camQ, mx, my, mz, sz, sz, i % 2 ? 0xe8fdff : 0xbef4ff, i + t * 0.5);
    }
    const sprayCount = Math.round(28 * scaleTier);
    for (let i = 0; i < sprayCount; i++) {
      const u = (i / Math.max(1, sprayCount) + t * 1.9) % 1;
      const sx = -21.6 + Math.sin(i * 17.3) * 1.9 + u * 2.0;
      const sz = -9.3 + Math.cos(i * 11.7) * 1.6 + u * 1.9;
      const sy = 0.35 + Math.sin(u * Math.PI) * 2.7;
      const ssz = 0.48 * (1 - u * 0.45);
      putBillboard(fxStar, camQ, sx, sy, sz, ssz, ssz, i % 2 ? 0xffffff : 0x8ef4ff, t * 2 + i);
    }
    // Pond water surface glints
    const pondGlints = Math.round(20 * scaleTier);
    for (let i = 0; i < pondGlints; i++) {
      const g = Math.max(0, Math.sin(t * 5.2 + i * 2.7));
      if (g < 0.35) continue;
      const a = i * 2.399;
      const r = 1.2 + ((i * 1.7) % 6.2);
      putBillboard(
        fxStar,
        camQ,
        -19 + Math.cos(a) * r * 1.1,
        0.38,
        -7 + Math.sin(a) * r * 0.8,
        0.58 * g,
        0.58 * g,
        i % 3 === 0 ? 0xfff8cf : 0xcffcff,
        t + i,
      );
    }

    // 6) Portal Energy Swirl + Glowing Sparks
    const pCnt = Math.round(28 * scaleTier);
    for (let i = 0; i < pCnt; i++) {
      const a = (i / pCnt) * Math.PI * 2 + t * 2.4;
      const r = 1.55 + Math.sin(t * 4 + i) * 0.42;
      const px = 15 + Math.cos(a) * r;
      const py = 2.4 + Math.sin(a) * r;
      const pz = 20 + Math.sin(t * 3 + i) * 0.45;
      putBillboard(fxGlow, camQ, px, py, pz, 0.78, 0.78, i % 2 ? 0x21e6e3 : 0xffcb54);
      putBillboard(fxStar, camQ, px, py, pz, 0.42, 0.42, 0xffffff, t * 3);
    }

    // 7) Festive Multi-Layer Aerial Fireworks (and instant Stage Celebration Burst!)
    const fwCycle = (t * 0.28) % 1;
    const fwIdx = Math.floor(t * 0.28);
    const fwOrigins: [number, number][] = [
      [0, -24],
      [18, -16],
      [-18, -12],
      [12, -26],
    ];
    const [fwX, fwZ] = fwOrigins[fwIdx % fwOrigins.length];
    const fwCol = FW_COLS[fwIdx % FW_COLS.length];
    if (fwCycle < 0.22) {
      const u = fwCycle / 0.22;
      putBillboard(fxGlow, camQ, fwX, 4 + u * 15, fwZ, 1.5, 1.5, 0xffe480);
      putBillboard(fxStreak, camQ, fwX, 3.2 + u * 15, fwZ, 3.2, 0.55, 0xfff5c0, Math.PI / 2);
    } else if (fwCycle < 0.82) {
      const u = (fwCycle - 0.22) / 0.6;
      const fade = 1 - u * 0.72;
      if (u < 0.28) {
        putBillboard(fxGlow, camQ, fwX, 19, fwZ, (1.5 + u * 16) * (1 - u * 3), (1.5 + u * 16) * (1 - u * 3), 0xfff8d6);
      }
      const cnt = Math.round(48 * scaleTier);
      for (let i = 0; i < cnt; i++) {
        const theta = i * 2.399;
        const phi = Math.acos(1 - (2 * (i + 0.5)) / cnt);
        const rad = u * 9.2;
        const bx = fwX + Math.sin(phi) * Math.cos(theta) * rad;
        const by = 19 + Math.cos(phi) * rad - u * u * 3.0;
        const bz = fwZ + Math.sin(phi) * Math.sin(theta) * rad;
        const col = i % 3 === 0 ? 0xfff8d6 : fwCol;
        putBillboard(fxGlow, camQ, bx, by, bz, 1.15 * fade, 1.15 * fade, col);
        putBillboard(fxStar, camQ, bx, by, bz, 0.72 * fade, 0.72 * fade, 0xffffff, t * 2 + i);
      }
    }

    if (socialStageBurst > 0) {
      const u = 1 - socialStageBurst / 1.2;
      const cnt = Math.round(36 * scaleTier);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2;
        const bx = Math.cos(a) * u * 7.4;
        const by = 6.2 + Math.sin(u * Math.PI) * 5.2;
        const bz = -21 + Math.sin(a) * u * 7.4;
        const col = FW_COLS[i % FW_COLS.length];
        putBillboard(fxGlow, camQ, bx, by, bz, 1.3 * (1 - u * 0.5), 1.3 * (1 - u * 0.5), col);
        putBillboard(fxStar, camQ, bx, by, bz, 0.8 * (1 - u * 0.5), 0.8 * (1 - u * 0.5), 0xffffff, t * 4);
      }
    }

    // 8) Hop burst (sakura petals + soft dust puff + golden star pop)
    if (socialLocal.hopFx > 0.04) {
      const u = 1 - socialLocal.hopFx;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + t * 2;
        const rad = 0.7 + u * 2.8;
        put3D(
          fxPetal,
          socialLocal.sx + Math.cos(a) * rad,
          socialLocal.sy + 0.35 + u * 1.4,
          socialLocal.sz + Math.sin(a) * rad,
          0.44 * socialLocal.hopFx,
          0.34 * socialLocal.hopFx,
          i % 2 ? 0xff7da4 : 0xffcb54,
          t * 3,
          a,
          t * 2,
        );
        if (i % 2 === 0) {
          putBillboard(
            fxPuff,
            camQ,
            socialLocal.sx + Math.cos(a) * rad * 0.8,
            socialLocal.sy + 0.25 + u * 0.6,
            socialLocal.sz + Math.sin(a) * rad * 0.8,
            0.9 * (0.5 + u),
            0.9 * (0.5 + u),
            0xfff5e0,
          );
        }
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
    if (
      tmpProj.z > 1 ||
      Math.abs(tmpProj.x) > 1.08 ||
      Math.abs(tmpProj.y) > 1.08
    )
      return null;
    return {
      x: (tmpProj.x * 0.5 + 0.5) * innerWidth,
      y: (-tmpProj.y * 0.5 + 0.5) * innerHeight,
    };
  }

  return {
    draw,
    project,
    paintRankBoard,
    resetCamera: () => {
      camInit = false;
    },
  };
}

export function peerBadgeColor(pilot: number) {
  return riderColors[pilot] || "#ffcb54";
}
