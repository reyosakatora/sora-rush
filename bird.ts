import * as T from "three";
import type { Pose } from "./characters";
import { bakeRig } from "./rig";

const { PI, sin, cos, abs } = Math;
const { clamp, smoothstep } = T.MathUtils;
type G = T.Group;
type Point = [number, number, number];
type Side = {
  sign: number;
  shoulder: G;
  wrist: G;
  ankle: G;
  outerTail: G;
  eye: G;
};
type Flight = {
  index: number;
  body: G;
  head: G;
  crest: G;
  tail: G;
  sides: Side[];
  phase: number;
  last: number;
  bank: number;
  glide: number;
  boost: number;
  speed: number;
};
const birds = new WeakMap<G, Flight>();
const ink = 0x171731,
  pearl = 0xfff8dd,
  gold = 0xffb523;
const species = [
  "Phoenix",
  "Raja Udang",
  "Burung Hantu",
  "Elang",
  "Merak",
  "Kakatua",
];
// Head, mantle, flight feathers, accent, bib, bill, crown marking
const plumage = [
  [0xee2937, 0xa50838, 0x65163b, 0xffae19, 0xffe6a3, gold, 0xff8024],
  [0x00c5d5, 0x0071b9, 0x173b78, 0x79fff0, 0xffbe66, 0x293152, 0x14e4f2],
  [0x8c4edc, 0x552c9d, 0x311c65, 0xffc241, 0xffe4cd, gold, 0xd193fa],
  [0xffaf21, 0xc45e19, 0x512639, 0xffde55, 0xfff4da, 0xff931c, 0xf0711e],
  [0x16b868, 0x068f89, 0x0b4367, 0xc4f944, 0xfcf9d1, 0xf7b74b, 0x22e5cd],
  [0xff82b6, 0xe73879, 0x923564, 0xffdf8f, 0xfff7f1, 0x4d2546, 0xffb7e0],
];

const spheres = [
  new T.SphereGeometry(0.5, 6, 4),
  new T.SphereGeometry(0.5, 10, 7),
  new T.SphereGeometry(0.5, 16, 12),
];
const cone = new T.ConeGeometry(0.5, 1, 7).rotateX(-PI / 2);
const diamond = new T.OctahedronGeometry(0.5);
const materials = new Map<number, T.MeshBasicMaterial>();
const white = new T.MeshBasicMaterial({ vertexColors: true });
const blades = new Map<string, T.BufferGeometry>();
function solid(color: number) {
  if (!materials.has(color))
    materials.set(color, new T.MeshBasicMaterial({ color }));
  return materials.get(color)!;
}

