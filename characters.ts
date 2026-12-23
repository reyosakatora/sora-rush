import * as T from "three";

export type Pose = {
  speed: number;
  steer: number;
  drift: number;
  air: number;
  turbo: number;
  slow: number;
  hero: boolean;
  detail: boolean;
  impact?: number;
};

const { sin, cos, PI, abs } = Math;
const { clamp, smoothstep } = T.MathUtils;
const ink = 0x182039,
  shadow = 0x10162e,
  gold = 0xffb435,
  lemon = 0xffdf77;
const ivory = 0xfff6e5,
  pearl = 0xeaded6,
  red = 0xf12828;
export const riderNames = ["REY", "AOI", "REN", "TAIYO", "HARU", "YUME"];
export const riderColors = [
  "#ff4838",
  "#21e6e3",
  "#bf84fc",
  "#ffb142",
  "#5ede77",
  "#ff89bc",
];
// Jacket, shaded lapel, helmet lacquer, crane plumage and wing tips
const teams = [
  [red, 0x9e172c, 0x243050, ivory, ink],
  [0x00bcc3, 0x066184, 0x183861, 0xcef8f6, 0x18446c],
  [0x9a52ee, 0x653691, 0x392859, 0xedd9ff, 0x502e68],
  [0xffb31b, 0xbe4a20, 0x523139, 0xffe6af, 0x512d35],
  [0x50c46a, 0x137257, 0x173b40, 0xd7fada, 0x184c46],
  [0xfa5285, 0xa42960, 0x5d2852, 0xffdee4, 0x6a2d4d],
];
// Skins: character (jacket/helmet) and vehicle/crane (plumage) palettes.
export const charSkins = [
  { name: "KLASIK", coat: 0xf12828, shade: 0x9e172c, helmet: 0x243050, accent: 0xffb435, css: "#f12828" },
  { name: "NEON", coat: 0x00e5ff, shade: 0x0077ff, helmet: 0x12002e, accent: 0xff2fd6, css: "#00e5ff" },
  { name: "EMAS", coat: 0xffb300, shade: 0xb26a00, helmet: 0x3a2400, accent: 0xfff3b0, css: "#ffb300" },
  { name: "SAKURA", coat: 0xff7bac, shade: 0xc2437e, helmet: 0x5d2852, accent: 0xffe3ee, css: "#ff7bac" },
  { name: "HUTAN", coat: 0x2fbf71, shade: 0x137257, helmet: 0x0c2e24, accent: 0xd7ff7a, css: "#2fbf71" },
  { name: "GALAKSI", coat: 0x7b2ff7, shade: 0x3d1470, helmet: 0x0d0221, accent: 0x7fe7ff, css: "#7b2ff7" },
  { name: "SALJU", coat: 0xeaf6ff, shade: 0x8fc7e8, helmet: 0x1d4e6e, accent: 0xff5a5a, css: "#bfe6ff" },
  { name: "HITAM", coat: 0x23232e, shade: 0x0c0c12, helmet: 0x000000, accent: 0xffd23e, css: "#3a3a48" },
  { name: "ROBOT", coat: 0x9aa3b8, shade: 0x59637a, helmet: 0xc9d2e8, accent: 0x21e6e3, css: "#9aa3b8" },
  { name: "NINJA", coat: 0x1c1c28, shade: 0x0c0c12, helmet: 0x1c1c28, accent: 0xf12828, css: "#23232e" },
  { name: "ASTRONOT", coat: 0xffffff, shade: 0xc9d2e8, helmet: 0xffd23e, accent: 0xf12828, css: "#ffffff" },
  { name: "BAJAK LAUT", coat: 0x7a2a1e, shade: 0x4a1a12, helmet: 0x182039, accent: 0xffd23e, css: "#7a2a1e" },
  { name: "PENYIHIR", coat: 0x3d1470, shade: 0x24104a, helmet: 0x3d1470, accent: 0xffd23e, css: "#5b2ea6" },
  { name: "SAMURAI", coat: 0x8c1d2f, shade: 0x5c1220, helmet: 0x8c1d2f, accent: 0xffd23e, css: "#a4233a" },
];
export const vehSkins = [
  { name: "BANGAU PUTIH", body: ivory, tip: ink, css: "#fff6e5" },
  { name: "NEON PINK", body: 0xffd6f2, tip: 0xff2fd6, css: "#ff2fd6" },
  { name: "EMAS", body: 0xffe9a8, tip: 0xb26a00, css: "#ffb300" },
  { name: "MINT", body: 0xd8ffe9, tip: 0x0e7a5f, css: "#2fbf71" },
  { name: "GALAKSI", body: 0xe2d4ff, tip: 0x3d1470, css: "#7b2ff7" },
  { name: "ES BIRU", body: 0xeaf6ff, tip: 0x1d6fb8, css: "#54b9ff" },
  { name: "API", body: 0xffe0c2, tip: 0xd63c14, css: "#ff6a2a" },
  { name: "BAYANGAN", body: 0x9aa3b8, tip: 0x0c0c12, css: "#59637a" },
  { name: "NAGA API", body: 0x9be15d, tip: 0xd63c14, css: "#57b93c" },
  { name: "ROKET", body: 0xf2f5ff, tip: 0xd63c14, css: "#e8ecff" },
  { name: "BALON UDARA", body: 0xffd6e8, tip: 0xc2437e, css: "#ff7bac" },
  { name: "PESAWAT KERTAS", body: 0xffffff, tip: 0x54b9ff, css: "#ffffff" },
  { name: "KURA TERBANG", body: 0xbfe8c9, tip: 0x0e7a5f, css: "#2fbf71" },
  { name: "MOBIL TERBANG", body: 0xffd23e, tip: 0x182039, css: "#ffd23e" },
  { name: "DINO", body: 0x8fd14f, tip: 0x2e7d32, css: "#57b93c" },
  { name: "AYAM", body: 0xffffff, tip: 0xf12828, css: "#fff6e5" },
  { name: "UNICORN", body: 0xffe3f2, tip: 0xff2fd6, css: "#ffb3e2" },
  { name: "KOI", body: 0xff8c42, tip: 0xffffff, css: "#ff8c42" },
];
export type Skin = { char: number; veh: number };
// Tekstur detail halus (serat + bintik) biar permukaan tidak polos burik.
const detailTex = (() => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 225 + Math.floor(Math.random() * 30);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  g.strokeStyle = "rgba(0,0,0,0.05)";
  for (let i = 0; i < 256; i += 6) { g.beginPath(); g.moveTo(0, i); g.lineTo(256, i + 14); g.stroke(); }
  const tex = new T.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(3, 3);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
})();
const cube = new T.BoxGeometry();
const smooth = new T.SphereGeometry(0.5, 28, 20);
const coin = new T.CylinderGeometry(0.5, 0.5, 1, 28).rotateX(PI / 2);
const hat = new T.ConeGeometry(0.5, 1, 32);
const diamond = new T.OctahedronGeometry(0.5);
const vane = new T.ConeGeometry(0.5, 1, 5);
const moon = new T.TorusGeometry(0.366, 0.097, 5, 21, PI * 1.1).rotateZ(
  0.95 * PI,
);
const brim = new T.TorusGeometry(0.462, 0.037, 5, 34).rotateX(PI * 0.5);
const trim = new T.TorusGeometry(0.46, 0.036, 4, 22);
// GLB ellipsoids were authored as individual triangles. Weld the shared
// positions, keeping their silhouette, and restore smooth radial normals.
const smoothed = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
function smoothSource(geo: T.BufferGeometry) {
  const cached = smoothed.get(geo);
  if (cached) return cached;
  const p = geo.getAttribute("position"),
    verts: number[] = [],
    tri: number[] = [];
  const norm: number[] = [],
    points = new Map<string, number>(),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = [v.x, v.y, v.z].map((x) => Math.round(x * 1e4)).join(",");
    if (!points.has(key)) {
      points.set(key, verts.length / 3);
      verts.push(v.x, v.y, v.z);
      v.normalize();
      norm.push(v.x, v.y, v.z);
    }
    tri.push(points.get(key)!);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
  g.setIndex(tri);
  smoothed.set(geo, g);
  return g;
}
const ellipse = new T.SphereGeometry(0.5, 18, 13);
const small = new T.SphereGeometry(0.5, 12, 9);
const spike = new T.ConeGeometry(0.5, 1, 14);
const rod = new T.CylinderGeometry(0.5, 0.5, 1, 14);

type Joint = T.Bone;
type Vec = [number, number, number];
type Side = {
  sign: number;
  wing: Joint;
  wrist: Joint;
  leg: Joint;
  knee: Joint;
  ankle: Joint;
};
type Rig = {
  index: number;
  root: Joint;
  pilot: Joint;
  helmet: Joint;
  neck: Joint;
  eyes: Joint;
  gaze: Joint;
  crests: Joint[];
  tail: Joint;
  sides: Side[];
  scarf: Joint[];
  phase: number;
  lastTime: number;
  lean: number;
  boost: number;
  speed: number;
  crouch: number;
  kick: number;
  lastSpeed: number;
  vehicleAnim?: (t: number, run: number, phase: number) => void;
  seatY: number;
};
const rigs = new WeakMap<T.Group, Rig>();

/**
 * Rig the supplied GLB in its rest pose. Each component shares a vertex-colour
 * palette and one skeleton, including the inverted outlines. Flex at the wrists
 * is weighted across the shoulder feathers to hide the seam during a downstroke.
 */
