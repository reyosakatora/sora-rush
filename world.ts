import { gardens, shadowMap, roundShadowMap } from "./garden";
import { createHazards } from "./hazardArt";
import { createBossArt, boss } from "./boss";
import {
  makeRider,
  animateRider,
  flapPhase,
  isGroundedVehicle,
  setCharacterMaxAnisotropy,
  type Skin,
} from "./characters";
import { panorama, road, tunnelSkin, banner, koi } from "./trackArt";
import { effects } from "./effects";
import { createSocialWorld } from "./social";
import type { LeaderboardEntry } from "./leaderboard";
import type { GuildInfo } from "./guild";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { track as data, course } from "./courses";
import * as R from "./race";
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector("#world")!,
  alpha: true,
  antialias: true,
  powerPreference: "high-performance",
});
const maxAniso = renderer.capabilities.getMaxAnisotropy();
setCharacterMaxAnisotropy(maxAniso);
const cam = new T.PerspectiveCamera(62, 1, 0.08, 650);
export const qualities = ["AUTO", "HEMAT", "HD", "ULTRA"] as const;
export type Quality = (typeof qualities)[number];
export let quality: Quality = "AUTO";
export let pilot = 0;
try {
  if (qualities.includes(localStorage.soraQuality as Quality))
    quality = localStorage.soraQuality as Quality;
  const id = Number(localStorage.soraPilot);
  if (Number.isInteger(id) && id >= 0 && id < 6) pilot = id;
} catch {}

// Detect device tier & software rasterizer once; adapt smoothly at runtime in AUTO mode.
const glCtx = renderer.getContext();
let glRendererName = "";
try {
  const dbg = glCtx.getExtension("WEBGL_debug_renderer_info");
  if (dbg) glRendererName = String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
} catch {}
const isSoftwareRenderer = /swiftshader|llvmpipe|software|basic render/i.test(glRendererName);

function detectAutoBaseTier(): number {
  const w = innerWidth || 1280,
    h = innerHeight || 720;
  const mobile = matchMedia("(pointer:coarse)").matches || w < 950;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const effW = Math.max(w, h) * Math.min(dpr, 2);
  if (!mobile) {
    if (effW >= 2560 && cores >= 4) return 3; // 4K / UHD Brutal
    if (cores >= 4) return 2; // PC Brutal ULTRA
    return 1; // Low-spec PC HD
  }
  if ((cores <= 4 && mem <= 2) || Math.min(w, h) < 350) return 0; // Weak phone HEMAT
  return 1; // Standard/modern phone HD (smooth)
}

let autoBaseTier = detectAutoBaseTier();
let autoTierDelta = 0;
let autoResScale = 1;
let emaDt = 1 / 60;
let perfWindow = 0;
let lowFpsStreak = 0;
let highFpsStreak = 0;
let lastActiveParticles = 0;

export function effectiveTier(): number {
  if (quality === "HEMAT") return 0;
  if (quality === "HD") return 1;
  if (quality === "ULTRA") {
    const effW = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2);
    return effW >= 2560 ? 3 : 2;
  }
  return Math.max(0, Math.min(3, autoBaseTier + autoTierDelta));
}

export function effectiveTierLabel(): string {
  const t = effectiveTier();
  return t >= 3 ? "4K ULTRA" : t === 2 ? "ULTRA" : t === 1 ? "HD" : "HEMAT";
}

export function reportFrameTime(dt: number) {
  if (dt <= 0.002 || dt >= 0.22) return;
  emaDt = emaDt * 0.92 + dt * 0.08;
  if (quality !== "AUTO" || isSoftwareRenderer) return;
  perfWindow += dt;
  if (perfWindow < 2.5) return;
  perfWindow = 0;
  const fps = 1 / Math.max(0.005, emaDt);
  let changed = false;
  if (fps < 36) {
    lowFpsStreak++;
    highFpsStreak = 0;
    if (lowFpsStreak >= 2) {
      lowFpsStreak = 0;
      if (autoResScale > 0.86) {
        autoResScale = 0.85;
        changed = true;
      } else if (autoBaseTier + autoTierDelta > 0) {
        autoTierDelta--;
        changed = true;
      } else if (autoResScale > 0.74) {
        autoResScale = 0.72;
        changed = true;
      }
    }
  } else if (fps > 52) {
    highFpsStreak++;
    lowFpsStreak = 0;
    if (highFpsStreak >= 3) {
      highFpsStreak = 0;
      if (autoTierDelta < 0) {
        autoTierDelta++;
        changed = true;
      } else if (autoResScale < 0.99) {
        autoResScale = autoResScale < 0.8 ? 0.85 : 1;
        changed = true;
      }
    }
  } else {
    lowFpsStreak = Math.max(0, lowFpsStreak - 1);
    highFpsStreak = Math.max(0, highFpsStreak - 1);
  }
  if (changed) {
    resize();
    active?.swap();
  }
}