// Flattened, cambered feathers with a curling tip. The vertex colours form
// the dark underside and the contrasting band on the primary flight feathers.
function blade(color: number, tip: number, hi: boolean, round: boolean) {
  const key = [color, tip, hi, round].join("/");
  const old = blades.get(key);
  if (old) return old;
  const vertices: number[] = [],
    triangles: number[] = [],
    colors: number[] = [];
  const base = new T.Color(color),
    end = new T.Color(tip),
    c = new T.Color();
  const rows = hi
    ? [0, 0.22, 0.52, 0.71, 0.735, 0.91, 1]
    : [0, 0.34, 0.72, 0.81, 1];
  const sides = hi ? 7 : 5;
  for (let j = 0; j < rows.length; j++) {
    const t = rows[j];
    const radius =
      0.5 *
      Math.max(
        0.015,
        Math.pow(sin(PI * t), round ? 0.45 : 0.74) *
          (round ? 0.8 + t * 0.4 : 1.26 - 0.6 * t),
      );
    for (let i = 0; i < sides; i++) {
      const k = (i * 2 * PI) / sides,
        u = cos(k),
        v = sin(k);
      vertices.push(radius * u, radius * v + 0.6 * t * t, t);
      c.copy(t > 0.72 ? end : base).multiplyScalar(
        (v < -0.1 ? 0.67 : 1) * (1 - 0.18 * abs(u)),
      );
      colors.push(c.r, c.g, c.b);
      if (!j) continue;
      const a = (j - 1) * sides + i,
        b = (j - 1) * sides + ((i + 1) % sides);
      triangles.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  blades.set(key, geo);
  return geo;
}
function joint(parent: G | null, x: number, y: number, z: number) {
  const group = new T.Group();
  group.position.set(x, y, z);
  parent?.add(group);
  return group;
}
export function makeBird(index: number, hero: boolean, detailed: boolean): G {
  const hi = hero || detailed;
  const [coat, mantle, tip, trim, bib, bill, light] = plumage[index];
  const phoenix = index === 0,
    king = index === 1,
    owl = index === 2,
    eagle = index === 3,
    peacock = index === 4,
    cockatoo = index === 5;
  const body = joint(null, 0, 1.35, 0);
  body.name = species[index];
  const sides: Side[] = [];
  function part(
    p: G,
    g: T.BufferGeometry,
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const m = new T.Mesh(g, solid(col));
    m.position.set(x, y, z);
    m.scale.set(w, h, l);
    m.rotation.set(rx, ry, rz);
    p.add(m);
    return m;
  }
  function ball(
    p: G,
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const size = Math.max(w, h, l);
    const level = hi
      ? size > 0.7
        ? 2
        : size > 0.18
          ? 1
          : 0
      : size > 0.72
        ? 1
        : 0;
    return part(p, spheres[level], col, x, y, z, w, h, l, rx, ry, rz);
  }
  function feather(
    p: G,
    base: Point,
    end: Point,
    width: number,
    thick: number,
    col: number,
    edge = col,
    round = false,
    vertical = false,
  ) {
    const g = blade(col, edge, hi, round),
      m = new T.Mesh(g, white);
    const z = new T.Vector3(...end).sub(new T.Vector3(...base)),
      len = z.length();
    z.normalize();
    const ref = vertical ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
    if (abs(ref.dot(z)) > 0.985) ref.set(0, 0, 1);
    const x = ref.cross(z).normalize(),
      y = z.clone().cross(x);
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    m.position.set(...base);
    m.scale.set(width, thick, len);
    p.add(m);
    return m;
  }
  const head = joint(body, 0, 0.39, owl ? -0.56 : -0.69);
  const crest = joint(head, 0, 0.34, -0.03);
  const tail = joint(body, 0, -0.045, 0.48);
  // Teardrop body with pale breast, team colour mantle, and saddle feathers.
  ball(body, mantle, 0, 0, 0, 1.18, 1.1, 1.87, 0.14);
  ball(body, bib, 0, -0.13, -0.17, 1.119, 0.99, 1.61, 0.12);
  ball(body, coat, 0, 0.17, 0.08, 1.06, 0.87, 1.69, 0.2);
  ball(body, tip, 0, 0.265, -0.395, 1.23, 0.41, 0.88, 0.25);
  ball(body, trim, 0, 0.195, -0.428, 1.24, 0.244, 0.907, 0.26);
  part(body, diamond, tip, 0, -0.005, -0.97, 0.35, 0.43, 0.115, -0.25);
  part(body, diamond, trim, 0, -0.005, -1.013, 0.217, 0.28, 0.09, -0.25);
  // Three chevrons facing the chase camera.
  for (let j = 0; j < 3; j++) {
    const z = 0.06 + j * 0.225,
      y = 0.57 - j * 0.057;
    feather(
      body,
      [0, y, z - 0.2],
      [0, y - 0.215, z + 0.44],
      0.54 - 0.055 * j,
      0.123,
      j === 1 ? trim : mantle,
      j === 1 ? light : tip,
    );
  }
  const skull = owl ? 1.26 : king ? 1.0 : 1.12;
  const face = eagle ? pearl : cockatoo ? 0xffdae4 : coat;
  ball(head, face, 0, 0.06, 0, skull, owl ? 1.14 : 1.03, 1.08);
  ball(head, owl ? pearl : bib, 0, -0.122, -0.09, skull * 0.905, 0.74, 0.96);
  ball(head, face, 0, 0.195, 0.046, skull * 1.005, 0.845, 1.04);
  const beakLength = king
    ? 0.83
    : owl
      ? 0.275
      : cockatoo
        ? 0.31
        : phoenix
          ? 0.481
          : 0.365;
  const beakWidth = owl ? 0.215 : king ? 0.24 : 0.328;
  const bottom = king ? 0xff8840 : cockatoo ? ink : 0xcc5015;
  part(
    head,
    cone,
    bottom,
    0,
    -0.09,
    -0.419 - beakLength * 0.45,
    beakWidth * 0.86,
    0.167,
    beakLength * 0.98,
    0.04,
  );
  part(
    head,
    cone,
    bill,
    0,
    -0.028,
    -0.427 - beakLength * 0.47,
    beakWidth,
    king ? 0.2 : 0.244,
    beakLength,
    -0.097,
  );
  if (!king && !owl) {
    ball(head, bill, 0, -0.04, -0.517, beakWidth * 0.85, 0.215, 0.257, 0.16);
    part(
      head,
      cone,
      eagle ? ink : bill,
      0,
      -0.101,
      -0.4 - beakLength * 0.86,
      0.105,
      0.113,
      0.171,
      -0.97,
    );
  }
  for (const s of [-1, 1]) {
    const eyeX = owl ? 0.245 : skull * 0.235;
    const eye = joint(head, s * eyeX, 0.079, owl ? -0.466 : -0.456);
    eye.rotation.y = -s * (owl ? 0.25 : 0.48);
    const r = owl ? 1.18 : 1;
    if (owl) ball(eye, pearl, 0, 0.01, 0.03, 0.527, 0.61, 0.176);
    ball(
      eye,
      tip,
      0,
      0.022,
      0.005,
      0.375 * r,
      0.408 * r,
      0.147,
      0,
      0,
      s * 0.14,
    );
    ball(eye, pearl, 0, 0.012, -0.032, 0.313 * r, 0.335 * r, 0.142);
    ball(eye, ink, -s * 0.014, 0.024, -0.085, 0.246 * r, 0.291 * r, 0.107);
    ball(
      eye,
      owl ? gold : light,
      -s * 0.023,
      -0.01,
      -0.12,
      0.166 * r,
      0.188 * r,
      0.063,
    );
    ball(eye, ink, -s * 0.023, 0.018, -0.136, 0.139 * r, 0.178 * r, 0.058);
    if (hi) {
      ball(eye, 0xffffff, -0.049, 0.076, -0.163, 0.066, 0.079, 0.031);
      ball(eye, pearl, 0.024, -0.038, -0.163, 0.028, 0.028, 0.021);
    }
    if (!owl && !cockatoo)
      ball(
        head,
        eagle ? tip : mantle,
        s * 0.275,
        0.275,
        -0.413,
        0.414,
        0.106,
        0.114,
        0,
        -s * 0.44,
        s * 0.27,
      );
    if (hi || cockatoo)
      ball(
        head,
        cockatoo ? 0xff5d7f : owl ? 0xe3767c : light,
        s * 0.411,
        -0.073,
        -0.336,
        0.143,
        0.098,
        0.064,
        0,
        -s * 0.76,
      );
    // Layered cheek plumes taper toward the nape.
    for (let j = 0; j < (hi ? 3 : 2); j++) {
      feather(
        head,
        [s * 0.398, 0.14 - 0.113 * j, -0.251],
        [s * (0.612 - 0.017 * j), 0.265 - 0.171 * j, 0.45 - 0.072 * j],
        0.257,
        0.137,
        j === 1 ? trim : face,
        j === 1 ? light : mantle,
        false,
        true,
      );
    }
    if (owl) {
      feather(
        crest,
        [s * 0.22, -0.1, -0.041],
        [s * 0.63, 0.55, 0.13],
        0.32,
        0.19,
        tip,
        light,
      );
      feather(
        crest,
        [s * 0.21, -0.045, -0.18],
        [s * 0.552, 0.39, -0.07],
        0.158,
        0.158,
        trim,
        pearl,
      );
    }
    if (phoenix || king || eagle) {
      feather(
        crest,
        [s * 0.133, -0.128, -0.27],
        [
          s * (king ? 0.32 : 0.4),
          king ? 0.276 : eagle ? 0.255 : 0.544,
          king ? 0.914 : 0.673,
        ],
        0.266,
        0.18,
        eagle ? pearl : coat,
        king ? tip : trim,
      );
    }
    const shoulder = joint(body, s * 0.378, 0.09, -0.19);
    const wrist = joint(shoulder, s * 0.826, 0.014, 0.025);
    const wide = owl || peacock,
      span = owl ? 0.912 : king ? 0.964 : phoenix ? 1.038 : 1;
    // The coverts overlap the wrist even at the extremes of the stroke.
    ball(
      shoulder,
      mantle,
      s * 0.492,
      0.009,
      0.11,
      1.42,
      0.373,
      1.144,
      0,
      s * 0.1,
    );
    ball(
      shoulder,
      coat,
      s * 0.503,
      0.086,
      0.029,
      1.33,
      0.291,
      1.031,
      0,
      s * 0.142,
    );
    const secondary = hi ? 6 : 4;
    for (let j = 0; j < secondary; j++) {
      const q = j / (secondary - 1);
      feather(
        shoulder,
        [s * (0.03 + 0.648 * q), 0.033, -0.18],
        [s * (0.16 + 0.939 * q), -0.11 + 0.08 * q, 1.07 - 0.18 * q],
        hi ? 0.355 : 0.429,
        0.151,
        j % 2 ? coat : light,
        wide ? tip : mantle,
        true,
      );
    }
    const n = hi ? 9 : 6;
    for (let j = 0; j < n; j++) {
      const q = j / (n - 1);
      const ex = (1.416 - 0.954 * q * q + 0.063 * sin(q * PI)) * span;
      const ez = -0.32 + (wide ? 1.42 : 1.15) * q + 0.285 * sin(q * PI);
      const y = 0.115 - 0.226 * q + 0.058 * cos(PI * q);
      const bright = phoenix
        ? 0xff751c
        : king
          ? coat
          : cockatoo
            ? 0xffc0d0
            : light;
      feather(
        wrist,
        [s * (0.081 - 0.16 * q), 0.006, -0.29 + q * 0.5],
        [s * ex, y, ez],
        hi ? 0.36 : 0.47,
        0.146,
        j % 2 ? bright : coat,
        j === 0 ? trim : tip,
        wide,
      );
    }
    ball(
      wrist,
      coat,
      s * 0.298,
      0.09,
      -0.021,
      1.095,
      0.249,
      0.792,
      0,
      s * 0.14,
    );
    for (let j = 0; j < (hi ? 5 : 3); j++) {
      const f = j / (hi ? 4 : 2);
      feather(
        wrist,
        [s * 0.01, 0.12, -0.29 + 0.291 * f],
        [s * (1.056 - 0.589 * f), 0.151 - 0.13 * f, -0.236 + f * 0.899],
        hi ? 0.316 : 0.421,
        0.115,
        j % 2 ? light : coat,
        trim,
        true,
      );
    }
    if (hi) {
      feather(
        shoulder,
        [0, 0.157, -0.288],
        [s * 1.05, 0.155, -0.307],
        0.204,
        0.107,
        trim,
        pearl,
      );
      feather(
        wrist,
        [-s * 0.043, 0.17, -0.321],
        [s * 0.981, 0.185, -0.294],
        0.099,
        0.082,
        trim,
        pearl,
      );
    }
    const ankle = joint(body, s * 0.217, -0.348, 0.174);
    ball(ankle, mantle, 0, -0.104, 0.052, 0.281, 0.377, 0.349, -0.48);
    ball(ankle, bill, 0, -0.269, 0.166, 0.126, 0.42, 0.122, -0.62);
    ball(ankle, gold, 0, -0.415, 0.238, 0.222, 0.179, 0.269);
    for (let j = -1; j < 2; j++) {
      part(
        ankle,
        cone,
        tip,
        j * 0.078,
        -0.455,
        0.132,
        0.065,
        0.09,
        0.171,
        -0.364,
        -j * 0.197,
      );
    }
    const outerTail = joint(tail, s * 0.096, 0, 0.042);
    for (let j = 0; j < (hi ? 3 : 2); j++) {
      const length =
        (phoenix
          ? 1.59
          : king
            ? 0.978
            : owl
              ? 0.808
              : peacock
                ? 1.263
                : 1.109) -
        0.181 * j;
      const w =
        (phoenix
          ? 0.401
          : king
            ? 0.258
            : owl
              ? 0.285
              : peacock
                ? 0.313
                : 0.333) +
        j * (peacock ? 0.322 : 0.142);
      const hue = phoenix ? 0xff741a : peacock ? 0x00848c : coat;
      feather(
        outerTail,
        [0, 0, 0],
        [s * w, -0.19 - j * 0.013, length],
        0.399,
        0.117,
        j % 2 ? mantle : hue,
        peacock ? trim : tip,
        true,
      );
      if (peacock || phoenix) {
        const x = s * w * 0.839,
          z = length * 0.838;
        ball(
          outerTail,
          peacock ? trim : gold,
          x,
          -0.083 - j * 0.017,
          z,
          0.204,
          0.082,
          0.309,
          0.115,
          s * 0.38,
        );
        if (peacock)
          ball(
            outerTail,
            tip,
            x,
            -0.048 - j * 0.017,
            z,
            0.116,
            0.066,
            0.201,
            0.115,
            s * 0.38,
          );
      }
    }
    sides.push({ sign: s, shoulder, wrist, ankle, outerTail, eye });
  }
  feather(
    tail,
    [0, 0.02, 0],
    [0, -0.105, phoenix ? 1.692 : owl ? 0.84 : 1.17],
    0.51,
    0.205,
    light,
    trim,
    true,
  );
  if (phoenix || king || eagle) {
    feather(
      crest,
      [0, -0.023, -0.394],
      [0, king ? 0.337 : eagle ? 0.29 : 0.682, king ? 1.019 : 0.654],
      0.333,
      0.231,
      eagle ? pearl : light,
      king ? mantle : trim,
    );
    part(head, diamond, trim, 0, 0.363, -0.4, 0.136, 0.248, 0.097, -0.33);
  }
  if (cockatoo) {
    for (let j = -2; j <= 2; j++) {
      feather(
        crest,
        [j * 0.06, -0.154, -0.255],
        [j * 0.189, 0.717 - 0.102 * abs(j), 0.421],
        0.214,
        0.164,
        j % 2 ? light : coat,
        j % 2 ? trim : mantle,
        true,
      );
    }
  }
  if (peacock)
    for (let j = -1; j < 2; j++) {
      const x = j * 0.224,
        y = 0.515 - 0.063 * abs(j);
      feather(crest, [j * 0.043, 0, 0], [x, y, 0.193], 0.061, 0.059, tip);
      ball(
        crest,
        0x008480,
        x,
        y,
        0.193,
        0.181,
        0.235,
        0.164,
        0.355,
        0,
        -j * 0.41,
      );
      ball(crest, trim, x, y - 0.009, 0.128, 0.116, 0.134, 0.072);
    }
  const baked = bakeRig(body);
  birds.set(baked, {
    index,
    body,
    head,
    tail,
    crest,
    sides,
    phase: index * 0.946,
    last: -1,
    bank: 0,
    speed: hero ? 0.64 : 0,
    glide: 0,
    boost: 0,
  });
  return baked;
}

export function animateBird(group: G, t: number, pose: Pose) {
  const b = birds.get(group)!;
  const { body, head, tail, crest, index } = b;
  const dt = b.last < 0 ? 1 / 60 : clamp(t - b.last, 0, 0.097);
  b.last = t;
  const lerp = 1 - Math.exp(-dt * 11);
  const { steer, speed, hero, air, turbo, drift, slow } = pose;
  const hit = pose.impact ?? 0;
  b.speed += (clamp(speed / 213, 0, 1) - b.speed) * lerp;
  b.bank += (steer - b.bank) * lerp;
  b.boost += ((turbo > 0 ? 1 : 0) - b.boost) * lerp;
  b.glide += ((hero ? 0 : smoothstep(air, 0, 1.15)) - b.glide) * lerp;
  const { bank, glide, boost, speed: v } = b;
  b.phase +=
    dt *
    (hero ? 3.14 : 5.2 + v * 3.4 + boost * 2.2 - glide * 4.4) *
    (index === 1 ? 1.17 : index === 2 ? 0.884 : 1);
  const p = b.phase,
    beat = sin(p),
    swell = sin(t * 2.5 + index),
    banked = clamp(drift * 2.7, 0, 1);
  const amplitude =
    (hero ? 0.355 : 0.383 - 0.059 * v) *
    (1 - 0.69 * glide) *
    (1 - 0.53 * boost);
  const daze = slow ? 0.119 * sin(t * 25) : 0;
  body.position.y =
    1.35 +
    0.027 * swell -
    0.148 * boost -
    0.057 * beat * (1 - glide) +
    0.146 * hit;
  body.rotation.set(
    0.052 * cos(p) - 0.085 * v - 0.11 * boost + 0.24 * hit,
    daze,
    -bank * 0.065 + daze,
  );
  head.rotation.set(
    0.072 * v + 0.056 * sin(p - 0.51) + 0.072 * boost,
    hero ? 0.39 + 0.145 * sin(t * 1.34) : -0.36 * bank,
    0.082 * swell + 0.156 * bank + hit * 0.3 * sin(28 * t),
  );
  head.position.y = 0.39 + 0.041 * cos(p - 0.47) - 0.083 * boost;
  crest.rotation.set(
    0.19 * boost + 0.088 * sin(p - 0.69) + 0.08 * v,
    bank * 0.092,
    0.119 * swell + 0.161 * hit,
  );
  tail.rotation.set(
    0.093 + 0.116 * cos(p - 0.4) - 0.127 * glide,
    bank * 0.368 + 0.055 * swell,
    0.158 * bank,
  );
  const blink =
    1 -
    0.925 * Math.max(0, 1 - abs(((t + index * 0.417) % 4.5) - 2.24) / 0.102);
  for (const { sign: s, shoulder, wrist, outerTail, eye, ankle } of b.sides) {
    const bias = s * bank * (0.097 + 0.087 * banked);
    shoulder.rotation.set(
      0.062 * cos(p),
      -s * (0.048 + boost * 0.29 + glide * 0.103),
      s * (0.156 + beat * amplitude + 0.101 * glide - bias + 0.202 * hit),
    );
    wrist.rotation.set(
      0.115 * cos(p - 0.61),
      -s * (0.048 + boost * 0.119),
      s * (0.066 + 0.806 * amplitude * sin(p - 0.96) - bias * 0.32),
    );
    ankle.rotation.set(
      -0.35 -
        0.528 * v -
        0.41 * glide -
        0.187 * boost +
        0.093 * sin(p + s * 0.6),
      s * 0.098,
      s * 0.099,
    );
    outerTail.rotation.set(
      0.052 * cos(p - 0.85),
      s * (0.108 * glide - 0.129 * boost + 0.052 * cos(p)),
      s * 0.073 * beat,
    );
    eye.scale.y = Math.min(blink, 1 - 0.75 * hit);
  }
}

export function phaseBird(group: G) {
  return birds.get(group)?.phase ?? 0;
}
