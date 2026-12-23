import { gardens, shadowMap } from "./garden";
import { createHazards } from "./hazardArt";
import { makeRider, animateRider, flapPhase, type Skin } from "./characters";
import { panorama, road, tunnelSkin, banner, koi } from "./trackArt";
import { effects } from "./effects";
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
const cam = new T.PerspectiveCamera(62, 1, 0.08, 650);
export const qualities = ["HEMAT", "HD", "ULTRA"] as const;
export type Quality = (typeof qualities)[number];
export let quality: Quality = "HD";
export let pilot = 0;
try {
  if (qualities.includes(localStorage.soraQuality as Quality))
    quality = localStorage.soraQuality as Quality;
  const id = Number(localStorage.soraPilot);
  if (Number.isInteger(id) && id >= 0 && id < 6) pilot = id;
} catch {}
// Mabar: explicit pilot per slot (remote humans + leftover AI). null = default.
export const slotPilots: (number | null)[] = [null, null, null, null, null, null];
export const slotSkins: (Skin | null)[] = [null, null, null, null, null, null];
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
  if (slotPilots[slot] !== null) return slotPilots[slot]!;
  return slot === 0 ? pilot : slot === pilot ? 0 : slot;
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
  active?.swap();
  try {
    localStorage.soraQuality = quality;
  } catch {}
}
export function dimensions(mode: Quality) {
  const w = innerWidth,
    h = innerHeight,
    mobile = matchMedia("(pointer:coarse)").matches;
  const short = Math.min(w, h);
  const base =
    mode === "HEMAT"
      ? Math.max((mobile ? 540 : 720) / short, Math.min(devicePixelRatio, 1.5), 1.15)
      : mode === "HD"
        ? Math.max(
            (mobile ? 900 : 1080) / short,
            Math.min(devicePixelRatio, mobile ? 2 : 2),
            1.3,
          )
        : Math.max(
            (mobile ? 1080 : 1440) / short,
            Math.min(devicePixelRatio, 3),
            1.5,
          );
  const maxPixels =
    mode === "HEMAT"
      ? 1440000
      : mode === "HD"
        ? mobile
          ? 3686400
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
export const draw = (t: number, dt: number) => active.draw(t, dt);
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
    { fog: 0x1a1440, sky: 0x8f7bff, ground: 0x140f33, sun: 0xff7ae0 },
    { fog: 0xdcefff, sky: 0xffffff, ground: 0x9fc4e0, sun: 0xfff2d8 },
  ][course] ?? { fog: 0xffdebc, sky: 0xfff8ec, ground: 0xa691b8, sun: 0xffedd8 };
  scene.fog = new T.FogExp2(theme.fog, course === 2 ? 0.0042 : 0.0055);
  for (const s of [scene, title]) {
    s.add(new T.HemisphereLight(theme.sky, theme.ground, course === 2 ? 1.35 : 1.77));
    const sun = new T.DirectionalLight(theme.sun, course === 2 ? 1.5 : 2.01);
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
      color: 0xc2ffff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.6,
    }),
    36,
  );
  scene.add(ripples);
  const wave = new T.Object3D();
  const riders: T.Group[] = [],
    shadows: T.Mesh[] = [],
    auras: T.Mesh[] = [],
    fans: T.Group[] = [];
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
  for (let i = 0; i < 6; i++) {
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
  let reduced = false;
  let hero: T.Group,
    birdTemplate: T.Group,
    currentPilot = -1;
  const lineup = new Map<string, T.Group>();
  function cached(
    index: number,
    role: "menu" | "player" | "rival",
    skin: Skin = { char: -1, veh: -1 },
  ) {
    const key = role + index + ":" + skin.char + "," + skin.veh;
    if (!lineup.has(key))
      lineup.set(
        key,
        makeRider(birdTemplate, index, role === "menu", role !== "rival", skin),
      );
    return lineup.get(key)!;
  }
  function swap() {
    if (!birdTemplate) return;
    if (currentPilot === pilot && reduced === (quality === "HEMAT")) return;
    reduced = quality === "HEMAT";
    for (const lamps of rails) lamps.geometry = reduced ? lampSimple : lampHD;
    if (hero) title.remove(hero);
    for (const old of riders) scene.remove(old);
    currentPilot = pilot;
    hero = cached(pilot, "menu", mySkin);
    title.add(hero);
    for (const a of R.racers) {
      const m = cached(
        pilotFor(a.i),
        a.i === 0 && !reduced ? "player" : "rival",
        a.i === 0 ? mySkin : (slotSkins[a.i] ?? { char: -1, veh: [14, 15, 9, 16, 17][a.i - 1] ?? -1 }),
      );
      riders[a.i] = m;
      scene.add(m);
    }
  }
  async function build() {
    const [bird, gate, tree, bridge, gift, pad] = await Promise.all(
      ["ReyCrane", "Torii", "Sakura", "Bridge8m", "Gift", "Boost"].map(model),
    );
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

    for (const part of bridge.children)
      if (part instanceof T.Mesh && /Lamp|Gold/.test(part.name)) {
        part.geometry = lampHD;
        part.scale.multiplyScalar(0.53);
      }
    const lantern = bridge.clone();
    for (let m of lantern.children)
      if (m.name.startsWith("Lamp") && m instanceof T.Mesh) {
        m.material = m.material.clone();
        m.material.color.setHex(0xffefcf);
      }
    for (const g of [bridge, lantern]) {
      for (const post of [...g.children])
        if (post.name.startsWith("Post")) {
          mesh(
            cylinder,
            ink,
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
            gold,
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
        if (o instanceof T.Mesh && /Crown|Bloom/.test(o.name)) {
          o.material = o.material.clone();
          o.geometry = leaflet;
          o.scale.multiplyScalar(0.43);
          o.material.color.setHex(
            [
              [
                [0xf56a96, 0xde2a18, 0xff2fd6, 0xeaf6ff][course] ?? 0xf56a96,
                [0xffa4b8, 0xff7c14, 0x00e5ff, 0xbfe6ff][course] ?? 0xffa4b8,
                [0xffc7c3, 0xffbd27, 0x7b2ff7, 0xffffff][course] ?? 0xffc7c3,
              ],
              [0xd85489, 0xf982aa, 0xffc4c6],
              [0x146672, 0x228881, 0x58ab88],
            ][i][o.name == "Crown" ? 2 : Math.round(o.position.y * 5) % 2],
          );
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
            mesh(cliff, 0x373956, group, 0, 0, 0, 5, 12, 6),
            s,
            x,
            -6,
          );
          base.rotation.z += 0.13 * side;
          put(mesh(leaflet, 0x1b5762, group, 0, 0, 0, 5.6, 1, 6.6), s, x, -0.3);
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
                [0x234355, 0x206d70, 0x51a188][j % 3],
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
          put(mesh(ring, 0xee382a, group, 0, 0, 0), s).scale.setScalar(1.405);
        }
        if (s >= waterStart && s < waterEnd) {
          for (let k = 0; k < 2; k++) {
            let x = side * (1.4 + ((s + k * 76) % 50) * 0.1);
            put(
              mesh(leaflet, 0x208075, group, 0, 0, 0, 0.68, 0.054, 0.74),
              s + k,
              x,
              0.06,
            );
            put(
              mesh(leaflet, 0xffcf41, group, 0, 0, 0, 0.14, 0.21, 0.14),
              s + k,
              x,
              0.18,
            );
            for (let petal = 0; petal < 6; petal++) {
              const angle = (petal * Math.PI) / 3;
              put(
                mesh(
                  leaflet,
                  petal % 2 ? 0xff92bd : 0xffd5e0,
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
            mesh(box, ink, group, 0, 0, 0, 3.8, 1.48, 0.16),
            s,
            -sign * 8.95,
            2.25,
          );
          for (let k = -1; k <= 1; k++)
            for (let a of [-1, 1])
              put(
                mesh(box, gold, group, 0, 0, 0, 0.91, 0.29, 0.12),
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
          k % 2 ? 0x323d59 : 0x263552,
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
          k % 2 ? 0x1d6267 : 0x318683,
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
      mesh(cliff, 0x283456, island, 0, -12, 0, 12, 25, 12);
      mesh(leaflet, 0x417e72, island, 0, 0, 0, 14, 2, 14);
      if (s % 240 !== 120) {
        for (let j = 0; j < 5; j++) {
          const w = 10 - j * 1.1,
            y = 4.2 * j + 2.7;
          mesh(box, 0xb12b28, island, 0, y, 0, w, 3.8, w);
          for (const sign of [-1, 1]) {
            for (let k = -2; k <= 2; k++) {
              mesh(
                lampBox,
                0xffc077,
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
                0xffc077,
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
                ink,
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
                ink,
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
          mesh(box, 0xff713b, island, 0, y + 1.07, 0, w * 1.48, 0.21, w * 1.48);
          mesh(roof, ink, island, 0, y + 2.46, 0, w * 1.18, 2.57, w * 1.18);
        }
        mesh(peak, 0x171933, island, 0, 24, 0, 0.62, 6, 0.62);
        mesh(ball, gold, island, 0, 26, 0, 0.33, 0.41, 0.33);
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
            (j + i) % 2 ? ink : 0xfff3d9,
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
    decor.add(put(gate, 12));
    await document.fonts.load('142px "Racing Sans One"');
    scene.add(put(banner(), 11.4, 0, 5.53));
    for (let side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = side * (4.15 + 1.05 * i);
        put(
          mesh(cylinder, ink, decor, 0, 0, 0, 0.024, 0.52, 0.024),
          12,
          x,
          4.71,
        );
        put(
          mesh(cylinder, red, decor, 0, 0, 0, 0.247, 0.68, 0.247),
          12,
          x,
          4.21,
        );
        for (let k of [-1, 1])
          put(
            mesh(cylinder, ink, decor, 0, 0, 0, 0.21, 0.115, 0.21),
            12,
            x,
            4.21 + k * 0.36,
          );
        put(
          mesh(cylinder, gold, decor, 0, 0, 0, 0.25, 0.135, 0.25),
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
      mesh(ring, ink, fan, 0, 0, 0, 0.54, 0.54, 0.54);
      scene.add(put(fan, tunnelStart - 3, a * 12, 4));
      fans.push(fan);
      mesh(ball, gold, fan, 0, 0, 0.2, 0.77, 0.77, 0.33);
      mesh(ring, gold, fan, 0, 0, 0.17, 0.51, 0.51, 0.23);
      for (let i = 0; i < 4; i++)
        mesh(box, i % 2 ? red : 0xba2631, fan, 0, 0, 0, 7, 0.71, 0.22).rotateZ(
          (i * Math.PI) / 4,
        );
    }
    [red, 0xff9230, gold, 0x49dd98, 0x4daaff, 0x915cfc].forEach((col, i) => {
      const arc = new T.Mesh(
        new T.TorusGeometry(12 + i * 0.68, 0.36, 6, 48, Math.PI),
        new T.MeshBasicMaterial({ color: col }),
      );
      scene.add(put(arc, data.jump + 42));
    });
    batch(decor);
    gardenArt.bake();
    const shieldBubble = new T.SphereGeometry(1, 30, 18);
    const shade = shadowMap(),
      silhouette = new T.PlaneGeometry(5.85, 3.8).rotateX(-Math.PI / 2);
    for (const a of R.racers) {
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
      cam.fov = 39;
      cam.position
        .set(-4.85, 2.77, -6.26)
        .multiplyScalar(Math.max(1, 1.79 / cam.aspect));
      cam.lookAt(0, 1.42, 0);
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        -innerWidth * 0.188,
        innerHeight * 0.072,
        innerWidth,
        innerHeight,
      );
      hero.position.y = Math.sin(t * 2.2) * 0.1;
      hero.rotation.set(
        -0.06 + 0.04 * Math.sin(t * 2.2),
        0.08 * Math.sin(t * 0.89),
        0.28 + 0.07 * Math.sin(t * 1.6),
      );
      animateRider(hero, t, {
        speed: 155,
        steer: 0,
        drift: 0,
        air: 3,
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
      const bank = b.steer * 0.23 + (b.i ? 0 : roll * 0.5);
      put(
        m,
        b.d,
        b.x,
        h + 0.13 + 0.04 * Math.sin(t * 8 + b.i) - b.land * 0.105,
      );
      m.rotateZ(-bank + b.impact * Math.sin(t * 47) * 0.12);
      m.rotateY(-b.steer * (b.drift ? 0.44 : 0.15));
      m.rotateX(
        0.039 * Math.sin(t * 6 + b.i) + 0.09 * (b.jump ? b.jump - 0.85 : 0),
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
      shadows[b.i].scale.set(
        stretch * (0.93 + 0.055 * Math.cos(flapPhase(m) * 2)),
        1,
        stretch,
      );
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
    const far = reduced ? 131 : quality === "ULTRA" ? 275 : 238;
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
    // Coins ahead of the player (collected ones hidden this lap).
    coinMesh.count = 0;
    {
      const lapNow = Math.floor(a.d / data.length);
      R.coins.forEach((coin, ci) => {
        if (coinMesh.count >= 64) return;
        const ahead = R.wrap(coin.s - p);
        if (ahead > 150) return;
        const lapOf = ahead < data.length / 2 ? lapNow : lapNow - 1;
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
    // Rockets in flight.
    R.racers.forEach((b, i) => {
      const mesh = rocketMeshes[i];
      mesh.visible = b.rocket > 0 && R.state === "race";
      if (!mesh.visible) return;
      const flown = (0.85 - b.rocket) / 0.85;
      put(mesh, b.d + 3 + flown * 46, b.x, 1.35);
      mesh.scale.setScalar(1 + flown * 0.4);
    });
    drawHazards(a.d, R.timer);
    paintWater(t);
    fish(t, p);
    fx(t, a, reduced);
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
      62 + 8 * Math.min(1, a.v / 213) + (a.turbo ? 4 : 0),
      7,
      rate,
    );
    cam.fov = zoom;
    cam.updateProjectionMatrix();
    const lift = a.air;
    const back = 6 + 0.68 * Math.min(1, a.v / 165) + (a.turbo ? 0.15 : 0);
    const shake = a.impact * 0.096;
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
    const dir = aim.sub(target).normalize();
    paintSky(cam.aspect, Math.atan2(dir.z, dir.x), roll, dir.y + 0.145);
    gardenArt.render(
      cam,
      t,
      quality === "HEMAT" ? 45 : quality === "HD" ? 89 : 125,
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