// Wahana kendaraan baru: tempelan prosedural di atas bangau (naga, roket,
// balon, pesawat kertas, kura, mobil terbang). Kepala ke -z, ekor +z.
function addVehicle(model: T.Group, veh: number): ((t: number, run: number, phase: number) => void) | undefined {
  const mat = (c: number) => new T.MeshToonMaterial({ color: c, map: detailTex });
  const vehGroup = new T.Group();
  // Geser kendaraan ke depan supaya kepala/leher tidak menutupi penunggang.
  vehGroup.position.z = ({ 8: -0.16, 14: -0.1, 15: -0.34, 16: -0.3, 17: -0.18 } as Record<number, number>)[veh] ?? 0;
  model.add(vehGroup);
  const add = (geo: T.BufferGeometry, c: number, x: number, y: number, z: number,
    rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new T.Mesh(geo, mat(c));
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
    vehGroup.add(m); return m;
  };
  const sph = new T.SphereGeometry(0.5, 26, 18);
  const cone = new T.ConeGeometry(0.5, 1, 20);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 20);
  const box = new T.BoxGeometry(1, 1, 1);
  const grp = (x: number, y: number, z: number) => {
    const g = new T.Group(); g.position.set(x, y, z); vehGroup.add(g); return g;
  };
  const addG = (g: T.Group, geo: T.BufferGeometry, c: number, x: number, y: number, z: number,
    rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new T.Mesh(geo, mat(c));
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
    g.add(m); return m;
  };
  if (veh === 8) { // NAGA API
    add(sph, 0x57b93c, 0, 0.95, 0.2, 0, 0, 0, 1.35, 1.2, 2.7); // badan naga
    add(sph, 0xf2e6b8, 0, 0.74, -0.05, 0, 0, 0, 0.95, 0.9, 2.1); // perut
    add(cyl, 0x57b93c, 0, 1.45, -0.95, 0.7, 0, 0, 0.72, 1.15, 0.72); // leher
    add(sph, 0x57b93c, 0, 1.92, -1.25, 0, 0, 0, 0.85, 0.78, 1.0); // kepala
    add(box, 0x3d9142, 0, 1.78, -1.78, 0.1, 0, 0, 0.62, 0.42, 0.75); // moncong
    add(box, 0x2e7d32, 0, 1.52, -1.7, 0.25, 0, 0, 0.55, 0.2, 0.7); // rahang
    for (let i = 0; i < 4; i++)
      add(cone, 0xffffff, -0.21 + i * 0.14, 1.52, -2.02, Math.PI, 0, 0, 0.1, 0.28, 0.1); // gigi
    for (const side of [-1, 1]) {
      add(sph, 0x182039, side * 0.15, 1.94, -2.12, 0, 0, 0, 0.13, 0.13, 0.13); // lubang hidung
      add(cyl, 0xffd23e, side * 0.48, 1.72, -1.85, 1.2, 0, side * 0.9, 0.05, 0.95, 0.05); // kumis emas
      for (const z of [-0.55, 0.72]) {
        add(cyl, 0x3d9142, side * 0.62, 0.42, z, 0, 0, side * 0.2, 0.34, 0.85, 0.34); // kaki
        for (let cI = -1; cI <= 1; cI++)
          add(cone, 0xffffff, side * 0.7 + cI * 0.14, 0.08, z - 0.32, -Math.PI / 2.3, 0, 0, 0.1, 0.32, 0.1); // cakar
      }
    }
    for (let i = 0; i < 5; i++)
      add(cone, 0xd63c14, 0, 2.28 - i * 0.24, -1.02 + i * 0.26, 0.55, 0, 0, 0.14, 0.55 - i * 0.06, 0.3); // surai api leher
    for (const side of [-1, 1]) {
      add(cone, 0xff9b27, side * 0.46, 2.05, -1.05, 0.3, 0, side * -0.85, 0.34, 0.62, 0.1); // sirip telinga
      add(sph, 0xffffff, side * 0.4, 2.02, -1.52, 0, 0, 0, 0.26, 0.26, 0.26); // mata besar
      add(sph, 0x182039, side * 0.45, 2.02, -1.66, 0, 0, 0, 0.13, 0.16, 0.11);
    }
    for (let i = 0; i < 4; i++)
      add(sph, 0x57b93c, 0, 0.92 + i * 0.07, 1.45 + i * 0.42, 0, 0, 0, 0.95 - i * 0.18, 0.85 - i * 0.15, 0.95); // ekor bersegmen
    for (const side of [-1, 1]) {
      add(cone, 0xffd23e, side * 0.22, 2.15, -0.78, -0.7, 0, side * -0.35, 0.16, 0.55, 0.16); // tanduk
      add(box, 0xd63c14, side * 1.05, 1.55, 0.25, 0, side * 0.5, side * 0.55, 1.5, 0.06, 0.85); // sayap membran
      add(sph, 0xffffff, side * 0.16, 1.98, -1.02, 0, 0, 0, 0.16, 0.16, 0.16);
    }
    for (let i = 0; i < 5; i++)
      add(cone, 0xd63c14, 0, 1.52 - i * 0.05, -0.35 + i * 0.3, 0.35, 0, 0, 0.22, 0.5 - i * 0.05, 0.1); // duri punggung
    add(cone, 0xff9b27, 0, 1.05, 1.15, Math.PI / 2.4, 0, 0, 0.7, 0.9, 0.12); // sirip ekor api
  } else if (veh === 9) { // ROKET
    add(cyl, 0xf2f5ff, 0, 0.98, 0.05, Math.PI / 2, 0, 0, 1.05, 2.7, 1.05); // fuselage
    add(sph, 0x54b9ff, 0, 1.32, -0.72, 0, 0, 0, 0.62, 0.5, 0.85); // kokpit kaca
    add(new T.TorusGeometry(0.54, 0.07, 8, 20), 0xd63c14, 0, 0.98, 0.55); // garis badan
    add(cone, 0xff9b27, 0, 0.98, 1.72, Math.PI / 2, 0, 0, 0.62, 1.0, 0.62); // api utama
    add(cone, 0xffd23e, 0, 0.98, 1.62, Math.PI / 2, 0, 0, 0.36, 0.8, 0.36);
    add(cone, 0xd63c14, 0, 1.02, -1.35, -Math.PI / 2, 0, 0, 0.55, 0.95, 0.55); // hidung
    for (const side of [-1, 1]) {
      add(cyl, 0xc9d2e8, side * 0.82, 0.82, 0.35, Math.PI / 2, 0, 0, 0.42, 1.5, 0.42); // booster
      add(cone, 0xff9b27, side * 0.82, 0.82, 1.35, Math.PI / 2, 0, 0, 0.4, 0.85, 0.4); // api
      add(box, 0xd63c14, side * 0.62, 1.35, 0.72, 0, 0, side * 0.5, 0.75, 0.5, 0.07); // sirip
    }
    add(new T.TorusGeometry(0.52, 0.09, 8, 20), 0xffd23e, 0, 1.02, -0.55); // cincin
  } else if (veh === 10) { // BALON UDARA
    add(sph, 0xff5a7a, 0, 3.95, 0.1, 0, 0, 0, 1.9, 2.2, 1.9);
    add(sph, 0xffd23e, 0, 3.95, 0.1, 0, 0, 0, 1.25, 2.24, 1.25);
    add(sph, 0x54b9ff, 0, 3.95, 0.1, 0, 0, 0, 0.62, 2.26, 0.62);
    for (const side of [-1, 1])
      add(cyl, 0x7a4a21, side * 0.42, 2.55, 0.1, 0, 0, side * 0.24, 0.05, 1.7, 0.05); // tali
    add(box, 0x9a6428, 0, 0.62, 0.18, 0, 0, 0, 1.05, 0.55, 1.05); // keranjang
    add(box, 0x7a4a21, 0, 0.92, 0.18, 0, 0, 0, 1.15, 0.12, 1.15);
    add(box, 0x3a3a48, 0, 1.78, 0.66, 0, 0, 0, 0.42, 0.34, 0.42); // burner
    add(cone, 0xff9b27, 0, 2.18, 0.66, 0, 0, 0, 0.4, 0.65, 0.4); // api burner
    add(cone, 0xffd23e, 0, 2.14, 0.66, 0, 0, 0, 0.22, 0.5, 0.22);
  } else if (veh === 11) { // PESAWAT KERTAS
    for (const side of [-1, 1]) {
      add(box, 0xffffff, side * 1.05, 0.95, 0.15, 0, side * -0.42, side * 0.38, 2.3, 0.05, 1.25); // sayap delta
      add(box, 0xdbeafe, side * 0.55, 1.18, 0.55, 0, side * -0.3, side * 0.85, 1.15, 0.05, 0.8);
    }
    add(sph, 0xffffff, 0, 0.88, 0.05, 0, 0, 0, 0.62, 0.55, 2.9); // badan lipatan
    add(box, 0xdbeafe, 0, 1.22, 0.1, 0.06, 0, 0, 0.09, 0.42, 2.2); // punggung lipatan
    add(sph, 0x54b9ff, 0, 1.12, -0.55, 0, 0, 0, 0.4, 0.32, 0.62); // kokpit
    add(cone, 0x54b9ff, 0, 0.95, -1.3, -Math.PI / 2, 0, 0, 0.28, 1.1, 0.28); // moncong
    add(box, 0xff5a7a, 0, 1.35, 0.85, -0.4, 0, 0, 0.06, 0.65, 0.7); // ekor tegak
  } else if (veh === 12) { // KURA TERBANG
    add(sph, 0x0e7a5f, 0, 0.8, 0.12, 0, 0, 0, 1.9, 0.85, 2.3); // tempurung
    add(sph, 0x57b93c, 0, 0.95, 0.12, 0, 0, 0, 1.45, 0.7, 1.8);
    for (const [x, z] of [[-0.4, -0.3], [0.42, 0.1], [-0.35, 0.55], [0.3, -0.65]] as const)
      add(sph, 0xffd23e, x, 1.22, z, 0, 0, 0, 0.34, 0.14, 0.34); // corak
    add(cyl, 0x8fd14f, 0, 0.92, -1.12, 1.1, 0, 0, 0.42, 0.8, 0.42); // leher
    add(sph, 0x8fd14f, 0, 1.08, -1.5, 0, 0, 0, 0.72, 0.66, 0.78); // kepala kura
    add(sph, 0xd8f7b0, 0, 0.92, -1.78, 0, 0, 0, 0.5, 0.36, 0.4); // moncong
    for (const side of [-1, 1]) {
      add(sph, 0xffffff, side * 0.27, 1.24, -1.78, 0, 0, 0, 0.2, 0.2, 0.2);
      add(sph, 0x182039, side * 0.29, 1.24, -1.92, 0, 0, 0, 0.1, 0.1, 0.1);
      add(sph, 0xffb3c9, side * 0.36, 1.02, -1.8, 0, 0, 0, 0.18, 0.12, 0.1); // pipi
    }
    add(cone, 0x57b93c, 0, 0.72, 1.42, Math.PI / 2.2, 0, 0, 0.4, 0.8, 0.4); // ekor
    for (const side of [-1, 1]) {
      add(box, 0x57b93c, side * 1.05, 0.72, -0.35, 0, side * 0.4, side * 0.35, 0.95, 0.09, 0.5); // sirip depan
      add(box, 0x57b93c, side * 0.95, 0.72, 0.75, 0, side * -0.4, side * -0.3, 0.8, 0.09, 0.45);
    }
  } else if (veh === 13) { // MOBIL TERBANG
    add(sph, 0xffd23e, 0, 0.72, 0.05, 0, 0, 0, 1.65, 0.72, 2.7); // bodi
    add(sph, 0x24365f, 0, 1.08, 0.58, 0, 0, 0, 1.15, 0.62, 1.35); // kabin kaca
    add(box, 0x182039, 0, 1.22, 1.25, 0, 0, 0, 1.7, 0.09, 0.42); // spoiler
    for (const side of [-1, 1]) {
      add(box, 0x182039, side * 0.55, 0.98, 1.18, 0, 0, 0, 0.1, 0.45, 0.1);
      add(box, 0xd63c14, side * 1.15, 0.95, 0.55, 0, side * 0.25, side * 0.3, 1.15, 0.07, 0.62); // sayap
      for (const z of [-0.72, 0.82])
        add(new T.TorusGeometry(0.3, 0.13, 8, 16), 0x182039, side * 0.82, 0.42, z, 0, Math.PI / 2, 0); // roda
      add(sph, 0xfff3b0, side * 0.45, 0.78, -1.28, 0, 0, 0, 0.26, 0.2, 0.12); // lampu
      add(cone, 0xff9b27, side * 0.42, 0.5, 1.62, Math.PI / 2, 0, 0, 0.3, 0.8, 0.3); // api knalpot
    }
    add(box, 0x182039, 0, 0.58, -1.34, 0, 0, 0, 0.95, 0.3, 0.12); // grille
    add(box, 0xc9d2e8, 0, 0.34, -1.3, 0, 0, 0, 1.5, 0.16, 0.18); // bumper
  } else if (veh === 14) { // DINO T-REX detail, bukan bangau hijau
    const kulit = 0x4caf50, gelap = 0x2e7d32, perut = 0xf2e6b8, plat = 0xff8f2a;
    // badan: pinggul + dada, perut krem bersisik
    add(sph, kulit, 0, 0.92, 0.48, 0, 0, 0, 1.55, 1.35, 1.7); // pinggul
    add(sph, kulit, 0, 0.98, -0.38, 0, 0, 0, 1.42, 1.28, 1.55); // dada
    add(sph, perut, 0, 0.7, -0.22, 0, 0, 0, 1.02, 0.92, 1.95); // perut
    for (let i = 0; i < 5; i++)
      add(box, 0xd9c98d, 0, 0.52 + Math.abs(i - 2) * 0.05, -0.95 + i * 0.38, 0.25, 0, 0, 0.78 - Math.abs(i - 2) * 0.1, 0.07, 0.16); // sisik perut
    for (const side of [-1, 1])
      for (const [y, z, sc] of [[1.22, -0.55, 0.42], [1.05, 0.25, 0.55], [1.28, 0.78, 0.38]] as const)
        add(sph, gelap, side * 0.68, y, z, 0, 0, side * 0.4, 0.22, sc, sc * 1.25); // corak kulit
    // pelana buat penunggang
    add(sph, 0x8a4b21, 0, 1.5, 0.08, 0, 0, 0, 1.0, 0.34, 1.1);
    add(sph, 0xffd23e, 0, 1.58, 0.08, 0, 0, 0, 0.82, 0.2, 0.92);
    for (const side of [-1, 1])
      add(box, 0x8a4b21, side * 0.78, 1.12, 0.42, 0, 0, side * 0.15, 0.16, 0.55, 0.62); // tas pelana
    // leher tebal + tenggorokan
    add(cyl, kulit, 0, 1.38, -0.98, 0.72, 0, 0, 0.78, 1.05, 0.78);
    add(cyl, perut, 0, 1.24, -1.14, 0.72, 0, 0, 0.52, 0.9, 0.52);
    // kepala besar: tengkorak, moncong, alis galak, hidung, gigi atas
    const kepala = grp(0, 1.66, -1.32);
    addG(kepala, sph, kulit, 0, 0.06, 0.08, 0, 0, 0, 0.98, 0.88, 1.18);
    addG(kepala, sph, kulit, 0, -0.1, -0.58, 0, 0, 0, 0.8, 0.58, 0.98); // moncong
    addG(kepala, sph, gelap, 0, 0.16, -0.72, 0, 0, 0, 0.66, 0.34, 0.72); // punggung hidung
    for (const side of [-1, 1]) {
      addG(kepala, box, gelap, side * 0.36, 0.36, -0.4, -0.2, side * 0.25, side * -0.5, 0.4, 0.11, 0.46); // alis galak
      addG(kepala, sph, 0xffffff, side * 0.4, 0.16, -0.46, 0, 0, 0, 0.33, 0.33, 0.33); // mata
      addG(kepala, sph, 0x182039, side * 0.46, 0.16, -0.6, 0, 0, 0, 0.16, 0.2, 0.13); // pupil
      addG(kepala, sph, 0xffffff, side * 0.47, 0.26, -0.62, 0, 0, 0, 0.06, 0.06, 0.05); // kilau mata
      addG(kepala, sph, 0x1d4d24, side * 0.17, 0.2, -1.02, 0, 0, 0, 0.15, 0.11, 0.15); // lubang hidung
      addG(kepala, sph, 0xffb3c9, side * 0.46, -0.18, -0.5, 0, 0, 0, 0.16, 0.12, 0.2); // pipi
      for (let i = 0; i < 3; i++)
        addG(kepala, cone, 0xfff6e5, side * (0.3 - i * 0.04), -0.42, -0.95 + i * 0.34, Math.PI, 0, 0, 0.13, 0.34 - i * 0.05, 0.13); // gigi atas samping
    }
    for (let i = 0; i < 4; i++)
      addG(kepala, cone, 0xfff6e5, -0.24 + i * 0.16, -0.42, -1.06, Math.PI, 0, 0, 0.12, 0.27, 0.12); // gigi depan
    // rahang bawah bisa mangap: lidah + gigi bawah
    const rahang = grp(0, 1.32, -1.05);
    addG(rahang, sph, gelap, 0, -0.1, -0.52, 0, 0, 0, 0.7, 0.34, 1.1);
    addG(rahang, sph, 0x8e2434, 0, 0.02, -0.55, 0, 0, 0, 0.56, 0.16, 0.92); // mulut dalam
    addG(rahang, sph, 0xff7bac, 0, 0.05, -0.68, 0, 0, 0, 0.4, 0.13, 0.72); // lidah
    for (let i = 0; i < 5; i++)
      addG(rahang, cone, 0xfff6e5, -0.26 + i * 0.13, 0.1, -0.98 + Math.abs(i - 2) * 0.1, 0, 0, 0, 0.1, 0.26, 0.1); // gigi bawah
    // tangan kecil khas T-rex, dua cakar
    const tangan: T.Group[] = [];
    for (const side of [-1, 1]) {
      const t = grp(side * 0.66, 1.08, -0.62); tangan.push(t);
      addG(t, cyl, kulit, side * 0.1, -0.18, -0.05, 0.5, 0, side * 0.55, 0.2, 0.52, 0.2);
      addG(t, cyl, gelap, side * 0.24, -0.42, -0.22, 1.25, 0, side * 0.2, 0.15, 0.42, 0.15);
      for (const cI of [-1, 1])
        addG(t, cone, 0xfff6e5, side * 0.28 + cI * 0.08, -0.52, -0.48, -Math.PI / 2.2, 0, 0, 0.09, 0.3, 0.09); // cakar tangan
    }
    // kaki raksasa: paha, betis, telapak 3 jari bercakar
    const kaki: T.Group[] = [], lutut: T.Group[] = [];
    for (const side of [-1, 1]) {
      const k = grp(side * 0.74, 0.92, 0.5); kaki.push(k);
      addG(k, sph, gelap, side * 0.06, -0.24, 0.02, 0, 0, 0, 0.78, 1.12, 1.22); // paha raksasa
      const lt = new T.Group(); lt.position.set(side * 0.08, -0.62, -0.1); k.add(lt); lutut.push(lt);
      addG(lt, cyl, kulit, 0, -0.26, -0.06, 0.3, 0, 0, 0.42, 0.66, 0.42); // betis
      addG(lt, box, gelap, 0, -0.56, -0.3, 0, 0, 0, 0.58, 0.2, 0.88); // telapak
      for (let i = -1; i <= 1; i++)
        addG(lt, cone, 0xfff6e5, i * 0.2, -0.58, -0.88, -Math.PI / 2.15, 0, i * -0.18, 0.15, 0.46, 0.15); // cakar kaki
    }
    // ekor tebal bersegmen, plat oranye sampai ujung
    const ekor = grp(0, 0.98, 1.12);
    for (let i = 0; i < 5; i++) {
      const sc = 1.05 - i * 0.17;
      addG(ekor, sph, kulit, 0, i * 0.09, 0.32 + i * 0.44, 0, 0, 0, sc, sc * 0.92, 1.0);
      addG(ekor, cone, plat, 0, 0.48 - i * 0.04 + i * 0.09, 0.32 + i * 0.44, 0.45, 0, 0, 0.15, 0.52 - i * 0.07, 0.34); // plat ekor
    }
    addG(ekor, cone, gelap, 0, 0.48, 2.62, Math.PI / 2.25, 0, 0, 0.42, 0.95, 0.42); // ujung ekor
    // plat punggung dari leher ke pinggul
    for (let i = 0; i < 7; i++)
      add(cone, plat, 0, 1.72 - Math.abs(i - 3) * 0.07, -0.85 + i * 0.34, 0.42, 0, 0, 0.17, 0.62 - Math.abs(i - 3) * 0.06, 0.38);
    return (t, run, phase) => {
      rahang.rotation.x = 0.14 + Math.max(0, Math.sin(t * 2.6)) * 0.34; // mangap-mangap
      kepala.rotation.x = Math.sin(t * 2.6 + 0.6) * 0.07;
      kepala.rotation.y = Math.sin(t * 1.4) * 0.09;
      ekor.rotation.y = Math.sin(phase * 0.9) * (0.16 + run * 0.22); // ekor goyang
      ekor.rotation.x = Math.sin(phase * 1.8) * 0.05;
      const langkah = phase * 1.9;
      kaki[0].rotation.x = Math.sin(langkah) * (0.3 + run * 0.55); // jalan/lari, kaki bergantian
      kaki[1].rotation.x = Math.sin(langkah + Math.PI) * (0.3 + run * 0.55);
      lutut[0].rotation.x = Math.max(0, Math.sin(langkah - 1.1)) * (0.5 + run * 0.7); // lutut menekuk saat kaki terangkat
      lutut[1].rotation.x = Math.max(0, Math.sin(langkah + Math.PI - 1.1)) * (0.5 + run * 0.7);
      vehGroup.position.y = Math.abs(Math.sin(langkah)) * (0.05 + run * 0.11); // badan membal tiap langkah
      vehGroup.rotation.x = Math.sin(langkah * 2) * 0.035;
      vehGroup.rotation.z = Math.sin(langkah) * 0.045; // goyang kiri-kanan
      tangan[0].rotation.x = Math.sin(phase * 1.55 + Math.PI) * 0.35;
      tangan[1].rotation.x = Math.sin(phase * 1.55) * 0.35;
    };
  } else if (veh === 15) { // AYAM
    add(sph, 0xffffff, 0, 0.95, 0.15, 0, 0, 0, 1.85, 1.7, 2.3); // badan bulat
    add(sph, 0xffffff, 0, 1.85, -0.85, 0, 0, 0, 0.95, 0.95, 0.95); // kepala
    for (let i = 0; i < 3; i++)
      add(sph, 0xf12828, 0, 2.42 - Math.abs(i - 1) * 0.12, -1.05 + i * 0.28, 0, 0, 0, 0.34, 0.5, 0.34); // jengger
    add(cone, 0xff9b27, 0, 1.78, -1.55, -Math.PI / 2, 0, 0, 0.42, 0.75, 0.42); // paruh
    add(sph, 0xf12828, 0, 1.38, -1.28, 0, 0, 0, 0.34, 0.55, 0.3); // gelambir
    for (const side of [-1, 1]) {
      add(sph, 0x182039, side * 0.36, 1.98, -1.22, 0, 0, 0, 0.15, 0.15, 0.15);
      add(sph, 0xffe9a8, side * 0.98, 1.05, 0.25, 0, 0, side * 0.5, 0.55, 1.15, 1.5); // sayap
      add(cyl, 0xff9b27, side * 0.38, 0.28, 0.25, 0, 0, 0, 0.11, 0.75, 0.11); // kaki
      add(box, 0xff9b27, side * 0.38, 0.05, 0.12, 0, 0, 0, 0.42, 0.09, 0.62);
    }
    for (let i = -2; i <= 2; i++)
      add(cone, i % 2 ? 0x21e6e3 : 0x57b93c, i * 0.3, 1.75, 1.35, -0.85, 0, i * -0.28, 0.3, 1.25, 0.12); // ekor warna
  } else if (veh === 16) { // UNICORN
    add(sph, 0xffe3f2, 0, 0.95, 0.15, 0, 0, 0, 1.55, 1.4, 2.6); // badan kuda
    add(cyl, 0xffe3f2, 0, 1.65, -0.95, 0.65, 0, 0, 0.62, 1.25, 0.62); // leher
    add(box, 0xfff0f8, 0, 2.05, -1.45, 0.5, 0, 0, 0.62, 0.62, 1.15); // kepala
    add(sph, 0xffc9e3, 0, 1.88, -1.92, 0.5, 0, 0, 0.52, 0.44, 0.55); // moncong
    for (const side of [-1, 1])
      add(sph, 0xc2437e, side * 0.14, 1.82, -2.16, 0, 0, 0, 0.11, 0.09, 0.11); // lubang hidung
    add(cone, 0xffd23e, 0, 2.62, -1.62, -0.55, 0, 0, 0.2, 0.95, 0.2); // tanduk emas
    for (let i = 0; i < 5; i++)
      add(box, [0xff2fd6, 0xff9b27, 0xffd23e, 0x57b93c, 0x54b9ff][i], 0, 2.3 - i * 0.24, -1.05 + i * 0.3, 0.65, 0, 0, 0.16, 0.62, 0.34); // surai pelangi
    for (const side of [-1, 1]) {
      add(sph, 0x182039, side * 0.3, 2.15, -1.72, 0, 0, 0, 0.13, 0.13, 0.13);
      add(cone, 0xffe3f2, side * 0.26, 2.48, -1.28, -0.3, 0, side * -0.25, 0.2, 0.45, 0.2); // telinga
      add(box, 0xffb3e2, side * 1.05, 1.5, 0.3, 0, side * 0.45, side * 0.6, 1.5, 0.07, 0.8); // sayap
      for (const z of [-0.62, 0.78]) {
        add(cyl, 0xffe3f2, side * 0.5, 0.35, z, 0, 0, 0, 0.3, 0.95, 0.3); // kaki
        add(cyl, 0xffd23e, side * 0.5, 0.06, z, 0, 0, 0, 0.34, 0.16, 0.34); // sepatu emas
      }
    }
    add(cone, 0xff2fd6, 0, 1.25, 1.75, Math.PI / 2.3, 0, 0, 0.55, 1.7, 0.55); // ekor pelangi
  } else if (veh === 17) { // KOI
    add(sph, 0xff8c42, 0, 0.95, 0.1, 0, 0, 0, 1.5, 1.35, 2.9); // badan ikan
    add(sph, 0xffffff, 0, 0.78, -0.25, 0, 0, 0, 1.2, 1.0, 2.0); // perut putih
    for (const [x, y, z] of [[-0.55, 1.25, -0.4], [0.5, 1.35, 0.35], [-0.45, 1.15, 0.8], [0.55, 1.05, -0.85]] as const)
      add(sph, 0xf12828, x, y, z, 0, 0, 0, 0.55, 0.4, 0.7); // corak merah
    add(box, 0xff8c42, 0, 1.62, 0.35, -0.35, 0, 0, 0.09, 0.65, 1.5); // sirip punggung
    for (const side of [-1, 1]) {
      add(sph, 0xffffff, side * 0.52, 1.2, -1.28, 0, 0, 0, 0.3, 0.3, 0.3);
      add(sph, 0x182039, side * 0.56, 1.2, -1.44, 0, 0, 0, 0.16, 0.16, 0.16);
      add(cyl, 0xffffff, side * 0.42, 0.92, -1.55, 1.15, 0, side * 0.65, 0.07, 0.85, 0.07); // kumis
      add(box, 0xffb37a, side * 1.0, 0.85, -0.15, 0, side * 0.4, side * 0.55, 1.05, 0.07, 0.65); // sirip samping
      add(box, 0xff8c42, side * 0.38, 1.15, 1.85, 0, side * 0.55, side * 0.35, 0.85, 0.07, 1.15); // ekor kipas
    }
    add(new T.TorusGeometry(0.3, 0.09, 8, 18), 0xf12828, 0, 0.95, -1.52); // mulut
  }
}
// Model karakter beda bentuk: tempelan kepala/badan per karakter.
// Kepala pilot sekitar y1.92 z0.1, badan y1.33.
function addCharacter(model: T.Group, ch: number, seatY = 0) {
  const mat = (c: number) => new T.MeshToonMaterial({ color: c, map: detailTex });
  const charGroup = new T.Group();
  charGroup.position.y = seatY;
  model.add(charGroup);
  const add = (geo: T.BufferGeometry, c: number, x: number, y: number, z: number,
    rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new T.Mesh(geo, mat(c));
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
    charGroup.add(m); return m;
  };
  const sph = new T.SphereGeometry(0.5, 26, 18);
  const cone = new T.ConeGeometry(0.5, 1, 20);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 20);
  const box = new T.BoxGeometry(1, 1, 1);
  if (ch === 8) { // ROBOT
    add(box, 0xc9d2e8, 0, 2.02, 0.05, 0, 0, 0, 0.78, 0.72, 0.78); // kepala kotak
    add(box, 0x182039, 0, 2.05, -0.36, 0, 0, 0, 0.62, 0.3, 0.06); // layar wajah
    for (const side of [-1, 1]) {
      add(sph, 0x21e6e3, side * 0.17, 2.08, -0.4, 0, 0, 0, 0.14, 0.14, 0.08); // mata LED
      add(cyl, 0x59637a, side * 0.45, 2.02, 0.05, 0, 0, Math.PI / 2, 0.22, 0.18, 0.22); // telinga baut
      add(box, 0x59637a, side * 0.52, 1.45, 0.18, 0, 0, side * 0.2, 0.34, 0.55, 0.5); // bahu baja
    }
    add(cyl, 0x59637a, 0, 2.55, 0.05, 0, 0, 0, 0.06, 0.42, 0.06); // antena
    add(sph, 0xf12828, 0, 2.82, 0.05, 0, 0, 0, 0.18, 0.18, 0.18);
    add(box, 0x21e6e3, 0, 1.5, -0.28, 0, 0, 0, 0.34, 0.34, 0.08); // inti dada
  } else if (ch === 9) { // NINJA
    add(sph, 0x1c1c28, 0, 2.02, 0.05, 0, 0, 0, 0.82, 0.82, 0.82); // tudung
    add(box, 0xffd9b3, 0, 2.08, -0.34, 0, 0, 0, 0.56, 0.2, 0.1); // celah mata
    for (const side of [-1, 1])
      add(sph, 0x182039, side * 0.15, 2.09, -0.42, 0, 0, 0, 0.11, 0.14, 0.07); // mata ninja
    add(box, 0xf12828, 0, 2.3, 0.02, 0.15, 0, 0, 0.86, 0.16, 0.86); // ikat kepala
    for (const side of [-1, 1]) {
      add(box, 0xf12828, side * 0.18, 2.12, 0.62, 0.7, 0, side * 0.3, 0.14, 0.75, 0.05); // ekor ikat
      add(cyl, 0xc9d2e8, side * 0.62, 1.62, 0.42, 0.9, 0, side * 0.8, 0.07, 0.95, 0.07); // katana punggung
    }
    add(new T.TorusGeometry(0.34, 0.09, 8, 18), 0xf12828, 0, 1.68, 0.12, Math.PI / 2.3, 0, 0); // syal
  } else if (ch === 10) { // ASTRONOT
    add(sph, 0xffd9b3, 0, 2.02, 0.02, 0, 0, 0, 0.66, 0.7, 0.66); // wajah di dalam dome
    for (const side of [-1, 1]) {
      add(sph, 0x182039, side * 0.14, 2.08, -0.32, 0, 0, 0, 0.1, 0.13, 0.07);
      add(sph, 0xffb3c9, side * 0.24, 1.94, -0.3, 0, 0, 0, 0.13, 0.09, 0.07);
    }
    const dome = add(sph, 0xffd23e, 0, 2.05, 0.05, 0, 0, 0, 0.95, 0.95, 0.95);
    dome.material = new T.MeshToonMaterial({ color: 0xffd23e, map: detailTex, transparent: true, opacity: 0.55 });
    add(new T.TorusGeometry(0.44, 0.09, 8, 20), 0xffffff, 0, 1.66, 0.08, Math.PI / 2.2, 0, 0); // kerah
    add(box, 0xffffff, 0, 1.5, 0.52, 0, 0, 0, 0.72, 0.85, 0.34); // ransel oksigen
    for (const side of [-1, 1])
      add(cyl, 0x54b9ff, side * 0.2, 1.98, 0.52, 0, 0, 0, 0.24, 0.6, 0.24); // tabung
    add(box, 0xf12828, 0, 1.52, -0.3, 0, 0, 0, 0.4, 0.28, 0.07); // panel dada
    add(sph, 0x21e6e3, -0.11, 1.56, -0.35, 0, 0, 0, 0.11, 0.11, 0.06);
    add(sph, 0xffd23e, 0.11, 1.56, -0.35, 0, 0, 0, 0.11, 0.11, 0.06);
  } else if (ch === 11) { // BAJAK LAUT
    add(sph, 0xffd9b3, 0, 2.0, 0.02, 0, 0, 0, 0.72, 0.76, 0.72); // wajah
    add(sph, 0x182039, -0.16, 2.08, -0.36, 0, 0, 0, 0.11, 0.14, 0.07); // mata sehat
    add(sph, 0xf0b98a, 0, 1.96, -0.4, 0, 0, 0, 0.14, 0.16, 0.12); // hidung
    add(cyl, 0x182039, 0, 2.32, 0.05, 0.12, 0, 0, 1.05, 0.16, 1.05); // topi lebar
    add(sph, 0x182039, 0, 2.42, 0.05, 0, 0, 0, 0.72, 0.5, 0.72);
    add(sph, 0xffffff, 0, 2.48, -0.42, 0, 0, 0, 0.3, 0.3, 0.12); // tengkorak
    add(box, 0x182039, 0.2, 2.1, -0.38, 0, 0, 0, 0.3, 0.3, 0.07); // penutup mata
    add(cyl, 0x182039, 0, 2.18, 0.02, 0, 0, 0.5, 0.88, 0.07, 0.88);
    add(cone, 0x4a2c14, 0, 1.62, -0.3, Math.PI, 0, 0, 0.55, 0.8, 0.4); // jenggot
    add(new T.TorusGeometry(0.13, 0.035, 6, 14), 0xffd23e, -0.44, 1.92, 0.05, 0, Math.PI / 2, 0); // anting
    add(sph, 0x57b93c, 0.58, 1.78, 0.22, 0, 0, 0, 0.34, 0.5, 0.34); // burung beo bahu
    add(cone, 0xff9b27, 0.58, 1.92, -0.02, -Math.PI / 2, 0, 0, 0.16, 0.34, 0.16);
  } else if (ch === 12) { // PENYIHIR
    add(sph, 0xffd9b3, 0, 2.02, 0.02, 0, 0, 0, 0.7, 0.74, 0.7); // wajah
    for (const side of [-1, 1])
      add(sph, 0x182039, side * 0.15, 2.1, -0.35, 0, 0, 0, 0.1, 0.13, 0.07);
    add(cone, 0xf0b98a, 0, 1.94, -0.44, -Math.PI / 2.3, 0, 0, 0.16, 0.34, 0.16); // hidung panjang
    add(cyl, 0x3d1470, 0, 2.34, 0.05, 0.1, 0, 0, 1.2, 0.1, 1.2); // brim topi
    add(cone, 0x3d1470, 0.08, 2.95, 0.1, 0.18, 0, -0.22, 0.78, 1.35, 0.78); // topi lancip miring
    add(sph, 0xffd23e, 0.32, 3.55, 0.16, 0, 0, 0, 0.2, 0.2, 0.2); // bintang ujung
    add(cone, 0xe8e8f2, 0, 1.5, -0.32, Math.PI, 0, 0, 0.5, 0.95, 0.36); // janggut putih
    add(cyl, 0x7a4a21, 0.66, 1.7, -0.1, 0.25, 0, -0.35, 0.08, 1.5, 0.08); // tongkat
    add(sph, 0x7fe7ff, 0.92, 2.42, -0.28, 0, 0, 0, 0.3, 0.3, 0.3); // bola sihir
    add(new T.TorusGeometry(0.36, 0.08, 8, 18), 0xffd23e, 0, 1.7, 0.1, Math.PI / 2.3, 0, 0);
  } else if (ch === 13) { // SAMURAI
    add(sph, 0x8c1d2f, 0, 2.14, 0.08, 0, 0, 0, 0.92, 0.72, 0.92); // kabuto
    for (const side of [-1, 1]) {
      add(box, 0xffd23e, side * 0.38, 2.52, -0.28, -0.5, 0, side * -0.55, 0.14, 0.68, 0.26); // tanduk emas
      add(box, 0x5c1220, side * 0.52, 1.88, 0.28, 0, side * 0.4, side * 0.35, 0.42, 0.62, 0.14); // pelindung leher
      add(box, 0x8c1d2f, side * 0.6, 1.52, 0.18, 0, 0, side * 0.25, 0.5, 0.42, 0.62); // bahu armor
      add(box, 0xffd23e, side * 0.6, 1.36, 0.18, 0, 0, side * 0.25, 0.52, 0.1, 0.64);
    }
    add(sph, 0xffd23e, 0, 2.52, -0.3, 0, 0, 0, 0.3, 0.3, 0.14); // lambang
    add(sph, 0xffd9b3, 0, 2.02, 0.02, 0, 0, 0, 0.68, 0.72, 0.68); // wajah
    for (const side of [-1, 1])
      add(sph, 0x182039, side * 0.15, 2.12, -0.34, 0, 0, 0, 0.1, 0.12, 0.07); // mata di atas topeng
    add(box, 0x3a3a48, 0, 1.82, -0.36, 0, 0, 0, 0.58, 0.34, 0.12); // topeng perang
    add(cyl, 0x182039, -0.55, 1.28, 0.3, 1.2, 0, 0.9, 0.08, 1.05, 0.08); // katana pinggang
  }
}
export function makeRider(
  bird: T.Group,
  index: number,
  hero: boolean,
  player = index === 0,
  skin: Skin = { char: -1, veh: -1 },
): T.Group {
  const model = new T.Group();
  model.name = riderNames[index] + (hero ? " title" : " racer");
  let [coat, shade, helmetColor, white, tip] = teams[index % teams.length];
  let accent = [gold, 0x86ffe2, 0xffd669, 0xf05423, 0xcbfd71, 0xffecdf][
    index
  ];
  if (skin.char >= 0) {
    const c = charSkins[skin.char % charSkins.length];
    coat = c.coat; shade = c.shade; helmetColor = c.helmet; accent = c.accent;
  }
  if (skin.veh >= 0) {
    const v = vehSkins[skin.veh % vehSkins.length];
    white = v.body; tip = v.tip;
  }
  const detailed = player || hero;
  const polished = detailed ? smooth : ellipse;
  const bones: Joint[] = [];
  const pivots: T.Vector3[] = [];
  function joint(
    name: string,
    parent: Joint | null,
    x: number,
    y: number,
    z: number,
  ) {
    const bone = new T.Bone();
    bone.name = name;
    const pos = new T.Vector3(x, y, z);
    bone.position.copy(pos);
    if (parent) {
      bone.position.sub(pivots[bones.indexOf(parent)]);
      parent.add(bone);
    }
    pivots.push(pos);
    bones.push(bone);
    return bone;
  }

  const root = joint("Body", null, 0, 1.05, 0);
  const pilot = joint("Jacket", root, 0, 1.33, 0.16);
  const helmet = joint("Helmet", pilot, 0, 1.92, 0.1);
  const neck = joint("Neck", root, 0, 1.02, -0.61);
  const tail = joint("Tail", root, 0, 1, 0.46);
  const eyes = joint("Pilot eyes", helmet, 0, 2.165, -0.405);
  const gaze = joint("Crane gaze", neck, 0, 1.86, -1.03);
  const crests: Joint[] = [];
  const sides: Side[] = [];
  const scarf: Joint[] = [];
  const source = (name: string) =>
    smoothSource((bird.getObjectByName(name) as T.Mesh).geometry);
  const vertices: number[] = [],
    uvs: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    ids: number[] = [],
    weights: number[] = [],
    triangles: number[] = [],
    shine: number[] = [];
  const p = new T.Vector3(),
    n = new T.Vector3(),
    unit = new T.Vector3(),
    q = new T.Quaternion(),
    m = new T.Matrix4(),
    normal = new T.Matrix3(),
    color = new T.Color();
  // Dimensions are full diameters and rotations are in the bird's local frame.
  function part(
    parent: Joint,
    geo: T.BufferGeometry,
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    rotation: Vec = [0, 0, 0],
    outline = 0,
    blend?: [Joint, (v: T.Vector3) => number],
  ) {
    // Tiny trim and feathers on rivals are sub-pixel beyond a few metres.
    if (!detailed && geo === ellipse && Math.max(w, h, l) < 0.49) geo = small;
    q.setFromEuler(new T.Euler(...rotation));
    m.compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, l));
    normal.getNormalMatrix(m);
    const pos = geo.getAttribute("position"),
      norm = geo.getAttribute("normal");
    const baseId = bones.indexOf(parent),
      other = blend ? bones.indexOf(blend[0]) : baseId;
    for (let shell = 0; shell <= (outline && detailed ? 1 : 0); shell++) {
      color.set(shell ? shadow : col);
      const start = vertices.length / 3;
      for (let j = 0; j < pos.count; j++) {
        p.fromBufferAttribute(pos, j);
        unit.copy(p).normalize();
        if (geo === spike) unit.multiplyScalar(1.45);
        unit.applyQuaternion(q);
        p.applyMatrix4(m);
        n.fromBufferAttribute(norm, j).applyNormalMatrix(normal);
        const alpha = blend ? blend[1](p) : 0;
        if (shell) {
          // An inflated back face gives the silhouette a thin ink line.
          p.addScaledVector(unit, outline);
          n.negate();
        }
        vertices.push(p.x, p.y, p.z);
        const uvAttr = geo.getAttribute("uv");
        if (uvAttr) uvs.push(uvAttr.getX(j), uvAttr.getY(j));
        else uvs.push(p.x * 0.8 + 0.5, p.z * 0.8 + 0.5);
        normals.push(n.x, n.y, n.z);
        colors.push(color.r, color.g, color.b);
        // Keep gloss on the lacquer and metal, away from the ink contour.
        shine.push(
          shell
            ? 0
            : col === gold || col === lemon
              ? 1
              : parent === helmet || parent === gaze
                ? 0.48
                : 0.045,
        );
        ids.push(baseId, other, 0, 0);
        weights.push(1 - alpha, alpha, 0, 0);
      }
      const idx = geo.index;
      const at = (k: number) => start + (idx ? idx.getX(k) : k);
      for (let i = 0; i < (idx?.count ?? pos.count); i += 3)
        triangles.push(at(i), at(i + (shell ? 2 : 1)), at(i + (shell ? 1 : 2)));
    }
  }

  // Kendaraan model beda (veh>=8) bukan bangau: badan bangau diikat ke
  // tulang ekor supaya bisa disembunyikan bareng leher/sayap/kaki di bawah.
  const hideCrane = skin.veh >= 8;
  // Tinggi duduk per kendaraan: badan tinggi -> penunggang naik, tidak ketindih.
  const seatY = ({ 8: 0.2, 9: 0.08, 10: -0.16, 11: -0.18, 13: -0.04, 14: 0.17, 15: 0.4, 16: 0.32, 17: 0.26 } as Record<number, number>)[skin.veh] ?? 0;
  const helmetPart = skin.char >= 8 ? eyes : helmet;
  part(
    hideCrane ? tail : root,
    hero ? smooth : source("Body"),
    white,
    0,
    1,
    0,
    0.92,
    0.82,
    1.78,
    [0, 0, 0],
    0.022,
  );
  part(
    neck,
    hero ? smooth : source("Neck"),
    white,
    0,
    1.36,
    -0.73,
    0.34,
    1.04,
    0.39,
    [-0.23, 0, 0],
    0.014,
  );
  part(
    neck,
    hero ? smooth : source("Head"),
    ink,
    0,
    1.84,
    -0.91,
    0.54,
    0.51,
    0.63,
    [0, 0, 0],
    0.018,
  );
  part(
    neck,
    hero ? smooth : source("Crest"),
    coat,
    0,
    2.038,
    -0.93,
    0.36,
    0.158,
    0.45,
    [0.05, 0, 0],
    0.008,
  );
  part(
    neck,
    spike,
    gold,
    0,
    1.79,
    -1.43,
    0.205,
    0.71,
    0.18,
    [-1.71, 0, 0],
    0.02,
  );
  part(
    neck,
    ellipse,
    0xf37826,
    0,
    1.74,
    -1.28,
    0.157,
    0.062,
    0.358,
    [-0.06, 0, 0],
  );
  part(neck, ellipse, ink, 0, 1.7, -0.82, 0.398, 0.4, 0.42);
  part(
    neck,
    ellipse,
    coat,
    0,
    1.526,
    -0.769,
    0.39,
    0.135,
    0.43,
    [-0.23, 0, 0],
    0.007,
  );
  part(
    neck,
    ellipse,
    gold,
    0,
    1.499,
    -0.766,
    0.393,
    0.056,
    0.426,
    [-0.23, 0, 0],
  );
  part(
    neck,
    ellipse,
    lemon,
    0,
    1.841,
    -1.385,
    0.062,
    0.025,
    0.365,
    [-0.137, 0, 0],
  );
  part(tail, ellipse, tip, 0, 1.03, 0.82, 0.39, 0.2, 0.77, [0.11, 0, 0], 0.012);

  // The short coat carries a sun-and-wings mon on its back. One is visible
  // from the chase camera, the other crest sits above the face on the menu.
  part(root, ellipse, ink, 0, 1.35, 0.17, 0.89, 0.34, 0.82, [0, 0, 0], 0.017);
  part(root, ellipse, gold, 0, 1.27, 0.23, 0.875, 0.12, 0.765);
  part(
    pilot,
    hero ? smooth : source("Jacket"),
    coat,
    0,
    1.67,
    0.11,
    0.73,
    0.77,
    0.628,
    [0, 0, 0],
    0.022,
  );
  part(pilot, ellipse, shade, 0, 1.468, 0.14, 0.735, 0.273, 0.609);
  part(pilot, ellipse, lemon, 0, 1.482, 0.143, 0.74, 0.08, 0.635);
  // Their crests are readable from the chase view, even at phone scale.
  part(pilot, coin, ink, 0, 1.672, 0.419, 0.334, 0.334, 0.068);
  part(pilot, trim, lemon, 0, 1.672, 0.457, 0.3, 0.3, 0.28);
  if (index === 0) {
    part(pilot, coin, lemon, 0, 1.672, 0.463, 0.204, 0.204, 0.025);
    part(pilot, coin, red, 0, 1.672, 0.48, 0.144, 0.144, 0.01);
    part(pilot, ellipse, ivory, -0.025, 1.704, 0.489, 0.048, 0.03, 0.013);
  } else if (index === 1) {
    for (let k = 0; k < 2; k++)
      for (let a of [-1, 1])
        part(
          pilot,
          cube,
          accent,
          0.043 * a,
          1.707 - 0.07 * k,
          0.471,
          0.106,
          0.039,
          0.017,
          [0, 0, -a * 0.5],
        );
  } else if (index === 2) {
    part(pilot, moon, lemon, 0, 1.704, 0.465, 0.235, 0.235, 0.2, [0, 0, -0.37]);
    part(pilot, diamond, ivory, 0.027, 1.721, 0.467, 0.07, 0.07, 0.035);
  } else if (index === 3) {
    for (let k = 0; k < 4; k++)
      part(pilot, cube, lemon, 0, 1.672, 0.464, 0.036, 0.217, 0.015, [
        0,
        0,
        (k * PI) / 4,
      ]);
    part(pilot, coin, accent, 0, 1.672, 0.481, 0.095, 0.095, 0.026);
  } else if (index === 4) {
    for (let j = 0; j < 3; j++) {
      const a = (j * PI * 2) / 3;
      part(
        pilot,
        ellipse,
        accent,
        -sin(a) * 0.045,
        1.672 + cos(a) * 0.045,
        0.465,
        0.079,
        0.13,
        0.025,
        [0, 0, a],
      );
    }
  } else {
    for (let j = 0; j < 5; j++) {
      const a = (j * PI * 2) / 5;
      part(
        pilot,
        ellipse,
        ivory,
        -sin(a) * 0.068,
        1.672 + cos(a) * 0.068,
        0.469,
        0.074,
        0.096,
        0.019,
        [0, 0, a],
      );
    }
    part(pilot, coin, gold, 0, 1.672, 0.481, 0.071, 0.071, 0.014);
  }
  part(
    pilot,
    ellipse,
    shade,
    0,
    1.9,
    0.103,
    0.75,
    0.22,
    0.694,
    [0, 0, 0],
    0.012,
  );
  part(pilot, ellipse, coat, 0, 1.947, 0.11, 0.766, 0.146, 0.72);
  part(
    helmetPart,
    hero ? smooth : source("Helmet"),
    helmetColor,
    0,
    2.228,
    0.065,
    0.818,
    0.74,
    0.786,
    [0, 0, 0],
    0.024,
  );
  part(
    helmetPart,
    polished,
    shadow,
    0,
    2.178,
    -0.208,
    0.687,
    0.473,
    0.44,
    [0, 0, 0],
    0.009,
  );
  part(
    helmetPart,
    hero ? smooth : source("Brim"),
    ink,
    0,
    2.298,
    0.033,
    0.966,
    0.145,
    0.959,
    [0.065, 0, 0],
    0.017,
  );
  part(
    helmetPart,
    ellipse,
    gold,
    0,
    2.309,
    0.032,
    0.984,
    0.073,
    0.976,
    [0.065, 0, 0],
  );
  if (index !== 3) {
    part(
      helmetPart,
      ellipse,
      coat,
      0,
      2.56,
      0.092,
      0.325,
      0.206,
      0.321,
      [0, 0, 0],
      0.012,
    );
    part(helmetPart, ellipse, gold, 0, 2.64, 0.092, 0.197, 0.09, 0.18);
    part(helmetPart, coin, gold, 0, 2.428, -0.296, 0.172, 0.181, 0.074);
    part(helmetPart, coin, coat, 0, 2.428, -0.339, 0.105, 0.112, 0.026);
  }
  if (index === 3) {
    // Taiyo's bamboo hat is broad enough to be seen at the start line.
    part(
      helmetPart,
      hat,
      0xffc539,
      0,
      2.506,
      0.055,
      1.35,
      0.394,
      1.35,
      [0.05, 0, 0],
      0.013,
    );
    part(
      helmetPart,
      brim,
      0xa32816,
      0,
      2.342,
      0.055,
      1.36,
      0.74,
      1.36,
      [0.05, 0, 0],
    );
    part(
      helmetPart,
      hat,
      shade,
      0,
      2.638,
      0.062,
      0.557,
      0.182,
      0.557,
      [0.05, 0, 0],
    );
  }
  if (index === 5) {
    for (let j = 0; j < 5; j++) {
      const a = j * PI * 0.4;
      part(
        helmetPart,
        ellipse,
        ivory,
        -sin(a) * 0.095,
        2.44 + cos(a) * 0.095,
        -0.363,
        0.106,
        0.152,
        0.055,
        [0, 0, a],
      );
    }
    part(helmetPart, ellipse, gold, 0, 2.44, -0.389, 0.117, 0.117, 0.038);
  }
  if (index === 2)
    part(helmetPart, moon, lemon, 0, 2.522, -0.312, 0.44, 0.47, 0.29);
  if (index === 0) {
    part(
      helmetPart,
      moon,
      gold,
      0,
      2.564,
      -0.286,
      0.625,
      0.577,
      0.445,
      [0, 0, 0],
      0.006,
    );
    part(helmetPart, diamond, lemon, 0, 2.544, -0.324, 0.08, 0.134, 0.025);
  }

  for (const a of [-1, 1]) {
    const crest = joint("Ornament", helmet, a * 0.276, 2.43, 0.031);
    crests.push(crest);
    part(neck, ellipse, white, a * 0.221, 1.806, -0.9, 0.091, 0.102, 0.236, [
      0.2,
      0.15 * a,
      0,
    ]);
    part(gaze, polished, ivory, a * 0.222, 1.86, -1.04, 0.113, 0.175, 0.157, [
      0,
      a * 0.33,
      0,
    ]);
    part(gaze, ellipse, shadow, a * 0.244, 1.86, -1.065, 0.09, 0.135, 0.113);
    part(gaze, small, gold, a * 0.275, 1.835, -1.078, 0.024, 0.044, 0.058);
    part(gaze, small, ivory, a * 0.277, 1.886, -1.084, 0.034, 0.044, 0.044);
    part(neck, ellipse, tip, a * 0.141, 1.884, -0.678, 0.073, 0.078, 0.304, [
      0.39,
      a * 0.22,
      0,
    ]);
    part(neck, ellipse, coat, a * 0.132, 1.925, -0.675, 0.066, 0.059, 0.21, [
      0.43,
      a * 0.16,
      0,
    ]);
    part(
      tail,
      ellipse,
      tip,
      a * 0.18,
      1.005,
      0.813,
      0.256,
      0.126,
      0.69,
      [0.14, a * 0.27, 0],
      0.012,
    );
    part(pilot, cube, lemon, a * 0.161, 1.7, 0.404, 0.139, 0.043, 0.039, [
      0,
      a * 0.46,
      a * 0.37,
    ]);
    part(eyes, polished, lemon, a * 0.126, 2.166, -0.409, 0.119, 0.162, 0.065, [
      0,
      -a * 0.31,
      -a * 0.23,
    ]);
    if (detailed) {
      part(eyes, small, ivory, a * 0.12, 2.204, -0.435, 0.076, 0.062, 0.031);
      part(helmetPart, ellipse, coat, a * 0.212, 2.08, -0.354, 0.08, 0.026, 0.043, [
        0,
        -a * 0.35,
        -a * 0.13,
      ]);
      part(
        helmetPart,
        ellipse,
        0x51628a,
        a * 0.199,
        2.239,
        -0.363,
        0.125,
        0.021,
        0.029,
        [0, -a * 0.57, -a * 0.29],
      );
    }
    part(helmetPart, ellipse, shade, a * 0.389, 2.157, 0.092, 0.097, 0.308, 0.32);
    part(helmetPart, ellipse, gold, a * 0.427, 2.152, 0.092, 0.086, 0.165, 0.172);
    part(helmetPart, ellipse, ink, a * 0.453, 2.152, 0.092, 0.058, 0.094, 0.094);
    if (index === 0) {
      part(
        crest,
        spike,
        gold,
        a * 0.359,
        2.495,
        0.069,
        0.17,
        0.535,
        0.175,
        [0.22, 0, -a * 0.78],
        0.017,
      );
      part(
        crest,
        ellipse,
        shade,
        a * 0.276,
        2.399,
        0.069,
        0.199,
        0.097,
        0.194,
        [0.22, 0, -a * 0.78],
      );
    } else if (index === 1) {
      // Three swept feathers echo the repeating chevron insignia.
      for (let j = 0; j < 3; j++)
        part(
          crest,
          vane,
          j === 1 ? ivory : coat,
          a * (0.465 - 0.023 * j),
          2.507 - j * 0.088,
          0.116,
          0.147,
          0.704 - j * 0.076,
          0.208,
          [0.61, 0, -a * (0.772 + 0.266 * j)],
          0.012,
        );
    } else if (index === 2) {
      part(
        crest,
        vane,
        helmetColor,
        a * 0.284,
        2.558,
        0.03,
        0.364,
        0.552,
        0.267,
        [0.15, 0, -a * 0.313],
        0.016,
      );
      for (const mode of [-1, 1])
        part(
          crest,
          vane,
          coat,
          a * 0.305,
          2.563,
          0.031 + 0.071 * mode,
          0.185,
          0.338,
          0.11,
          [0.15, 0, -a * 0.313],
        );
    } else if (index === 3) {
      part(crest, rod, shade, a * 0.396, 2.164, 0.184, 0.078, 0.39, 0.078, [
        0.09,
        0,
        a * 0.13,
      ]);
      part(crest, small, gold, a * 0.416, 1.999, 0.177, 0.125, 0.151, 0.126);
    } else if (index === 4) {
      for (const j of [0, 1, 2]) {
        part(
          crest,
          rod,
          j === 0 ? 0xab5e28 : gold,
          a * (0.328 + j * 0.058),
          2.49 + 0.098 * j,
          0.055,
          0.092,
          0.259,
          0.095,
          [0.1, 0, -a * (0.54 - j * 0.31)],
          0.009,
        );
      }
      part(
        crest,
        spike,
        gold,
        a * 0.541,
        2.696,
        0.065,
        0.096,
        0.33,
        0.109,
        [0.05, 0, -a * 0.86],
        0.008,
      );
      part(
        crest,
        ellipse,
        accent,
        a * 0.59,
        2.664,
        0.052,
        0.109,
        0.286,
        0.103,
        [0.32, 0, -a * 1.27],
      );
      part(crest, ellipse, coat, a * 0.375, 2.75, 0.066, 0.123, 0.234, 0.1, [
        0.02,
        0,
        a * 0.68,
      ]);
    } else {
      part(
        crest,
        ellipse,
        ivory,
        a * 0.285,
        2.672,
        0.065,
        0.223,
        0.638,
        0.15,
        [0.42, 0, -a * 0.35],
        0.014,
      );
      for (let j of [-1, 1])
        part(
          crest,
          ellipse,
          coat,
          a * 0.286,
          2.692,
          0.065 + j * 0.053,
          0.121,
          0.459,
          0.067,
          [0.42, 0, -a * 0.35],
        );
    }
    // A band of lacquered overlapping plates on the back of the helmet.
    if (detailed) {
      for (let j = 0; j < 2; j++) {
        part(
          helmetPart,
          ellipse,
          j === 1 ? shade : helmetColor,
          a * 0.15,
          2.127 - 0.082 * j,
          0.307,
          0.426,
          0.184,
          0.303,
          [0.02, a * 0.394, a * 0.06],
        );
        part(
          helmetPart,
          ellipse,
          j === 1 ? gold : coat,
          a * 0.15,
          2.103 - 0.082 * j,
          0.31,
          0.439,
          0.088,
          0.313,
          [0.02, a * 0.394, a * 0.06],
        );
      }
      part(helmetPart, small, gold, a * 0.231, 2.223, 0.399, 0.055, 0.055, 0.039);
      if (index !== 3) {
        part(
          helmetPart,
          ellipse,
          shade,
          a * 0.168,
          2.41,
          0.349,
          0.052,
          0.304,
          0.053,
          [0.55, a * 0.16, a * 0.2],
        );
        part(
          helmetPart,
          ellipse,
          coat,
          a * 0.168,
          2.41,
          0.371,
          0.033,
          0.24,
          0.046,
          [0.55, a * 0.16, a * 0.2],
        );
      }
      part(
        pilot,
        ellipse,
        shade,
        a * 0.356,
        1.774,
        0.032,
        0.277,
        0.317,
        0.444,
        [0, 0, -a * 0.27],
      );
      part(pilot, ellipse, coat, a * 0.364, 1.799, 0.026, 0.273, 0.257, 0.45, [
        0,
        0,
        -a * 0.27,
      ]);
      part(pilot, ellipse, gold, a * 0.365, 1.741, 0.027, 0.297, 0.072, 0.46, [
        0,
        0,
        -a * 0.27,
      ]);
    }
    part(
      pilot,
      ellipse,
      coat,
      a * 0.345,
      1.702,
      0.042,
      0.246,
      0.29,
      0.403,
      [-0.15, 0, -a * 0.24],
      0.013,
    );
    part(
      pilot,
      ellipse,
      shade,
      a * 0.373,
      1.626,
      -0.122,
      0.236,
      0.234,
      0.409,
      [-0.4, 0, 0],
      0.012,
    );
    part(
      pilot,
      ellipse,
      gold,
      a * 0.369,
      1.576,
      -0.258,
      0.231,
      0.22,
      0.125,
      [-0.37, 0, 0],
    );
    part(
      pilot,
      ellipse,
      ink,
      a * 0.347,
      1.535,
      -0.364,
      0.216,
      0.213,
      0.246,
      [-0.2, 0, 0],
      0.009,
    );
    part(
      pilot,
      hero ? smooth : source("Boot"),
      ink,
      a * 0.392,
      1.303,
      0.091,
      0.229,
      0.519,
      0.422,
      [-0.46, 0, 0],
      0.012,
    );
    part(
      pilot,
      ellipse,
      gold,
      a * 0.425,
      1.278,
      0.086,
      0.209,
      0.128,
      0.368,
      [-0.46, 0, 0],
    );

    const wing = joint(a < 0 ? "Wing_L" : "Wing_R", root, a * 0.285, 1.112, 0);
    const wrist = joint("Wingtip", wing, a * 1.35, 1.14, 0.033);
    const bend: [Joint, (v: T.Vector3) => number] = [
      wrist,
      (v) => smoothstep(abs(v.x), 1.01, 1.66),
    ];
    part(
      wing,
      source("Shoulder"),
      white,
      a * 0.947,
      1.123,
      0.013,
      1.622,
      0.287,
      1.04,
      [0, 0, a * 0.04],
      0.012,
      bend,
    );
    // Staggering the vanes and fanning the tips produces a readable outline
    // both head on and directly behind the player.
    for (let k = 0; k < 11; k++) {
      const u = k / 10,
        main = k < 7;
      const x = 0.467 + 1.79 * u;
      const y = 1.04 + 0.067 * sin(u * PI) - u * u * 0.204;
      const z = 0.209 + 0.297 * u * u;
      const col = main ? (k % 2 || index ? white : pearl) : tip;
      part(
        wing,
        detailed ? source("Feather") : small,
        col,
        a * x,
        y,
        z,
        0.382,
        0.154,
        1.25 - u * 0.367,
        [0.164 - u * 0.27, a * (0.06 + 0.715 * u * u), -a * u * 0.27],
        0.009,
        bend,
      );
      if (k === 7 || k === 8) {
        part(
          wing,
          ellipse,
          k === 7 ? coat : accent,
          a * x,
          y + 0.069,
          z - 0.044,
          0.236,
          0.065,
          0.715,
          [0.1, a * 0.32, -a * u * 0.16],
          0,
          bend,
        );
      }
      if (detailed && k < 9)
        part(
          wing,
          small,
          k >= 7 ? (k === 7 ? coat : tip) : white,
          a * x,
          y + 0.089,
          z - 0.118,
          0.36,
          0.135,
          0.875,
          [0.15, a * 0.28, -a * u * 0.21],
          0,
          bend,
        );
    }
    const leg = joint("Leg", root, a * 0.166, 0.79, 0.292);
    const knee = joint("Knee", leg, a * 0.168, 0.433, 0.3);
    const ankle = joint("Foot", knee, a * 0.176, 0.08, 0.3);
    part(
      leg,
      rod,
      ink,
      a * 0.166,
      0.611,
      0.3,
      0.087,
      0.401,
      0.089,
      [0, 0, 0],
      0.006,
    );
    part(knee, small, ink, a * 0.168, 0.437, 0.3, 0.106, 0.114, 0.11);
    part(
      knee,
      rod,
      ink,
      a * 0.173,
      0.251,
      0.3,
      0.059,
      0.37,
      0.065,
      [0, 0, 0],
      0.005,
    );
    part(knee, rod, gold, a * 0.17, 0.368, 0.3, 0.082, 0.084, 0.085);
    part(ankle, small, ink, a * 0.176, 0.074, 0.3, 0.09, 0.1, 0.118);
    for (const j of [-1, 0, 1]) {
      part(
        ankle,
        rod,
        ink,
        a * 0.176 + j * 0.048,
        0.045,
        0.18,
        0.036,
        0.279,
        0.036,
        [-1.77, 0, -j * 0.387],
      );
    }
    sides.push({ sign: a, wing, wrist, leg, knee, ankle });
  }

  // Adjacent strips share their vertices across the cloth's seams. Each
  // cross-section follows the next scarf joint, so no gaps open as it flaps.
  const length = hero ? 2.43 : 1.53,
    segments = hero ? 12 : 7,
    knot = hero ? -0.17 : 0.17;
  for (let i = 0; i <= segments; i++) {
    const prev = i ? scarf[i - 1] : pilot,
      z = 0.324 + (length * i) / segments;
    scarf.push(joint("Scarf", prev, knot, 1.94, z));
  }
  part(
    pilot,
    ellipse,
    coat,
    knot,
    1.94,
    0.343,
    0.215,
    0.187,
    0.18,
    [0, 0, 0],
    0.011,
  );
  for (let i = 0; i < segments; i++) {
    const color = i === segments - 2 ? gold : coat;
    for (let edge = 0; edge < 4; edge++) {
      const n =
        edge === 0
          ? [0, 1, 0]
          : edge === 1
            ? [1, 0, 0]
            : edge === 2
              ? [0, -1, 0]
              : [-1, 0, 0];
      const start = vertices.length / 3;
      for (let j = 0; j < 4; j++) {
        const a = i + Math.floor(j / 2),
          f = a / segments;
        const k = (edge + (j % 2)) % 4;
        const width = (hero ? 0.153 : 0.12) * (1 - 0.26 * f);
        const top = k < 2,
          left = k === 0 || k === 3;
        uvs.push(f * 2, edge / 4);
        vertices.push(
          knot + (left ? -width : width),
          1.94 + (top ? 0.026 : -0.026),
          0.324 + length * f + (a === segments && left ? 0.078 : 0),
        );
        normals.push(...n);
        ids.push(bones.indexOf(scarf[a]), 0, 0, 0);
        weights.push(1, 0, 0, 0);
        const dye = new T.Color(
          edge % 2 === 1 ? (i === segments - 2 ? lemon : shade) : color,
        );
        colors.push(dye.r, dye.g, dye.b);
        shine.push(0.02);
      }
      triangles.push(
        start,
        start + 2,
        start + 1,
        start + 1,
        start + 2,
        start + 3,
      );
    }
  }

  const hem = vertices.length / 3 - 14;
  triangles.push(hem, hem + 9, hem + 8, hem, hem + 8, hem + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.setAttribute("shine", new T.Float32BufferAttribute(shine, 1));
  g.setIndex(triangles);
  const jacket = new T.MeshToonMaterial({ vertexColors: true, map: detailTex });
  // A soft key light and a narrow cel glint keep the helmet readable
  // against the sky, including when a rider turns away from the sun.
  jacket.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float shine; varying float gloss;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngloss=shine;",
      );
    shader.fragmentShader =
      "varying float gloss;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye=normalize(vViewPosition);
      vec3 h=normalize(eye+vec3(-.6,.76,.35));
      float sheen=smoothstep(.958,.986,dot(h,normal));
      float edge=(1.-smoothstep(.0,.32,abs(dot(eye,normal))))*smoothstep(.14,.57,normal.y);
      outgoingLight+=gloss*(sheen*.44+edge*.27)*vec3(.90,.84,.71);
      #include <opaque_fragment>
    `,
      );
  };
  const mesh = new T.SkinnedMesh(g, jacket);
  mesh.name = "ReyCrane";
  mesh.add(root);
  mesh.bind(new T.Skeleton(bones));
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, 0), 3.7);
  model.add(mesh);
  let vehicleAnim: Rig["vehicleAnim"];
  if (skin.veh >= 8) {
    vehicleAnim = addVehicle(model, skin.veh);
    // Bangau hilang total: leher+kepala+paruh, ekor+badan, sayap, kaki.
    neck.scale.setScalar(0.001);
    tail.scale.setScalar(0.001);
    for (const sd of sides) {
      sd.wing.scale.setScalar(0.001);
      sd.leg.scale.setScalar(0.001);
    }
  }
  if (skin.char >= 8) {
    addCharacter(model, skin.char, seatY);
    // Helm bawaan + mata + ornamen hilang, kepala karakter model beda yang tampil.
    eyes.scale.setScalar(0.001);
    for (const c of crests) c.scale.setScalar(0.001);
  }
  rigs.set(model, {
    index,
    root,
    pilot,
    helmet,
    neck,
    eyes,
    gaze,
    crests,
    tail,
    sides,
    scarf,
    phase: index * 1.4,
    lastTime: -1,
    lean: 0,
    boost: 0,
    speed: 0,
    crouch: 0,
    kick: 0,
    lastSpeed: 0,
    vehicleAnim,
    seatY,
  });
  return model;
}

export function animateRider(model: T.Group, t: number, params: Pose) {
  const rig = rigs.get(model)!;
  const { root, pilot, helmet, neck, tail, scarf, sides } = rig;
  const { steer, speed, drift, air, turbo, slow, detail, hero } = params;
  const dt = rig.lastTime < 0 ? 1 / 60 : clamp(t - rig.lastTime, 0, 0.12);
  rig.lastTime = t;
  const hit = params.impact || 0;
  const acceleration =
    dt > 0 ? clamp((speed - rig.lastSpeed) / (130 * dt), -1, 1) : 0;
  rig.kick += ((hero ? 0 : acceleration) - rig.kick) * (1 - Math.exp(-dt * 11));
  rig.lastSpeed = speed;
  const fly = hero ? 1 : smoothstep(air, 0, 1.35);
  const fast = hero ? 0.68 : clamp(speed / 213, 0, 1);
  const damp = 1 - Math.exp(-dt * 12);
  rig.lean += (steer - rig.lean) * damp;
  rig.speed += (fast - rig.speed) * damp;
  rig.boost += ((turbo > 0 ? 1 : 0) - rig.boost) * damp;
  rig.crouch += (clamp(drift * 3.2, 0, 1) - rig.crouch) * damp;
  const { lean, boost, crouch } = rig;
  const run = rig.speed;
  // Integrate cadence instead of recomputing phase from speed each frame.
  rig.phase += dt * (hero ? 2.45 : 3.8 + run * 5.9 + boost * 2.7 - fly * 4.8);
  const phase = rig.phase,
    beat = sin(phase),
    breath = sin(t * 3 + rig.index);
  const dazed = slow > 0 ? sin(t * 22) * 0.16 : 0;
  const flutter = beat * (0.021 + 0.025 * run) * (1 - fly * 0.56);
  root.position.y = 1.05 - flutter + breath * 0.017 - crouch * 0.05;
  root.rotation.set(
    cos(phase) * 0.034 + 0.058 * boost,
    dazed * 0.43,
    -lean * 0.04 + dazed,
  );
  pilot.rotation.set(
    -0.073 - run * 0.151 - boost * 0.12 - crouch * 0.13 + flutter * 0.74,
    -lean * 0.236,
    -lean * (0.235 + crouch * 0.19) + dazed,
  );
  pilot.position.y = 0.28 + rig.seatY - 0.03 * run + 0.03 * cos(phase - 0.9);
  helmet.rotation.set(
    0.099 + 0.107 * run + 0.055 * cos(phase - 0.7),
    -lean * 0.312 + (hero ? 0.23 : 0.04) * sin(t * 1.93),
    lean * 0.135 + breath * 0.061,
  );
  neck.rotation.set(
    -0.155 * run - 0.229 * boost + 0.057 * sin(phase - 0.52),
    -lean * 0.208,
    -lean * 0.068,
  );
  tail.rotation.set(
    0.044 + 0.102 * cos(phase - 0.45),
    lean * 0.241 + 0.073 * breath,
    0,
  );
  const bounce = hit * sin(t * 34);
  pilot.rotation.x -= 0.064 * rig.kick + 0.31 * hit;
  helmet.rotation.x += 0.112 * hit - 0.077 * rig.kick + 0.064 * fly;
  helmet.rotation.z += 0.236 * bounce;
  root.position.y += hit * 0.117;
  neck.rotation.x += 0.119 * hit;
  if (detail) {
    const blink = (time: number) =>
      1 - 0.917 * Math.max(0, 1 - abs((time % 4.73) - 3.68) / 0.115);
    rig.eyes.scale.y = Math.min(blink(t + rig.index * 0.57), 1 - 0.76 * hit);
    rig.gaze.scale.y = blink(t * 1.18 + rig.index * 0.91);
    if (hero) {
      helmet.rotation.y += 0.32;
      neck.rotation.y += 0.174 + 0.11 * sin(t * 1.63);
    }
    for (let i = 0; i < rig.crests.length; i++) {
      const ear = rig.crests[i],
        soft = rig.index === 5 ? 1 : rig.index === 1 ? 0.4 : 0.1;
      ear.rotation.x =
        (0.206 * run +
          0.11 * sin(phase - i * 0.38) +
          0.21 * boost +
          0.38 * bounce) *
        soft;
      ear.rotation.z = (0.117 * lean + 0.07 * sin(phase * 0.75 + i)) * soft;
    }
  }
  rig.vehicleAnim?.(t, run, phase);
  for (const side of sides) {
    const { sign, wing, wrist, leg, knee, ankle } = side;
    const outer = sign * lean;
    const span = hero
      ? 0.29
      : (0.215 + 0.171 * run) * (1 - 0.73 * fly) * (1 - 0.53 * boost);
    const sweep = hero ? 0.235 : 0.097 + 0.173 * fly + 0.085 * boost;
    const bias = outer * (0.109 + 0.104 * crouch);
    wing.rotation.set(
      0.046 * cos(phase),
      -sign * (0.025 + boost * 0.16 + fly * 0.07),
      sign * (sweep + span * beat - bias + 0.19 * hit),
    );
    wrist.rotation.set(
      0.086 * cos(phase - 0.45),
      sign * (0.03 + 0.086 * run),
      sign * (span * 0.855 * sin(phase - 0.94) + 0.04 + boost * 0.15),
    );
    if (!detail) continue;
    const stride = phase * 1.4 + (sign * PI) / 2;
    const step = sin(stride) * (0.46 * run + 0.047) * (1 - fly);
    const tuck = 0.16 + run * 0.27 + boost * 0.31;
    const fold = 0.13 + Math.max(0, cos(stride)) * 0.48 * run;
    leg.rotation.set(
      (step - tuck) * (1 - fly) - 0.49 * fly,
      0,
      sign * 0.044 + lean * 0.11,
    );
    knee.rotation.set(-fold * (1 - fly) - 1.2 * fly, 0, 0);
    ankle.rotation.set(
      0.03 + step * 0.25 - 1.09 * run - 0.49 * fly,
      sign * 0.087,
      0,
    );
  }
  if (!detail) return;
  for (let i = 0; i < scarf.length; i++) {
    const wave = phase * 1.28 - i * 0.84;
    const bend = (hero ? 0.24 : 0.179) * sin(wave);
    const yaw = 0.113 * cos(wave - 0.62);
    scarf[i].rotation.set(
      i === 0 ? (hero ? 0.13 : 0.1 + 0.26 * run) + bend : bend,
      i === 0 ? (hero ? -0.45 : 0.56) - lean * 0.08 : yaw,
      (hero && i === 0 ? 0.81 : 0) + 0.099 * cos(wave),
    );
  }
}

/** In radians, the downward sweep is strongest just after π. */
export function flapPhase(model: T.Group): number {
  return rigs.get(model)?.phase ?? 0;
}