export function getRenderStats() {
  const c = renderer.domElement;
  return {
    quality,
    effectiveTier: effectiveTier(),
    tierLabel: effectiveTierLabel(),
    width: c.width,
    height: c.height,
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
    dpr: devicePixelRatio || 1,
    effectiveScale: +(c.width / Math.max(1, innerWidth)).toFixed(2),
    is4K: c.width >= 3840 && c.height >= 2160,
    autoResScale,
    fps: Math.round(1 / Math.max(0.005, emaDt)),
    isSoftwareRenderer,
    glRenderer: glRendererName,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    particles: lastActiveParticles,
    maxAnisotropy: maxAniso,
    detailLod: effectiveTier() >= 2 ? 2 : effectiveTier() === 1 ? 1 : 0,
  };
}
(window as unknown as Record<string, unknown>).__soraPerf = getRenderStats;
// Mabar: explicit pilot per slot (remote humans + leftover AI). Up to 8 racers.
export const slotPilots: (number | null)[] = Array(8).fill(null);
export const slotSkins: (Skin | null)[] = Array(8).fill(null);
export const mySkin: Skin = { char: 0, veh: 0 };
try {
  const c = Number(localStorage.soraSkinChar), v = Number(localStorage.soraSkinVeh);
  if (Number.isInteger(c) && c >= 0 && c < 14) mySkin.char = c;
  if (Number.isInteger(v) && v >= 0 && v < 18) mySkin.veh = v;
} catch {}
export function setMySkin(char: number, veh: number) {
  mySkin.char = char; mySkin.veh = veh;
  try {
    localStorage.soraSkinChar = String(char);
    localStorage.soraSkinVeh = String(veh);
  } catch {}
  active?.forceSwap();
}
export function pilotFor(slot: number) {
  if (slotPilots[slot] !== null && slotPilots[slot] !== undefined)
    return slotPilots[slot]! % 6;
  const s = slot % 6;
  return slot === 0 ? pilot : s === pilot ? 0 : s;
}
export function refreshLineup() {
  active?.forceSwap();
}
// Project a track position to screen px for floating name labels.
export function screenPos(s: number, x = 0, y = 0) {
  if (!active) return null;
  const p = active.point(s, x, y);
  const fwd = new T.Vector3();
  cam.getWorldDirection(fwd);
  if (p.clone().sub(cam.position).dot(fwd) <= 0) return null;
  const v = p.project(cam);
  if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
  return {
    x: (v.x * 0.5 + 0.5) * innerWidth,
    y: (-v.y * 0.5 + 0.5) * innerHeight,
  };
}
export function choosePilot(index: number) {
  pilot = (index + 6) % 6;
  try {
    localStorage.soraPilot = String(pilot);
  } catch {}
  active?.swap();
}
export function changeQuality(selected: Quality) {
  quality = selected;
  if (selected === "AUTO") {
    autoBaseTier = detectAutoBaseTier();
    autoTierDelta = 0;
    autoResScale = 1;
  }
  active?.swap();
  try {
    localStorage.soraQuality = quality;
  } catch {}
}
export function dimensions(mode: Quality) {
  const w = innerWidth,
    h = innerHeight,
    mobile = matchMedia("(pointer:coarse)").matches || w < 950;
  const short = Math.min(w, h);
  const dpr = devicePixelRatio || 1;
  if (mode === "AUTO") {
    const autoTier = detectAutoBaseTier() + autoTierDelta;
    if (mobile) {
      if (autoTier <= 0) {
        const ratio = Math.min(1, Math.sqrt(921600 / (w * h)));
        return [Math.round(w * ratio), Math.round(h * ratio)];
      }
      const baseM = Math.max(720 / short, Math.min(dpr, 2)) * autoResScale;
      const ratio = Math.min(
        baseM,
        Math.sqrt(2073600 / (w * h)),
        renderer.capabilities.maxTextureSize / Math.max(w, h),
      );
      return [Math.round(w * ratio), Math.round(h * ratio)];
    }
    // Desktop / 4K: tajam native penuh hingga 3840x2160 (dan supersample 1080p di layar 720p)
    const targetLong = Math.max(w, h) * Math.min(dpr, 2);
    const baseD =
      targetLong >= 2560
        ? Math.min(dpr, 2) * autoResScale
        : Math.max(1080 / short, Math.min(dpr, 2)) * autoResScale;
    const maxPx = 9437184; // mencakup penuh 3840x2160 (8,294,400 px)
    const ratio = Math.min(
      baseD,
      Math.sqrt(maxPx / (w * h)),
      renderer.capabilities.maxTextureSize / Math.max(w, h),
    );
    return [Math.round(w * ratio), Math.round(h * ratio)];
  }
  const base =
    mode === "HEMAT"
      ? mobile
        ? 1
        : Math.min(1, 540 / short)
      : mode === "HD"
        ? Math.max(
            (mobile ? 720 : 1080) / short,
            Math.min(dpr, mobile ? 2.25 : 2),
          )
        : Math.max(
            (mobile ? 1080 : 1440) / short,
            Math.min(dpr, 3),
          );
  const maxPixels =
    mode === "HEMAT"
      ? 921600
      : mode === "HD"
        ? mobile
          ? 2764800
          : 4608000
        : 9437184;
  const ratio = Math.min(
    base,
    Math.sqrt(maxPixels / (w * h)),
    renderer.capabilities.maxTextureSize / Math.max(w, h),
  );
  return [Math.round(w * ratio), Math.round(h * ratio)];
}
export function resize() {
  if (quality === "AUTO") autoBaseTier = detectAutoBaseTier();
  const [width, height] = dimensions(quality);
  const canvas = renderer.domElement;
  if (canvas.width !== width || canvas.height !== height)
    renderer.setSize(width, height, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
resize();
// Each circuit is built on demand, then reused on subsequent visits.
const stages = new Map<number, ReturnType<typeof stage>>();
let active: ReturnType<typeof stage>;
let sharedBird: T.Group | null = null;
let sharedGate: T.Group | null = null;
let sharedTree: T.Group | null = null;
let sharedCraneShade: T.CanvasTexture | null = null;
let sharedRoundShade: T.CanvasTexture | null = null;
let socialWorld: ReturnType<typeof createSocialWorld> | null = null;
let pendingRankEntries: LeaderboardEntry[] | null = null;
let pendingGuildInfo: GuildInfo | null | undefined = undefined;

function ensureSocialWorld() {
  if (!socialWorld && sharedBird && sharedGate && sharedTree) {
    if (!sharedCraneShade) sharedCraneShade = shadowMap();
    if (!sharedRoundShade) sharedRoundShade = roundShadowMap();
    socialWorld = createSocialWorld(
      sharedBird,
      sharedGate,
      sharedTree,
      sharedRoundShade,
      sharedCraneShade,
    );
    if (pendingRankEntries) {
      socialWorld.paintRankBoard(pendingRankEntries);
      pendingRankEntries = null;
    }
    if (pendingGuildInfo !== undefined) {
      socialWorld.paintGuildBoard(pendingGuildInfo);
      pendingGuildInfo = undefined;
    }
  }
  return socialWorld;
}

export function resetSocialCamera() {
  ensureSocialWorld()?.resetCamera();
}

export function updateSocialRankBoard(entries: LeaderboardEntry[]) {
  if (socialWorld) socialWorld.paintRankBoard(entries);
  else pendingRankEntries = entries;
}

export function updateSocialGuildBoard(guild: GuildInfo | null) {
  if (socialWorld) socialWorld.paintGuildBoard(guild);
  else pendingGuildInfo = guild;
}

export function socialScreenPos(x: number, y: number, z: number) {
  const sw = ensureSocialWorld();
  return sw ? sw.project(cam, x, y, z) : null;
}

export function captureSocialPhoto(petalsCanvas: HTMLCanvasElement, t: number): string | null {
  const sw = ensureSocialWorld();
  if (!sw) return null;
  const tier = effectiveTier();
  lastActiveParticles = sw.draw(renderer, cam, t, 0, pilot, mySkin, tier) || 0;
  const w = renderer.domElement.width;
  const h = renderer.domElement.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(renderer.domElement, 0, 0, w, h);
  ctx.drawImage(petalsCanvas, 0, 0, w, h);
  return out.toDataURL("image/png");
}

export async function setup() {
  let next = stages.get(course);
  if (!next) {
    next = stage();
    await next.build();
    stages.set(course, next);
  }
  active = next;
  active.swap();
}
export const point = (s: number, x = 0, y = 0) => active.point(s, x, y);
export function draw(t: number, dt: number) {
  if (R.state === "social") {
    const sw = ensureSocialWorld();
    if (sw) {
      const tier = effectiveTier();
      lastActiveParticles = sw.draw(renderer, cam, t, dt, pilot, mySkin, tier) || 0;
    }
    return;
  }
  active.draw(t, dt);
}
export const wingAngle = () => active.wingAngle();
function stage() {
  const [waterStart, waterEnd] = data.water,
    [tunnelStart, tunnelEnd] = data.tunnel;
  const scene = new T.Scene(),
    title = new T.Scene();
  const V = T.Vector3,
    up = new V(0, 1, 0),
    curve = new T.CatmullRomCurve3(
      data.points.map((p) => new V(...p)),
      true,
    );
  curve.arcLengthDivisions = 4000;
  const scale = data.length / curve.getLength();
  curve.points.forEach((p) => p.multiplyScalar(scale));
  curve.updateArcLengths();
  const tangent = (s: number) => curve.getTangentAt(R.wrap(s) / data.length);
  function point(s: number, x = 0, y = 0) {
    let d = R.wrap(s),
      rise = Math.max(
        0,
        1 - Math.abs(data.jump - d) / (d > data.jump ? 80 : 22),
      );
    return curve
      .getPointAt(d / data.length)
      .addScaledVector(tangent(s).cross(up).normalize(), x)
      .add(new V(0, y + rise * rise * 2.7, 0));
  }
  const theme = [
    { fog: 0xffdebc, sky: 0xfff8ec, ground: 0xa691b8, sun: 0xffedd8 },
    { fog: 0xf9a080, sky: 0xffdece, ground: 0x7d74bb, sun: 0xffbd83 },
    { fog: 0x0d0d2e, sky: 0x7c96ff, ground: 0x100d2e, sun: 0xcab8ff },
    { fog: 0xdcefff, sky: 0xffffff, ground: 0x9fc4e0, sun: 0xfff2d8 },
    { fog: 0x0f1d42, sky: 0x9bc4f7, ground: 0x14224a, sun: 0xdceeff },
  ][course] ?? { fog: 0xffdebc, sky: 0xfff8ec, ground: 0xa691b8, sun: 0xffedd8 };
  scene.fog = new T.FogExp2(theme.fog, course === 2 || course === 4 ? 0.004 : 0.0055);
  for (const s of [scene, title]) {
    s.add(new T.HemisphereLight(theme.sky, theme.ground, course === 2 || course === 4 ? 1.4 : 1.77));
    const sun = new T.DirectionalLight(theme.sun, course === 2 || course === 4 ? 1.55 : 2.01);
    sun.position.set(-5, 9, -4);
    s.add(sun);
  }
  const loader = new GLTFLoader();
  async function model(name: string) {
    let m = (await loader.loadAsync("./models/" + name + ".glb")).scene;
    m.traverse((o) => {
      if (o instanceof T.Mesh)
        o.material = new T.MeshToonMaterial({
          color: o.material.color,
          side: T.DoubleSide,
        });
    });
    return m;
  }
  const box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 9, 7),
    red = 0xe52e23,
    ink = 0x17223b,
    gold = 0xffbc39;
  function mesh(
    g: T.BufferGeometry,
    col: number,
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    a = 1,
    b = 1,
    d = 1,
  ) {
    const m = new T.Mesh(
      g,
      new T.MeshToonMaterial({ color: col, side: T.DoubleSide }),
    );
    parent.add(m);
    m.position.set(x, y, z);
    m.scale.set(a, b, d);
    return m;
  }
  function put<U extends T.Object3D>(o: U, s: number, x = 0, y = 0) {
    o.position.copy(point(s, x, y));
    o.quaternion.setFromUnitVectors(
      new V(0, 0, -1),
      tangent(s).setY(0).normalize(),
    );
    o.rotateX(Math.asin(tangent(s).y));
    return o;
  }
  const gardenArt = gardens(scene);
  const drawHazards = createHazards(scene, put);
  const drawBoss = createBossArt(scene, put);
  const chunks: T.Group[] = [],
    islands: T.Group[] = [];
  // Shade instanced scenery at vertices. No per-pixel lights or normal maps.
  const white = new T.ShaderMaterial({
    uniforms: {
      sunlight: { value: new T.Color(theme.sun) },
      fogTint: {
        value: new T.Color(theme.fog).convertLinearToSRGB(),
      },
    },
    vertexShader: `varying vec3 tint;
   uniform vec3 sunlight;
   uniform vec3 fogTint;
   void main(){
     vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
     mat3 m=mat3(instanceMatrix);
     vec3 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
     float d=dot(n,normalize(vec3(-5.,9.,-4.)));
     float l=.23+.77*smoothstep(-.05,.05,d);
     vec3 color=instanceColor*(vec3(.39,.355,.44)+.15*n.y+sunlight*l*.72);
     color=max(1.055*pow(max(color,vec3(0.)),vec3(.4166667))-.055,vec3(0.));
     tint=mix(color,fogTint,1.-exp(-.00003*mv.z*mv.z));
     gl_Position=projectionMatrix*mv;
   }`,
    fragmentShader: `varying vec3 tint;
   void main(){gl_FragColor=vec4(tint,1.);}`,
  });
  const lampHD = new T.SphereGeometry(1, 8, 4);
  const lampSimple = new T.IcosahedronGeometry(1, 0);
  const rails: T.InstancedMesh[] = [];
  function batch(group: T.Group) {
    group.updateMatrixWorld();
    const groups = new Map<T.BufferGeometry, T.Mesh[]>();
    group.traverse((o) => {
      if (o instanceof T.Mesh) {
        let geo = o.geometry;
        if (!groups.has(geo)) groups.set(geo, []);
        groups.get(geo)!.push(o);
      }
    });
    group.clear();
    for (const [geo, list] of groups) {
      let m = new T.InstancedMesh(geo, white, list.length);
      if (geo === lampHD) rails.push(m);
      list.forEach((o, j) => {
        m.setMatrixAt(j, o.matrixWorld);
        m.setColorAt(j, (o.material as T.MeshToonMaterial).color);
      });
      m.computeBoundingSphere();
      group.add(m);
    }
    scene.add(group);
  }
  let fish: ReturnType<typeof koi>,
    paintSky: ReturnType<typeof panorama>,
    paintWater: ReturnType<typeof road>,
    fx: ReturnType<typeof effects>;
  const ripples = new T.InstancedMesh(
    new T.RingGeometry(0.8, 1, 16),
    new T.MeshBasicMaterial({
      color: course === 2 ? 0x54f2ff : 0xc2ffff,
      side: T.DoubleSide,
      transparent: true,
      opacity: course === 2 ? 0.72 : 0.6,
    }),
    36,
  );
  scene.add(ripples);
  const wave = new T.Object3D();
  const riders: T.Group[] = [],
    shadows: T.Mesh[] = [],
    auras: T.Mesh[] = [],
    fans: T.Group[] = [],
    shortcutRings: T.Mesh[] = [],
    balloons3D: { grp: T.Group; baseY: number; phase: number }[] = [],
    neonScanBars: { mesh: T.Mesh; baseY: number; phase: number }[] = [];
  let mapTrain: T.Group | null = null;
  let mapTrainSide = 14.5;
  let auroraRibbon: T.Mesh | null = null;
  let moonLakeMesh: T.Mesh | null = null;
  let presentRow: T.InstancedMesh;
  const giftTransform = new T.Object3D();
  const coinMesh = new T.InstancedMesh(
    new T.CylinderGeometry(0.52, 0.52, 0.14, 18).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffc93e }),
    64,
  );
  coinMesh.frustumCulled = false;
  coinMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(coinMesh);
  const rocketMeshes: T.Group[] = [];
  for (let i = 0; i < R.MAX_RACERS; i++) {
    const g = new T.Group();
    const body = new T.Mesh(
      new T.CylinderGeometry(0.22, 0.26, 1.15, 10).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xf2f2f2 }),
    );
    const nose = new T.Mesh(
      new T.ConeGeometry(0.24, 0.55, 10).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xe52e23 }),
    );
    nose.position.z = -0.85;
    const flame = new T.Mesh(
      new T.ConeGeometry(0.3, 0.9, 8).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xff9b27 }),
    );
    flame.position.z = 1.0;
    g.add(body, nose, flame);
    g.visible = false;
    scene.add(g);
    rocketMeshes.push(g);
  }
  let reduced = false,
    currentLod = -1;
  let hero: T.Group,
    birdTemplate: T.Group,
    currentPilot = -1,
    currentSkinKey = "";
  let craneShadeTex: T.CanvasTexture, roundShadeTex: T.CanvasTexture;
  const riderVehs = Array(R.MAX_RACERS).fill(0);
  const lineup = new Map<string, T.Group>();
  function cached(
    slot: number,
    index: number,
    role: "menu" | "player" | "rival",
    skin: Skin = { char: -1, veh: -1 },
    tier = 2,
  ) {
    const lod = tier >= 2 ? 2 : tier === 1 ? 1 : 0;
    // Sertakan slot untuk rival agar dua pemain mabar dengan skin sama tidak berbagi 1 Group!
    const key =
      role +
      (role === "rival" ? slot + ":" : "") +
      index +
      ":" +
      skin.char +
      "," +
      skin.veh +
      ":L" +
      lod;
    if (!lineup.has(key))
      lineup.set(
        key,
        makeRider(birdTemplate, index, role === "menu", role !== "rival", skin, tier),
      );
    return lineup.get(key)!;
  }
  function swap() {
    if (!birdTemplate) return;
    const skinKey = mySkin.char + "," + mySkin.veh;
    const tier = effectiveTier();
    const nextReduced = tier === 0;
    const nextLod = tier >= 2 ? 2 : tier === 1 ? 1 : 0;
    if (
      currentPilot === pilot &&
      reduced === nextReduced &&
      currentLod === nextLod &&
      currentSkinKey === skinKey
    )
      return;
    reduced = nextReduced;
    currentLod = nextLod;
    currentSkinKey = skinKey;
    for (const lamps of rails) lamps.geometry = reduced ? lampSimple : lampHD;
    if (hero) title.remove(hero);
    for (const old of riders) scene.remove(old);
    currentPilot = pilot;
    hero = cached(0, pilot, "menu", mySkin, tier);
    title.add(hero);
    const aiVehs = [14, 15, 9, 16, 17, 13, 8];
    for (let i = 0; i < R.MAX_RACERS; i++) {
      const sk =
        i === 0
          ? mySkin
          : (slotSkins[i] ?? { char: -1, veh: aiVehs[i - 1] ?? -1 });
      riderVehs[i] = sk.veh;
      const m = cached(
        i,
        pilotFor(i),
        i === 0 && !reduced ? "player" : "rival",
        sk,
        tier,
      );
      riders[i] = m;
      m.visible = i < R.racers.length;
      scene.add(m);
      if (shadows[i] && craneShadeTex && roundShadeTex) {
        const mat = shadows[i].material as T.MeshBasicMaterial;
        mat.map = sk.veh >= 8 ? roundShadeTex : craneShadeTex;
        mat.needsUpdate = true;
      }
    }
  }
  async function build() {
    const [bird, gate, tree, bridge, gift, pad] = await Promise.all(
      ["ReyCrane", "Torii", "Sakura", "Bridge8m", "Gift", "Boost"].map(model),
    );
    if (!sharedBird) {
      sharedBird = bird.clone();
      sharedGate = gate.clone();
      sharedTree = tree.clone();
    }
    bridge.remove(bridge.getObjectByName("Deck")!);
    paintSky = panorama(scene);
    paintWater = road(scene, point);
    tunnelSkin(scene, point);
    fx = effects(scene, point, put);
    fish = koi(scene, put);
    const roof = new T.CylinderGeometry(0.26, 1, 1, 4).rotateY(Math.PI / 4);
    const leaflet = new T.IcosahedronGeometry(1, 0),
      cylinder = new T.CylinderGeometry(1, 1, 1, 8);
    const cliff = new T.CylinderGeometry(1, 0.39, 1, 6);
    bridge.scale.x = data.width / 12;
    gate.scale.x = 1.36;
    pad.scale.x = 1.25;

    const isNeon = course === 2;
    const glowMat = new T.MeshBasicMaterial({ side: T.DoubleSide });
    const glowGroup = new T.Group();
    function glowMesh(
      g: T.BufferGeometry,
      col: number,
      parent: T.Object3D,
      x: number,
      y: number,
      z: number,
      a = 1,
      b = 1,
      d = 1,
    ) {
      const m = new T.Mesh(
        g,
        new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }),
      );
      parent.add(m);
      m.position.set(x, y, z);
      m.scale.set(a, b, d);
      return m;
    }
    function batchGlow(group: T.Group) {
      group.updateMatrixWorld(true);
      const groups = new Map<T.BufferGeometry, T.Mesh[]>();
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          const geo = o.geometry;
          if (!groups.has(geo)) groups.set(geo, []);
          groups.get(geo)!.push(o);
        }
      });
      group.clear();
      for (const [geo, list] of groups) {
        const m = new T.InstancedMesh(geo, glowMat, list.length);
        list.forEach((o, j) => {
          m.setMatrixAt(j, o.matrixWorld);
          m.setColorAt(j, (o.material as T.MeshBasicMaterial).color);
        });
        m.computeBoundingSphere();
        group.add(m);
      }
      scene.add(group);
    }

    for (const part of bridge.children)
      if (part instanceof T.Mesh && /Lamp|Gold/.test(part.name)) {
        part.geometry = lampHD;
        part.scale.multiplyScalar(0.53);
      }
    if (isNeon) {
      bridge.traverse((part) => {
        if (!(part instanceof T.Mesh)) return;
        part.material = part.material.clone();
        if (/Lamp/.test(part.name)) part.material.color.setHex(0x00e5ff);
        else if (/Gold/.test(part.name)) part.material.color.setHex(0xffe052);
        else part.material.color.setHex(0x14173b);
      });
    }
    const lantern = bridge.clone();
    for (let m of lantern.children)
      if (m.name.startsWith("Lamp") && m instanceof T.Mesh) {
        m.material = m.material.clone();
        m.material.color.setHex(isNeon ? 0xff2fd6 : 0xffefcf);
      }
    for (const g of [bridge, lantern]) {
      const capCol = isNeon ? (g === bridge ? 0x00e5ff : 0xff2fd6) : gold;
      for (const post of [...g.children])
        if (post.name.startsWith("Post")) {
          mesh(
            cylinder,
            isNeon ? 0x0a0d26 : ink,
            g,
            post.position.x,
            1.62,
            post.position.z,
            0.177,
            0.09,
            0.177,
          );
          mesh(
            cylinder,
            capCol,
            g,
            post.position.x,
            1.68,
            post.position.z,
            0.067,
            0.05,
            0.067,
          );
        }
    }
    const lampBox = box;
    const trees = [tree, tree.clone(), tree.clone()];
    trees.forEach((t, i) =>
      t.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        if (/Crown|Bloom/.test(o.name)) {
          o.material = o.material.clone();
          o.geometry = leaflet;
          o.scale.multiplyScalar(0.43);
          o.material.color.setHex(
            isNeon
              ? [
                  [0x9c1eb8, 0xff2fd6, 0x4d1480],
                  [0x2b166e, 0x00e5ff, 0x5c24a8],
                  [0x0c2147, 0x185282, 0x00c8f0],
                ][i][o.name == "Crown" ? 2 : Math.round(o.position.y * 5) % 2]
              : [
                  [
                    [0xf56a96, 0xde2a18, 0xff2fd6, 0xeaf6ff, 0x264478][course] ?? 0xf56a96,
                    [0xffa4b8, 0xff7c14, 0x00e5ff, 0xbfe6ff, 0xcfe8ff][course] ?? 0xffa4b8,
                    [0xffc7c3, 0xffbd27, 0x7b2ff7, 0xffffff, 0xf2f8ff][course] ?? 0xffc7c3,
                  ],
                  [0xd85489, 0xf982aa, 0xffc4c6],
                  [0x146672, 0x228881, 0x58ab88],
                ][i][o.name == "Crown" ? 2 : Math.round(o.position.y * 5) % 2],
          );
        } else if (isNeon) {
          o.material = o.material.clone();
          o.material.color.setHex(0x161233);
        }
      }),
    );

    const decor = new T.Group(),
      peak = new T.ConeGeometry(1, 1, 9),
      ring = new T.TorusGeometry(7, 0.24, 6, 36);
    for (let j = 0; j < data.length / 80; j++) {
      let group = new T.Group();
      chunks.push(group);
      for (let s = j * 80; s < (j + 1) * 80; s += 8) {
        group.add(put((s % 16 ? lantern : bridge).clone(), s + 4));
        const outside = !(s >= tunnelStart && s < tunnelEnd);
        const side = s % 16 ? 1 : -1;
        if (
          outside &&
          (s % 24 === 0 || s < 88 || s % 40 === 0) &&
          !(s >= data.jump - 30 && s <= waterStart)
        ) {
          const x = side * (14 + 2 * Math.cos(s * 0.25));
          const size = 1.2 + Math.sin(s) * 0.27;
          const base = put(
            mesh(cliff, isNeon ? 0x0d102b : 0x373956, group, 0, 0, 0, 5, 12, 6),
            s,
            x,
            -6,
          );
          base.rotation.z += 0.13 * side;
          put(
            mesh(
              leaflet,
              isNeon ? 0x121942 : 0x1b5762,
              group,
              0,
              0,
              0,
              5.6,
              1,
              6.6,
            ),
            s,
            x,
            -0.3,
          );
          const kind = (s / 8 + 1) % 3;
          const t = put(trees[kind].clone(), s, x, 0.15);
          t.scale.setScalar(size);
          t.rotateY(s);
          group.add(t);
          gardenArt.canopy(t, kind);
          for (let j = 0; j < 5; j++)
            put(
              mesh(
                leaflet,
                (isNeon
                  ? [0x141540, 0x2b165e, 0x10305e]
                  : [0x234355, 0x206d70, 0x51a188])[j % 3],
                group,
                0,
                0,
                0,
                2.4,
                1.25,
                2.6,
              ),
              s + j - 2,
              x + Math.cos(j * 2.52) * 2,
              0.36 + j * 0.09,
            );
        }
        if (!outside) {
          if (isNeon) {
            put(
              glowMesh(
                ring,
                s % 16 ? 0x00e5ff : 0xff2fd6,
                glowGroup,
                0,
                0,
                0,
              ),
              s,
            ).scale.setScalar(1.405);
          } else {
            put(mesh(ring, 0xee382a, group, 0, 0, 0), s).scale.setScalar(1.405);
          }
        }
        if (s >= waterStart && s < waterEnd) {
          for (let k = 0; k < 2; k++) {
            let x = side * (1.4 + ((s + k * 76) % 50) * 0.1);
            put(
              mesh(
                leaflet,
                isNeon ? 0x0f264a : 0x208075,
                group,
                0,
                0,
                0,
                0.68,
                0.054,
                0.74,
              ),
              s + k,
              x,
              0.06,
            );
            put(
              mesh(
                leaflet,
                isNeon ? 0xffe052 : 0xffcf41,
                group,
                0,
                0,
                0,
                0.14,
                0.21,
                0.14,
              ),
              s + k,
              x,
              0.18,
            );
            for (let petal = 0; petal < 6; petal++) {
              const angle = (petal * Math.PI) / 3;
              put(
                mesh(
                  leaflet,
                  isNeon
                    ? petal % 2
                      ? 0xff2fd6
                      : 0x00e5ff
                    : petal % 2
                      ? 0xff92bd
                      : 0xffd5e0,
                  group,
                  0,
                  0,
                  0,
                  0.103,
                  0.188,
                  0.104,
                ),
                s + k + Math.sin(angle) * 0.14,
                x + 0.14 * Math.cos(angle),
                0.19,
              )
                .rotateY(angle)
                .rotateZ(-0.62);
            }
          }
        }
        if (
          s > 0 &&
          s % 32 === 0 &&
          Math.abs(tangent(s + 12).dot(tangent(s).cross(up))) > 0.056 &&
          (s < tunnelStart || s > tunnelEnd)
        ) {
          let sign = Math.sign(tangent(s + 12).dot(tangent(s).cross(up)));
          put(
            mesh(box, isNeon ? 0x090c24 : ink, group, 0, 0, 0, 3.8, 1.48, 0.16),
            s,
            -sign * 8.95,
            2.25,
          );
          for (let k = -1; k <= 1; k++)
            for (let a of [-1, 1])
              put(
                isNeon
                  ? glowMesh(
                      box,
                      k === 0 ? 0xff2fd6 : 0x00e5ff,
                      glowGroup,
                      0,
                      0,
                      0,
                      0.91,
                      0.29,
                      0.12,
                    )
                  : mesh(box, gold, group, 0, 0, 0, 0.91, 0.29, 0.12),
                s - 0.14,
                -sign * 8.95 + k * 1.12,
                2.25 + a * 0.26,
              ).rotateZ(-sign * a * 0.74);
        }
      }
      batch(group);
    }
    // Garden islands rise through the cloud layer, with five-storey tiled pagodas.
    for (let s = 40; s < data.length; s += 80) {
      const x = (s % 160 === 40 ? 1 : -1) * (29 + 7 * Math.sin(s)),
        island = new T.Group();
      put(island, s, x, Math.sin(s * 3) * 6 - 1);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6,
          px = 10 * Math.cos(a),
          pz = 10 * Math.sin(a),
          l = 14 + Math.cos(k * 11) * 4;
        mesh(
          cliff,
          isNeon
            ? k % 2
              ? 0x101436
              : 0x0b0e28
            : k % 2
              ? 0x323d59
              : 0x263552,
          island,
          px,
          -l / 2,
          pz,
          4,
          l,
          4,
        ).rotation.z = -px * 0.026;
        mesh(
          leaflet,
          isNeon
            ? k % 2
              ? 0x111c45
              : 0x172659
            : k % 2
              ? 0x1d6267
              : 0x318683,
          island,
          px,
          0,
          pz,
          4.7,
          1.3,
          4.2,
        );
        if (k % 2 === 0) {
          const t = trees[(k + s) % 3].clone();
          t.position.set(px, 1, pz);
          t.scale.setScalar(1 + k * 0.072);
          island.add(t);
          gardenArt.canopy(t, (k + s) % 3);
        }
      }
      mesh(cliff, isNeon ? 0x0b0e28 : 0x283456, island, 0, -12, 0, 12, 25, 12);
      mesh(
        leaflet,
        isNeon ? 0x131d47 : 0x417e72,
        island,
        0,
        0,
        0,
        14,
        2,
        14,
      );
      if (s % 240 !== 120) {
        for (let j = 0; j < 5; j++) {
          const w = 10 - j * 1.1,
            y = 4.2 * j + 2.7;
          const winCol = isNeon
            ? j % 2 === 0
              ? 0x00e5ff
              : 0xffe052
            : 0xffc077;
          const roofInk = isNeon ? 0x090c24 : ink;
          const trimCol = isNeon
            ? j % 2 === 0
              ? 0xff2fd6
              : 0x00e5ff
            : 0xff713b;
          mesh(box, isNeon ? 0x141338 : 0xb12b28, island, 0, y, 0, w, 3.8, w);
          for (const sign of [-1, 1]) {
            for (let k = -2; k <= 2; k++) {
              mesh(
                lampBox,
                winCol,
                island,
                k * w * 0.17,
                y,
                sign * w * 0.505,
                w * 0.093,
                1.95,
                0.15,
              );
              mesh(
                box,
                winCol,
                island,
                sign * w * 0.505,
                y,
                k * w * 0.17,
                0.15,
                1.95,
                w * 0.093,
              );
            }
            for (const side of [-1, 1]) {
              mesh(
                box,
                roofInk,
                island,
                sign * w * 0.501,
                y,
                side * w * 0.501,
                0.34,
                4.2,
                0.34,
              );
              const corner = mesh(
                roof,
                roofInk,
                island,
                sign * w * 0.7,
                y + 1.79,
                side * w * 0.7,
                w * 0.26,
                1.34,
                w * 0.26,
              );
              corner.rotation.x = side * 0.65;
              corner.rotation.z = -sign * 0.65;
            }
          }
          mesh(box, trimCol, island, 0, y + 1.07, 0, w * 1.48, 0.21, w * 1.48);
          mesh(roof, roofInk, island, 0, y + 2.46, 0, w * 1.18, 2.57, w * 1.18);
        }
        mesh(peak, isNeon ? 0x0b0e26 : 0x171933, island, 0, 24, 0, 0.62, 6, 0.62);
        mesh(ball, isNeon ? 0x00e5ff : gold, island, 0, 26, 0, 0.33, 0.41, 0.33);
      }
      const garden = new T.Group();
      garden.add(island);
      batch(garden);
      islands.push(garden);
    }
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 3; j++)
        put(
          mesh(
            box,
            (j + i) % 2
              ? isNeon
                ? 0x0b0e26
                : ink
              : isNeon
                ? 0xcdfaff
                : 0xfff3d9,
            decor,
            0,
            0,
            0,
            0.5,
            0.03,
            0.5,
          ),
          j * 0.5,
          i * 0.5 - 7.75,
          0.034,
        );
    if (isNeon) {
      gate.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.material = o.material.clone();
          o.material.color.setHex(0x16143b);
        }
      });
    }
    decor.add(put(gate, 12));
    if (isNeon) {
      // Tambahan Neon Night ringan (di-batch jadi InstancedMesh glow):
      // 1) Gerbang Torii gelap + palang neon glow & lentera neon sepanjang jalur
      const neonGateSpots = [12, 260, 520, 940, 1460];
      neonGateSpots.forEach((s, gi) => {
        if (s > 12) decor.add(put(gate.clone(), s));
        const topCol = gi % 2 === 0 ? 0x00e5ff : 0xff2fd6;
        const midCol = gi % 2 === 0 ? 0xff2fd6 : 0x00e5ff;
        // Palang neon menyala di bagian atas & tengah gerbang Torii
        put(glowMesh(box, topCol, glowGroup, 0, 0, 0, 16.4, 0.24, 0.42), s, 0, 7.25);
        put(glowMesh(box, midCol, glowGroup, 0, 0, 0, 14.8, 0.18, 0.34), s, 0, 5.55);
        for (const side of [-1, 1]) {
          // Strip vertikal neon di kedua tiang Torii
          put(glowMesh(box, topCol, glowGroup, 0, 0, 0, 0.18, 5.4, 0.24), s, side * 6.95, 2.9);
          // Lentera neon gantung di kanan-kiri gerbang (untuk gerbang di sepanjang jalur)
          if (s > 12) {
            const lx = side * 5.6;
            put(mesh(cylinder, 0x0b0e26, decor, 0, 0, 0, 0.04, 0.65, 0.04), s, lx, 5.15);
            put(glowMesh(cylinder, midCol, glowGroup, 0, 0, 0, 0.3, 0.78, 0.3), s, lx, 4.55);
            put(glowMesh(cylinder, 0xffe052, glowGroup, 0, 0, 0, 0.33, 0.15, 0.33), s, lx, 4.55);
          }
        }
      });
      // 2) Ring checkpoint / arch neon menyala di titik boost & lompatan (1 InstancedMesh)
      const checkpointArch = new T.TorusGeometry(9.25, 0.17, 6, 36, Math.PI);
      [...data.boost, data.jump].forEach((s, ai) => {
        if (s >= tunnelStart - 10 && s <= tunnelEnd + 10) return;
        put(
          glowMesh(
            checkpointArch,
            ai % 2 === 0 ? 0x00e5ff : 0xff2fd6,
            glowGroup,
            0,
            0,
            0,
          ),
          s,
        );
      });
      // 3) Papan neon kota vertikal/kotak di sisi lintasan (flat poster cyber-Japan)
      for (let s = 120; s < data.length - 80; s += 160) {
        if (s >= tunnelStart - 30 && s <= tunnelEnd + 30) continue;
        if (s >= data.jump - 30 && s <= waterStart + 20) continue;
        const side = (s / 160) % 2 === 0 ? 1 : -1;
        const bx = side * 15.8;
        const primary = (s / 160) % 3 === 0 ? 0xffe052 : side > 0 ? 0x00e5ff : 0xff2fd6;
        const accent = side > 0 ? 0xff2fd6 : 0x00e5ff;
        // Tiang & badan papan gelap
        put(mesh(cylinder, 0x0a0d24, decor, 0, 0, 0, 0.32, 9.5, 0.32), s, bx, 4.2);
        put(mesh(box, 0x0c0f2b, decor, 0, 0, 0, 3.6, 5.4, 0.45), s, bx, 6.8);
        // Bingkai & garis neon menyala
        put(glowMesh(box, primary, glowGroup, 0, 0, 0, 3.85, 0.22, 0.55), s, bx, 9.55);
        put(glowMesh(box, primary, glowGroup, 0, 0, 0, 3.85, 0.22, 0.55), s, bx, 4.05);
        for (const bar of [-1, 1]) {
          put(glowMesh(box, accent, glowGroup, 0, 0, 0, 0.2, 5.5, 0.55), s, bx + bar * 1.85, 6.8);
        }
        put(glowMesh(box, primary, glowGroup, 0, 0, 0, 2.4, 0.42, 0.54), s, bx, 7.9);
        put(glowMesh(box, accent, glowGroup, 0, 0, 0, 1.8, 0.36, 0.54), s, bx, 6.6);
        put(glowMesh(box, 0xffe052, glowGroup, 0, 0, 0, 2.2, 0.32, 0.54), s, bx, 5.3);
      }
      batchGlow(glowGroup);
    }
    if (course === 4) {
      // Map Fuji Malam: gerbang Torii merah & deretan lentera hangat sepanjang jalur malam + Gunung Fuji 3D bersalju di tengah lembah!
      for (let s = 180; s < data.length - 80; s += 200) {
        if (s >= tunnelStart - 25 && s <= tunnelEnd + 25) continue;
        decor.add(put(gate.clone(), s));
        for (const side of [-1, 1]) {
          const lx = side * 6.4;
          put(mesh(cylinder, ink, decor, 0, 0, 0, 0.04, 0.7, 0.04), s, lx, 4.4);
          put(mesh(cylinder, red, decor, 0, 0, 0, 0.34, 0.88, 0.34), s, lx, 3.85);
          put(mesh(cylinder, gold, decor, 0, 0, 0, 0.36, 0.18, 0.36), s, lx, 3.85);
        }
      }
      // Lentera gantung hangat di kanan-kiri jembatan Fuji Malam
      for (let s = 48; s < data.length; s += 48) {
        if (s >= tunnelStart && s <= tunnelEnd) continue;
        for (const side of [-1, 1]) {
          put(mesh(cylinder, 0xff9d36, decor, 0, 0, 0, 0.28, 0.56, 0.28), s, side * 8.1, 2.7);
          put(mesh(ball, 0xfff3c4, decor, 0, 0, 0, 0.22, 0.22, 0.22), s, side * 8.1, 2.7);
        }
      }
      // Gunung Fuji 3D megah bersalju di cakrawala tengah lintasan
      const fujiMount = new T.Group();
      const baseCone = new T.Mesh(
        new T.ConeGeometry(165, 138, 16),
        new T.MeshToonMaterial({ color: 0x182b57 }),
      );
      baseCone.position.y = 48;
      const snowCap = new T.Mesh(
        new T.ConeGeometry(54, 46, 16),
        new T.MeshToonMaterial({ color: 0xf4f9ff }),
      );
      snowCap.position.y = 95;
      const moonHalo = new T.Mesh(
        new T.SphereGeometry(22, 16, 12),
        new T.MeshBasicMaterial({ color: 0xfff6d4 }),
      );
      moonHalo.position.set(110, 145, -70);
      fujiMount.add(baseCone, snowCap, moonHalo);
      fujiMount.position.set(18, -32, 315);
      scene.add(fujiMount);
      // Danau Refleksi Bulan bercahaya di bawah & samping awal jalur Fuji Malam
      const lakeMat = new T.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform float uTime;varying vec2 vUv;
          void main(){
            vec2 p=(vUv-.5)*2.;
            float r=length(p);
            float refl=exp(-abs(p.x)*6.5)*smoothstep(1.,-0.4,p.y)*(.72+.28*sin(vUv.y*64.-uTime*4.2));
            float rip=sin(vUv.x*36.+uTime*2.4)*cos(vUv.y*30.-uTime*2.0)*.5+.5;
            vec3 water=mix(vec3(.04,.09,.25),vec3(.08,.2,.46),rip*.5);
            vec3 moonCol=vec3(1.,.96,.8);
            vec3 col=water+moonCol*refl*.95;
            gl_FragColor=vec4(col,smoothstep(1.0,.68,r)*.92);
          }`,
      });
      moonLakeMesh = new T.Mesh(new T.CircleGeometry(78, 36).rotateX(-Math.PI / 2), lakeMat);
      moonLakeMesh.position.copy(point(140, -52, -9));
      scene.add(moonLakeMesh);
      // Gerbang Torii Lentera lebih dekat dari garis start supaya langsung terasa megah!
      for (const gs of [72, 132]) {
        decor.add(put(gate.clone(), gs));
        for (const side of [-1, 1]) {
          put(mesh(cylinder, 0xff9d36, decor, 0, 0, 0, 0.34, 0.9, 0.34), gs, side * 6.4, 3.85);
        }
      }
    }

    // ---------- Signature 3D Landmarks & Weather Touches untuk Map 0..3 ----------
    if (course === 0) {
      // SAKURA SKYWAY: Gerbang Torii Sakura berhias kelopak + Kereta Sakura Express melaju di viaduct kanan!
      for (const ts of [88, 220, 480, 960]) {
        decor.add(put(gate.clone(), ts));
        for (let k = -3; k <= 3; k++) {
          put(
            mesh(ball, k % 2 ? 0xff7ca4 : 0xffd2de, decor, 0, 0, 0, 0.72, 0.52, 0.72),
            ts,
            k * 2.1,
            6.1 + Math.abs(k) * 0.12,
          );
        }
      }
      // Viaduct rel layang paralel di kiri lintasan awal (terbuka luas menghadap langit & Fuji!)
      for (let s = 24; s <= 430; s += 16) {
        put(mesh(box, 0x3b4868, decor, 0, 0, 0, 3.6, 0.65, 16.5), s, -13.5, 2.5);
        if (s % 32 === 0) {
          put(mesh(cylinder, 0x26324d, decor, 0, 0, 0, 0.78, 16, 0.78), s, -13.5, -5.6);
        }
      }
      // Kereta Sakura Express (5 gerbong merah-krem-emas melaju mulus!)
      mapTrainSide = -13.5;
      mapTrain = new T.Group();
      for (let ci = 0; ci < 5; ci++) {
        const zOff = ci * 8.2;
        mesh(box, 0xfff3d8, mapTrain, 0, 1.35, zOff, 2.7, 2.4, 7.5);
        mesh(box, 0xe52e23, mapTrain, 0, 0.68, zOff, 2.8, 0.85, 7.55);
        mesh(box, 0xffcb54, mapTrain, 0, 2.52, zOff, 2.6, 0.24, 7.3);
        for (let w = -2; w <= 2; w++) {
          const win = new T.Mesh(box, new T.MeshBasicMaterial({ color: 0xffe896 }));
          win.position.set(0, 1.62, zOff + w * 1.35);
          win.scale.set(2.84, 0.68, 0.86);
          mapTrain.add(win);
        }
      }
      mesh(new T.ConeGeometry(1.4, 3.2, 8).rotateX(-Math.PI / 2), 0xe52e23, mapTrain, 0, 1.25, -5.2);
      scene.add(mapTrain);
    } else if (course === 1) {
      // SENJA HEIGHTS: 6 Balon Udara raksasa + Ladang Lentera melayang di lembah senja!
      const bSpots: [number, number, number, number][] = [
        [95, -24, 15, 0xf6372b],
        [185, 26, 19, 0xffcb54],
        [340, -28, 17, 0x21e6e3],
        [620, 28, 21, 0xff6da4],
        [1080, -26, 18, 0xff9b27],
        [1640, 25, 20, 0x46dc82],
      ];
      for (let i = 0; i < bSpots.length; i++) {
        const [bs, bx, by, bCol] = bSpots[i];
        const bg = new T.Group();
        const env = new T.Mesh(
          new T.SphereGeometry(5.5, 14, 10),
          new T.MeshToonMaterial({ color: bCol }),
        );
        env.scale.set(1, 1.18, 1);
        const band = new T.Mesh(
          new T.TorusGeometry(5.45, 0.45, 6, 20).rotateX(Math.PI / 2),
          new T.MeshBasicMaterial({ color: 0xfff4d8 }),
        );
        const basket = new T.Mesh(box, new T.MeshToonMaterial({ color: 0x6b3a22 }));
        basket.position.y = -7.6;
        basket.scale.set(2.2, 1.8, 2.2);
        const flame = new T.Mesh(ball, new T.MeshBasicMaterial({ color: 0xffd254 }));
        flame.position.y = -6.0;
        flame.scale.set(0.8, 1.1, 0.8);
        bg.add(env, band, basket, flame);
        put(bg, bs, bx, by);
        scene.add(bg);
        balloons3D.push({ grp: bg, baseY: bg.position.y, phase: i * 1.4 });
      }
      // Ladang lentera senja melayang sepanjang tebing awal
      for (let s = 55; s < 420; s += 28) {
        const side = s % 56 === 0 ? -1 : 1;
        for (let k = 0; k < 3; k++) {
          const lan = new T.Mesh(
            new T.CylinderGeometry(0.45, 0.38, 1.15, 8),
            new T.MeshBasicMaterial({ color: k % 2 ? 0xffcb54 : 0xff7b36 }),
          );
          put(lan, s + k * 7, side * (12 + k * 4.5), 3.5 + k * 2.8);
          scene.add(lan);
        }
      }
    } else if (course === 2) {
      // NEON NIGHT: Kereta Neon Maglev melintas cepat + Papan Reklame Animasi menyala di awal jalur!
      mapTrainSide = -14.5;
      mapTrain = new T.Group();
      for (let ci = 0; ci < 4; ci++) {
        const zOff = ci * 8.0;
        mesh(box, 0x0b0f2b, mapTrain, 0, 1.1, zOff, 2.4, 2.0, 7.2);
        const strip = new T.Mesh(box, new T.MeshBasicMaterial({ color: ci % 2 ? 0xff2fd6 : 0x00e5ff }));
        strip.position.set(0, 1.35, zOff);
        strip.scale.set(2.55, 0.42, 7.3);
        mapTrain.add(strip);
      }
      const head = new T.Mesh(ball, new T.MeshBasicMaterial({ color: 0x00e5ff }));
      head.position.set(0, 1.1, -4.2);
      head.scale.set(1.2, 0.9, 1.6);
      mapTrain.add(head);
      scene.add(mapTrain);

      // Papan reklame neon dengan bilah pemindai animasi di s = 68, 148, 232
      for (const [bi, bs] of [68, 148, 232].entries()) {
        const side = bi % 2 === 0 ? 1 : -1;
        const bar = new T.Mesh(
          box,
          new T.MeshBasicMaterial({ color: bi % 2 === 0 ? 0x00e5ff : 0xff2fd6 }),
        );
        put(bar, bs, side * 14.2, 6.2);
        bar.scale.set(3.2, 0.45, 0.55);
        scene.add(bar);
        neonScanBars.push({ mesh: bar, baseY: bar.position.y, phase: bi * 1.9 });
      }
    } else if (course === 3) {
      // SNOW PEAK: Igloo salju hangat + Danau Es berkilau + Pita Aurora tipis!
      for (const [is, ix] of [
        [78, -14.5],
        [156, 15.2],
        [310, -15.0],
        [620, 14.8],
      ]) {
        const ig = new T.Group();
        const dome = new T.Mesh(
          new T.SphereGeometry(4.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
          new T.MeshToonMaterial({ color: 0xf0f8ff }),
        );
        const tunnel = new T.Mesh(
          new T.CylinderGeometry(1.4, 1.5, 2.8, 8).rotateX(Math.PI * 0.5),
          new T.MeshToonMaterial({ color: 0xd9eefc }),
        );
        tunnel.position.set(0, 1.1, 3.6);
        const warmDoor = new T.Mesh(
          new T.CircleGeometry(1.15, 12),
          new T.MeshBasicMaterial({ color: 0xffcb54 }),
        );
        warmDoor.position.set(0, 1.1, 5.02);
        ig.add(dome, tunnel, warmDoor);
        put(ig, is, ix, -0.3);
        ig.rotateY(ix < 0 ? Math.PI * 0.45 : -Math.PI * 0.45);
        scene.add(ig);
      }
      // Danau Es beku berkilau di sisi jalur awal
      const iceLake = new T.Mesh(
        new T.CircleGeometry(42, 28).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xbef0ff, transparent: true, opacity: 0.78 }),
      );
      iceLake.position.copy(point(180, -34, -4.5));
      scene.add(iceLake);
      // Pita Aurora kutub tipis di atas langit Snow Peak
      auroraRibbon = new T.Mesh(
        new T.TorusGeometry(95, 4.5, 6, 48, Math.PI * 0.75),
        new T.MeshBasicMaterial({ color: 0x56f5cc, transparent: true, opacity: 0.24, side: T.DoubleSide }),
      );
      auroraRibbon.position.copy(point(240, 0, 38));
      scene.add(auroraRibbon);
    }

    // ---------- Shortcut Boost Pads + Glowing Turbo Rings di SEMUA 5 Map ----------
    for (const sc of data.shortcuts || []) {
      const scPad = pad.clone();
      scPad.scale.set(0.95, 1.1, 1.25);
      decor.add(put(scPad, sc.s, sc.x, 0.1));
      const tRing = new T.Mesh(
        new T.TorusGeometry(2.5, 0.22, 8, 24),
        new T.MeshBasicMaterial({ color: isNeon ? 0x00e5ff : 0xffcb54 }),
      );
      put(tRing, sc.s, sc.x, 2.4);
      scene.add(tRing);
      shortcutRings.push(tRing);
    }
    await document.fonts.load('142px "Racing Sans One"');
    scene.add(put(banner(), 11.4, 0, 5.53));
    for (let side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = side * (4.15 + 1.05 * i);
        put(
          mesh(cylinder, isNeon ? 0x0a0d26 : ink, decor, 0, 0, 0, 0.024, 0.52, 0.024),
          12,
          x,
          4.71,
        );
        put(
          mesh(
            cylinder,
            isNeon ? (i % 2 ? 0xff2fd6 : 0x00e5ff) : red,
            decor,
            0,
            0,
            0,
            0.247,
            0.68,
            0.247,
          ),
          12,
          x,
          4.21,
        );
        for (let k of [-1, 1])
          put(
            mesh(cylinder, isNeon ? 0x0a0d26 : ink, decor, 0, 0, 0, 0.21, 0.115, 0.21),
            12,
            x,
            4.21 + k * 0.36,
          );
        put(
          mesh(cylinder, isNeon ? 0xffe052 : gold, decor, 0, 0, 0, 0.25, 0.135, 0.25),
          12,
          x,
          4.21,
        );
      }
    // Bake the supplied gift model and ribbons into a single coloured mesh.
    // Reuse it for each lane, uploading transforms only for nearby pickups.
    const pkg = new T.Group();
    gift.position.y = -0.5;
    pkg.add(gift);
    for (const dir of [-1, 1]) {
      const ribbon = new T.Mesh(
        new T.TorusGeometry(0.23, 0.05, 5, 12),
        new T.MeshBasicMaterial({ color: 0xffcf48 }),
      );
      ribbon.scale.y = 0.5;
      ribbon.rotation.z = dir * 0.6;
      ribbon.position.set(dir * 0.18, 0.63, 0);
      pkg.add(ribbon);
    }
    pkg.updateMatrixWorld(true);
    const verts: number[] = [],
      normals: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    pkg.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      const part = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const off = verts.length / 3;
      for (let j = 0; j < part.attributes.position.count; j++) {
        verts.push(
          ...new V().fromBufferAttribute(part.attributes.position, j).toArray(),
        );
        normals.push(
          ...new V().fromBufferAttribute(part.attributes.normal, j).toArray(),
        );
        colors.push(...m.material.color.toArray());
      }
      const idx = part.index;
      for (let j = 0; j < (idx?.count ?? part.attributes.position.count); j++)
        indices.push(off + (idx ? idx.getX(j) : j));
    });
    const pkgGeo = new T.BufferGeometry();
    for (const [name, arr] of Object.entries({
      position: verts,
      normal: normals,
      color: colors,
    }))
      pkgGeo.setAttribute(name, new T.Float32BufferAttribute(arr, 3));
    pkgGeo.setIndex(indices);
    presentRow = new T.InstancedMesh(
      pkgGeo,
      new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide }),
      data.gifts.length * 5,
    );
    presentRow.frustumCulled = false;
    presentRow.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(presentRow);
    for (const s of data.boost) decor.add(put(pad.clone(), s, 0, 0.07));
    for (const a of [-1, 1]) {
      const fan = new T.Group();
      mesh(ring, isNeon ? 0x0a0d26 : ink, fan, 0, 0, 0, 0.54, 0.54, 0.54);
      scene.add(put(fan, tunnelStart - 3, a * 12, 4));
      fans.push(fan);
      mesh(ball, isNeon ? 0xffe052 : gold, fan, 0, 0, 0.2, 0.77, 0.77, 0.33);
      mesh(ring, isNeon ? 0x00e5ff : gold, fan, 0, 0, 0.17, 0.51, 0.51, 0.23);
      for (let i = 0; i < 4; i++)
        mesh(
          box,
          isNeon ? (i % 2 ? 0xff2fd6 : 0x6b28e8) : i % 2 ? red : 0xba2631,
          fan,
          0,
          0,
          0,
          7,
          0.71,
          0.22,
        ).rotateZ((i * Math.PI) / 4);
    }
    (isNeon
      ? [0xff2fd6, 0xa833ff, 0x4d5bff, 0x00a8ff, 0x00e5ff, 0xffe052]
      : [red, 0xff9230, gold, 0x49dd98, 0x4daaff, 0x915cfc]
    ).forEach((col, i) => {
      const arc = new T.Mesh(
        new T.TorusGeometry(12 + i * 0.68, 0.36, 6, 48, Math.PI),
        new T.MeshBasicMaterial({ color: col }),
      );
      scene.add(put(arc, data.jump + 42));
    });
    batch(decor);
    gardenArt.bake();
    const shieldBubble = new T.SphereGeometry(1, 30, 18);
    craneShadeTex = shadowMap();
    roundShadeTex = roundShadowMap();
    const shade = craneShadeTex,
      silhouette = new T.PlaneGeometry(5.85, 3.8).rotateX(-Math.PI / 2);
    for (let i = 0; i < R.MAX_RACERS; i++) {
      let shadow = new T.Mesh(
        silhouette,
        new T.MeshBasicMaterial({
          color: ink,
          transparent: true,
          opacity: 0.39,
          map: shade,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      shadow.scale.set(1.35, 0.025, 0.85);
      scene.add(shadow);
      shadows.push(shadow);
      // Fresnel fades the shield toward its centre, keeping the helmet and track clear.
      const aura = new T.Mesh(
        shieldBubble,
        new T.ShaderMaterial({
          uniforms: { tint: { value: new T.Color() }, pulse: { value: 0 } },
          transparent: true,
          depthWrite: false,
          vertexShader: `varying vec3 vNorm;varying vec3 vEye;
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.);
          vNorm=normalMatrix*normal;vEye=-mv.xyz;
          gl_Position=projectionMatrix*mv;
        }`,
          fragmentShader: `uniform vec3 tint;uniform float pulse;varying vec3 vNorm;varying vec3 vEye;
        void main(){
          vec3 n=normalize(vNorm);
          float angle=clamp(dot(n,normalize(vEye)),0.,1.);
          float rim=1.-angle;
          float glint=smoothstep(.979,.987,dot(n,normalize(vec3(-.6,.7,.43))));
          float halo=.055+rim*rim*(.8+.13*sin(pulse))+.65*glint;
          vec3 color=mix(tint,vec3(1.),.78*glint+.5*smoothstep(.68,.94,rim));
          gl_FragColor=vec4(color,min(1.,halo));
        }`,
        }),
      );
      aura.scale.setScalar(1.85);
      scene.add(aura);
      auras.push(aura);
    }
    birdTemplate = bird;
    swap();
  }
  let roll = 0,
    camX = 0,
    heading = 0,
    zoom = 62,
    prev = -10;
  const smooth = (x: number, y: number, rate: number, dt: number) =>
    T.MathUtils.lerp(x, y, 1 - Math.exp(-dt * rate));
  function draw(t: number, dt: number) {
    if (R.state === "menu") {
      roll = 0;
      prev = -10;
      const portrait = cam.aspect < 1;
      cam.fov = portrait ? 42 : 39;
      const zoomDist = portrait
        ? Math.min(2.05, Math.max(1.38, 0.92 / Math.max(0.35, cam.aspect)))
        : Math.max(1, 1.79 / cam.aspect);
      cam.position.set(-4.85, 2.77, -6.26).multiplyScalar(zoomDist);
      const groundedHero = isGroundedVehicle(mySkin.veh);
      cam.lookAt(0, groundedHero ? 1.52 : 1.44, 0);
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.16,
        portrait ? innerHeight * 0.19 : innerHeight * 0.068,
        innerWidth,
        innerHeight,
      );
      if (groundedHero) {
        // Dino, Ayam, Unicorn, Mobil berdiri tegak & berjalan/melaju di tempat (tidak miring terbang!)
        hero.position.y = 0;
        hero.rotation.set(0, 0.08 * Math.sin(t * 0.9), 0);
      } else {
        hero.position.y = Math.sin(t * 2.2) * 0.1;
        hero.rotation.set(
          -0.06 + 0.04 * Math.sin(t * 2.2),
          0.08 * Math.sin(t * 0.89),
          0.28 + 0.07 * Math.sin(t * 1.6),
        );
      }
      animateRider(hero, t, {
        speed: 155,
        steer: 0,
        drift: 0,
        air: groundedHero ? 0 : 3,
        turbo: 0,
        slow: 0,
        hero: true,
        detail: true,
      });
      renderer.render(title, cam);
      return;
    }
    const a = R.player,
      s = a.d,
      p = R.wrap(s);
    for (let idx = R.racers.length; idx < R.MAX_RACERS; idx++) {
      if (riders[idx]) riders[idx].visible = false;
      if (shadows[idx]) shadows[idx].visible = false;
      if (auras[idx]) auras[idx].visible = false;
      if (rocketMeshes[idx]) rocketMeshes[idx].visible = false;
    }
    for (const b of R.racers) {
      const m = riders[b.i],
        h = b.air,
        delta = b.d - s;
      m.visible =
        b.i === 0 ||
        (!b.finished && delta > -1.05 && delta < (reduced ? 88 : 140));
      shadows[b.i].visible = m.visible;
      auras[b.i].visible = false;
      if (!m.visible) continue;
      const vehId = riderVehs[b.i];
      const grounded = isGroundedVehicle(vehId);
      const bank =
        (b.steer * (grounded ? 0.09 : 0.23)) + (b.i ? 0 : roll * (grounded ? 0.22 : 0.5));
      put(
        m,
        b.d,
        b.x,
        grounded
          ? h - b.land * 0.06
          : h + 0.13 + 0.04 * Math.sin(t * 8 + b.i) - b.land * 0.105,
      );
      m.rotateZ(-bank + b.impact * Math.sin(t * 47) * 0.12);
      m.rotateY(-b.steer * (b.drift ? 0.44 : 0.15));
      m.rotateX(
        (grounded ? 0 : 0.039 * Math.sin(t * 6 + b.i)) +
          0.09 * (b.jump ? b.jump - 0.85 : 0),
      );
      animateRider(m, t, {
        speed: b.v,
        steer: b.steer,
        drift: b.drift,
        air: h,
        turbo: b.turbo,
        slow: b.slow,
        impact: b.impact,
        hero: false,
        detail: delta < 52,
      });
      const stretch = 1 - 0.085 * h;
      if (vehId >= 8) {
        shadows[b.i].scale.set(stretch * 0.62, 1, stretch * 0.92);
      } else {
        shadows[b.i].scale.set(
          stretch * (0.93 + 0.055 * Math.cos(flapPhase(m) * 2)),
          1,
          stretch,
        );
      }
      (shadows[b.i].material as T.MeshBasicMaterial).opacity = 0.38 - 0.053 * h;
      put(shadows[b.i], b.d - 0.23, b.x + 0.22, 0.064);
      shadows[b.i].rotateY(-b.steer * (b.drift ? 0.44 : 0.15));
      const aura = auras[b.i];
      aura.visible = m.visible && !!(b.shield || b.slow || b.magnet);
      aura.position.copy(m.position).y += 1;
      if (aura.visible) {
        const u = (aura.material as T.ShaderMaterial).uniforms;
        u.tint.value.set(b.slow ? 0xbb77ff : b.magnet ? 0xffc93e : 0x42efff).convertLinearToSRGB();
        u.pulse.value = t * 6;
      }
    }
    const tierNow = effectiveTier();
    const far = tierNow === 0 ? 131 : tierNow >= 2 ? 275 : 238;
    chunks.forEach((g, i) => (g.visible = R.wrap(i * 80 - s + 91) < far + 91));
    islands.forEach((g, i) => (g.visible = R.wrap(i * 80 - s + 80) < far + 80));
    ripples.visible = p > waterStart - 100 && p < waterEnd + 10;
    if (ripples.visible) {
      for (let j = 0; j < 36; j++) {
        let d =
          waterStart +
          R.wrap(Math.max(0, Math.floor((p - waterStart) / 3)) * 3 + j * 3);
        const r = (t + j * 0.31) % 1;
        put(wave, d, Math.sin(j * 157) * 5, 0.038);
        wave.rotateX(Math.PI / 2);
        wave.scale.setScalar(d < waterEnd ? 0.18 + r * 0.64 : 0);
        wave.updateMatrix();
        ripples.setMatrixAt(j, wave.matrix);
      }
      ripples.instanceMatrix.needsUpdate = true;
      ripples.frustumCulled = false;
    }
    fans.forEach((f, i) => {
      f.visible = p > tunnelStart - far && p < tunnelStart + 6;
      if (!f.visible) return;
      put(f, tunnelStart - 3, (i ? 1 : -1) * 12, 4);
      f.rotateZ(t * 2.7);
    });
    presentRow.count = 0;
    data.gifts.forEach((dist, row) => {
      if (R.wrap(dist - s) > (reduced ? 94 : 126)) return;
      for (let i = 0; i < 5; i++) {
        const n = row * 5 + i;
        put(
          giftTransform,
          dist,
          (i - 2) * 2.95,
          0.91 + Math.sin(t * 4.8 + n) * 0.15,
        );
        giftTransform.rotateY(t * 2.7 + n * 0.29);
        giftTransform.updateMatrix();
        presentRow.setMatrixAt(presentRow.count++, giftTransform.matrix);
      }
    });
    if (presentRow.count) presentRow.instanceMatrix.needsUpdate = true;
    // Coins ahead of the player (collected ones hidden on the exact lap ahead).
    coinMesh.count = 0;
    {
      const lapNow = Math.floor(a.d / data.length);
      R.coins.forEach((coin, ci) => {
        if (coinMesh.count >= 64) return;
        const ahead = R.wrap(coin.s - p);
        if (ahead > 150) return;
        const lapOf = coin.s >= p ? lapNow : lapNow + 1;
        if (lapOf >= data.laps) return;
        if (R.collectedCoins.has(lapOf + ":" + ci)) return;
        put(giftTransform, coin.s, coin.x, 0.95 + Math.sin(t * 5 + ci) * 0.12);
        giftTransform.rotateY(t * 4 + ci);
        giftTransform.scale.setScalar(a.magnet > 0 && ahead < 26 ? 1.35 : 1);
        giftTransform.updateMatrix();
        coinMesh.setMatrixAt(coinMesh.count++, giftTransform.matrix);
      });
      giftTransform.scale.setScalar(1);
      if (coinMesh.count) coinMesh.instanceMatrix.needsUpdate = true;
    }
    // Rockets in flight (in boss mode flies straight toward dragon).
    R.racers.forEach((b, i) => {
      const mesh = rocketMeshes[i];
      if (!mesh) return;
      mesh.visible = b.rocket > 0 && R.state === "race";
      if (!mesh.visible) return;
      const flown = (0.85 - b.rocket) / 0.85;
      if (R.gameMode === "boss" && boss.active) {
        const rd = b.d + (boss.d - b.d) * Math.min(1, flown * 1.15);
        const rx = b.x + (boss.x - b.x) * Math.min(1, flown * 1.15);
        const ry = 1.35 + flown * 2.9;
        put(mesh, rd, rx, ry);
      } else {
        put(mesh, b.d + 3 + flown * 46, b.x, 1.35);
      }
      mesh.scale.setScalar(1 + flown * 0.45);
    });
    drawHazards(a.d, R.timer);
    drawBoss(t, a.d);
    // Animasi landmark khas tiap map + shortcut turbo rings!
    for (let i = 0; i < shortcutRings.length; i++) {
      shortcutRings[i].rotation.z = t * 2.8 + i;
      shortcutRings[i].scale.setScalar(0.96 + 0.08 * Math.sin(t * 7 + i));
    }
    if (mapTrain) {
      const trainS = 54 + ((t * 22) % 240);
      put(mapTrain, trainS, mapTrainSide, course === 0 ? 3.1 : 2.4);
    }
    for (const bl of balloons3D) {
      bl.grp.position.y = bl.baseY + Math.sin(t * 1.15 + bl.phase) * 2.4;
      bl.grp.rotation.y = t * 0.2 + bl.phase;
    }
    for (const sb of neonScanBars) {
      sb.mesh.position.y = sb.baseY + Math.sin(t * 3.8 + sb.phase) * 2.2;
    }
    if (auroraRibbon) {
      auroraRibbon.rotation.z = Math.sin(t * 0.4) * 0.08;
    }
    if (moonLakeMesh) {
      (moonLakeMesh.material as T.ShaderMaterial).uniforms.uTime.value = t;
    }
    paintWater(t);
    fish(t, p);
    cam.clearViewOffset();
    const cut = Math.abs(s - prev) > 23 || s < prev || prev === -10;
    prev = s;
    const rate = cut ? 1 : dt;
    const bend = tangent(s + 25).dot(tangent(s).cross(up));
    const bank =
      T.MathUtils.clamp(bend * 0.72 + a.steer * 0.115, -0.34, 0.34) *
      Math.min(1, a.v / 160);
    roll = smooth(roll, bank, 5.9, rate);
    camX = smooth(camX, a.x * 0.89, 11, rate);
    heading = smooth(heading, a.steer, 8.5, rate);
    zoom = smooth(
      zoom,
      62 +
        8 * Math.min(1, a.v / 213) +
        (a.turbo ? 6.8 : a.slip > 0.7 ? 2.4 : 0) -
        (a.slow ? 2.5 : 0),
      7.8,
      rate,
    );
    cam.fov = zoom;
    cam.updateProjectionMatrix();
    const lift = a.air;
    const back = 6 + 0.68 * Math.min(1, a.v / 165) + (a.turbo ? 0.24 : 0);
    const shake = Math.max(a.impact, a.hitFlash * 1.15) * 0.12;
    const target = point(
      s - back,
      camX + shake * Math.sin(t * 69),
      2.7 + lift * 0.87 + a.v * 0.0037,
    );
    const center = point(s);
    target.y = Math.max(target.y, center.y + 2.58 + lift * 0.94);
    target.y += shake * Math.cos(t * 57) - a.land * 0.17;
    cam.position.copy(target);
    const aim = point(s + 9, a.x * 0.73 + heading * 0.71, 1.15 + lift * 0.63);
    cam.lookAt(aim);
    cam.rotateZ(-roll);
    cam.updateMatrixWorld();
    const tier = effectiveTier();
    lastActiveParticles = fx(t, a, tier, cam.quaternion) || 0;
    const dir = aim.sub(target).normalize();
    paintSky(cam.aspect, Math.atan2(dir.z, dir.x), roll, dir.y + 0.145);
    gardenArt.render(
      cam,
      t,
      tier === 0 ? 48 : tier === 1 ? 92 : 132,
    );
    renderer.render(scene, cam);
  }
  const wingAngle = () => flapPhase(R.state === "menu" ? hero : riders[0]);

  return {
    build,
    point,
    draw,
    wingAngle,
    swap,
    forceSwap: () => {
      currentPilot = -999;
      swap();
    },
  };
}
