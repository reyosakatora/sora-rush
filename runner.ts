import * as T from "three";
import type { Pose } from "./characters";
import { bakeRig } from "./rig";

const { PI, cos, sin, atan2, acos, hypot } = Math;
const { smoothstep, lerp, clamp } = T.MathUtils;
const tau = 2 * PI;
const midnight = 0x141d37,
  ink = 0x111730,
  sun = 0xffbc36,
  light = 0xffedb5,
  cream = 0xfffbec;
// Jacket, shadow, hair, sunlit locks, skin and eye.
const teams = [
  [0xf52c28, 0x981634, 0x1d2541, 0x393e5b, 0xffbb87, 0x97502b],
  [0x00c5cc, 0x11608a, 0x12375a, 0x087189, 0xf5ab77, 0x008ca8],
  [0xa05bed, 0x632589, 0x30204f, 0x643978, 0xffc7a2, 0x7646d2],
  [0xffaf14, 0xb34618, 0x522733, 0x993c26, 0xd58455, 0x984f2b],
  [0x40c978, 0x10694d, 0x1d3039, 0x21534c, 0xf8ab74, 0x00835f],
  [0xf84681, 0xa82258, 0x6a2846, 0xc8416b, 0xffbc9b, 0xad3259],
];
type G = T.Group;
type LegArm = {
  side: number;
  thigh: G;
  calf: G;
  boot: G;
  arm: G;
  forearm: G;
  hand: G;
};
type Rig = {
  pelvis: G;
  body: G;
  head: G;
  eyes: G;
  limbs: LegArm[];
  ties: G[][];
  hat: G;
  index: number;
  last: number;
  phase: number;
  lean: number;
  stride: number;
  fly: number;
};
const rigs = new WeakMap<G, Rig>();
const cube = new T.BoxGeometry();
const pin = new T.ConeGeometry(0.5, 1, 7);
const gem = new T.OctahedronGeometry(0.5);
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 16).rotateX(PI / 2);
const hat = new T.ConeGeometry(0.5, 1, 18);
const ring = new T.TorusGeometry(0.467, 0.033, 5, 21);
const crescent = new T.TorusGeometry(0.42, 0.095, 6, 18, PI * 1.14).rotateZ(
  0.93 * PI,
);
const spheres = [
  new T.SphereGeometry(0.5, 7, 5),
  new T.SphereGeometry(0.5, 10, 7),
  new T.SphereGeometry(0.5, 14, 10),
  new T.SphereGeometry(0.5, 22, 14),
];
const cuffs = [
  new T.CylinderGeometry(0.49, 0.5, 1, 8),
  new T.CylinderGeometry(0.49, 0.5, 1, 14),
];
const cloth = [
  new T.CylinderGeometry(0.5, 0.38, 1, 9),
  new T.CylinderGeometry(0.5, 0.38, 1, 16),
];
const materials = new Map<number, T.MeshToonMaterial>();

function joint(parent: G, x: number, y: number, z: number, name: string) {
  const g = new T.Group();
  g.name = name;
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}

export function makeRunner(index: number, hero: boolean, detailed: boolean): G {
  const [coat, shade, hair, gloss, skin, iris] = teams[index];
  const detail = detailed || hero;
  const bead = spheres[detail ? 1 : 0],
    orb = spheres[detail ? 2 : 0],
    round = spheres[detail ? 3 : 1],
    band = cuffs[+detail],
    lapel = cloth[+detail];
  const accent = index === 3 ? 0xff6532 : sun;
  function part(
    parent: G,
    geo: T.BufferGeometry,
    col: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (!materials.has(col))
      materials.set(col, new T.MeshToonMaterial({ color: col }));
    const m = new T.Mesh(geo, materials.get(col)!);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }
  const root = new T.Group();
  root.name = "Sprint";
  const pelvis = joint(root, 0, 1.049, 0, "Waist");
  const body = joint(pelvis, 0, 0.03, 0, "Chest");
  const head = joint(body, 0, 0.71, -0.028, "Head");
  const face = joint(head, 0, 0.352, 0, "Face");
  const eyes = joint(face, 0, -0.045, 0, "Blink");
  const crest = joint(face, 0, 0.278, 0.01, "Headpiece");
  const limbs: LegArm[] = [];
  const ties: G[][] = [];
  // Tailored short jacket with crossed collar, belt and racing bib.
  part(pelvis, orb, midnight, 0, 0.015, 0, 0.532, 0.35, 0.406);
  part(body, lapel, coat, 0, 0.377, 0, 0.65, 0.567, 0.47);
  part(body, orb, coat, 0, 0.594, -0.02, 0.68, 0.276, 0.448);
  part(body, orb, midnight, 0, 0.565, -0.167, 0.354, 0.267, 0.16);
  part(body, band, midnight, 0, 0.131, 0, 0.565, 0.134, 0.448);
  part(body, band, accent, 0, 0.171, 0, 0.575, 0.039, 0.452);
  part(body, cube, ink, 0, 0.134, -0.235, 0.19, 0.107, 0.04);
  part(body, gem, sun, 0, 0.134, -0.27, 0.138, 0.101, 0.039);
  part(body, band, skin, 0, 0.714, -0.025, 0.281, 0.26, 0.25);
  // White roundel and individually numbered back.
  part(body, disc, shade, 0, 0.408, 0.209, 0.41, 0.41, 0.042);
  part(body, disc, cream, 0, 0.408, 0.24, 0.347, 0.347, 0.036);
  const digits = ["bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd"][index];
  for (const k of digits) {
    const hor = "agd".includes(k);
    const x = hor ? 0 : "bc".includes(k) ? 0.052 : -0.052;
    const y =
      k === "a"
        ? 0.099
        : k === "d"
          ? -0.099
          : k === "g"
            ? 0
            : "bf".includes(k)
              ? 0.05
              : -0.05;
    part(
      body,
      cube,
      midnight,
      x,
      0.408 + y,
      0.264,
      hor ? 0.134 : 0.039,
      hor ? 0.037 : 0.118,
      0.02,
    );
  }
  part(body, orb, shade, 0, 0.68, 0, 0.742, 0.252, 0.58);
  part(body, orb, coat, 0, 0.713, -0.02, 0.752, 0.228, 0.61);
  part(body, band, accent, 0, 0.677, -0.02, 0.748, 0.035, 0.61);
  for (const s of [-1, 1]) {
    part(
      body,
      cube,
      shade,
      s * 0.101,
      0.487,
      -0.22,
      0.087,
      0.4,
      0.037,
      -0.178,
      0,
      -s * 0.54,
    );
    part(
      body,
      cube,
      light,
      s * 0.077,
      0.485,
      -0.246,
      0.041,
      0.378,
      0.02,
      -0.143,
      0,
      -s * 0.54,
    );
    part(
      body,
      cube,
      shade,
      s * 0.256,
      0.343,
      -0.006,
      0.054,
      0.4,
      0.177,
      0,
      0,
      -s * 0.14,
    );
    if (detail)
      part(
        body,
        gem,
        sun,
        s * 0.238,
        0.531,
        0.178,
        0.076,
        0.172,
        0.07,
        0,
        s * 0.38,
        s * 0.43,
      );
    const tie = joint(body, s * 0.203, 0.68, 0.213, "Sash");
    const chain = [tie];
    const n = s < 0 ? 8 : 5;
    const l = s < 0 ? 0.224 : 0.18;
    for (let i = 0; i < n; i++) {
      const j = i ? joint(chain[i - 1], 0, 0, l, "Ribbon") : tie;
      if (i) chain.push(j);
      const w = (s < 0 ? 0.165 : 0.106) * (1 - (i / n) * 0.45);
      part(
        j,
        cube,
        i === n - 2 ? sun : i === n - 1 ? shade : coat,
        0,
        0,
        l * 0.5,
        0.043,
        w,
        l + 0.024,
      );
      if (detail)
        part(j, cube, shade, 0, -w * 0.45, l * 0.5, 0.044, 0.019, l + 0.025);
    }
    ties.push(chain);
  }
  // Chibi face and layered, wind-swept fringe.
  part(face, round, skin, 0, 0, -0.027, 0.937, 0.887, 0.876);
  part(face, round, hair, 0, 0.099, 0.098, 1.015, 0.973, 0.927);
  part(face, orb, hair, 0, 0.269, -0.02, 1.006, 0.631, 0.946);
  part(face, bead, 0xe68860, 0, -0.107, -0.463, 0.051, 0.035, 0.038);
  part(
    face,
    bead,
    0x803744,
    0,
    -0.195,
    -0.419,
    0.138,
    0.04,
    0.027,
    -0.47,
    0,
    0.09,
  );
  if (detail)
    part(
      face,
      bead,
      cream,
      0,
      -0.189,
      -0.434,
      0.105,
      0.018,
      0.024,
      -0.47,
      0,
      0.09,
    );
  for (const s of [-1, 1]) {
    const ry = -s * 0.382;
    part(face, bead, skin, s * 0.449, -0.055, 0.019, 0.19, 0.195, 0.146);
    part(face, bead, 0xc46754, s * 0.501, -0.045, -0.022, 0.08, 0.113, 0.09);
    part(face, gem, sun, s * 0.492, -0.154, -0.017, 0.063, 0.133, 0.067);
    part(eyes, orb, ink, s * 0.176, 0.003, -0.432, 0.193, 0.235, 0.093, 0, ry);
    part(
      eyes,
      orb,
      cream,
      s * 0.176,
      -0.007,
      -0.44,
      0.179,
      0.209,
      0.095,
      0,
      ry,
    );
    part(
      eyes,
      orb,
      midnight,
      s * 0.169,
      0.003,
      -0.474,
      0.124,
      0.193,
      0.065,
      0,
      ry,
    );
    part(
      eyes,
      bead,
      iris,
      s * 0.17,
      -0.021,
      -0.492,
      0.095,
      0.134,
      0.044,
      0,
      ry,
    );
    part(eyes, bead, ink, s * 0.172, 0.009, -0.499, 0.066, 0.135, 0.041, 0, ry);
    part(
      eyes,
      bead,
      cream,
      s * 0.174 - 0.019,
      0.044,
      -0.52,
      0.045,
      0.054,
      0.025,
      0,
      ry,
    );
    if (detail)
      part(
        eyes,
        bead,
        light,
        s * 0.178 + 0.015,
        -0.061,
        -0.51,
        0.026,
        0.027,
        0.02,
        0,
        ry,
      );
    part(
      face,
      bead,
      hair,
      s * 0.179,
      0.095,
      -0.451,
      0.217,
      0.045,
      0.041,
      0,
      ry,
      s * 0.219,
    );
    part(
      face,
      bead,
      0xeb765b,
      s * 0.282,
      -0.135,
      -0.361,
      0.118,
      0.035,
      0.03,
      0,
      -s * 0.59,
      s * 0.29,
    );
    part(
      face,
      bead,
      hair,
      s * 0.406,
      0.092,
      -0.198,
      0.161,
      0.368,
      0.311,
      -0.22,
      -s * 0.28,
      s * 0.141,
    );
    // Wind pulls a fan of pointed locks over the nape.
    for (let k = 0; k < 4; k++) {
      const level = k * 0.114 - 0.09;
      part(
        face,
        pin,
        k === 1 ? gloss : hair,
        s * (0.291 + 0.041 * cos(1.3 * k)),
        level,
        0.368,
        0.317,
        0.493,
        0.264,
        1.91 - k * 0.218,
        0,
        -s * (0.47 + 0.082 * k),
      );
    }
    part(
      face,
      pin,
      hair,
      s * 0.298,
      0.307,
      -0.26,
      0.292,
      0.321,
      0.335,
      -2.61,
      0,
      -0.44,
    );
    part(
      face,
      pin,
      hair,
      s * 0.125,
      0.378,
      0.253,
      0.441,
      0.674,
      0.412,
      1.093,
      0,
      -s * 0.264,
    );
    part(
      face,
      pin,
      gloss,
      s * 0.212,
      0.363,
      0.19,
      0.164,
      0.639,
      0.241,
      1.14,
      0,
      -s * 0.277,
    );
    part(
      face,
      pin,
      hair,
      s * 0.138,
      -0.124,
      0.35,
      0.341,
      0.504,
      0.269,
      2.1,
      0,
      -s * 0.43,
    );
  }
  part(face, band, shade, 0, 0.226, 0.007, 1.054, 0.151, 1.036, 0.025);
  part(face, band, coat, 0, 0.245, 0.007, 1.062, 0.127, 1.05, 0.025);
  part(face, band, sun, 0, 0.198, 0.007, 1.063, 0.018, 1.052, 0.025);
  part(face, disc, midnight, 0, 0.244, -0.514, 0.221, 0.214, 0.058);
  part(face, disc, sun, 0, 0.244, -0.546, 0.188, 0.18, 0.035);
  part(face, gem, coat, 0, 0.244, -0.572, 0.105, 0.129, 0.033);
  part(face, bead, coat, 0, 0.229, 0.529, 0.204, 0.172, 0.177);
  for (let s of [-1, 1])
    part(
      face,
      pin,
      shade,
      s * 0.132,
      0.221,
      0.61,
      0.112,
      0.35,
      0.143,
      1.75,
      0,
      -s * 0.61,
    );
  switch (index) {
    case 0:
      part(crest, crescent, sun, 0, 0.124, -0.464, 0.501, 0.45, 0.421);
      part(crest, gem, light, 0, 0.043, -0.489, 0.117, 0.235, 0.064);
      break;
    case 1:
      for (const s of [-1, 1]) {
        part(crest, bead, ink, s * 0.473, -0.093, -0.011, 0.172, 0.355, 0.242);
        part(crest, bead, coat, s * 0.54, -0.093, -0.011, 0.103, 0.288, 0.172);
        part(
          crest,
          pin,
          0x68f9e6,
          s * 0.532,
          0.126,
          0.118,
          0.17,
          0.695,
          0.213,
          0.97,
          0,
          -s * 0.22,
        );
        part(
          crest,
          pin,
          shade,
          s * 0.541,
          0.096,
          0.151,
          0.185,
          0.64,
          0.244,
          1.3,
          0,
          -s * 0.31,
        );
      }
      break;
    case 2:
      for (const s of [-1, 1]) {
        part(
          crest,
          pin,
          ink,
          s * 0.314,
          0.213,
          -0.08,
          0.389,
          0.471,
          0.336,
          0,
          0,
          -0.42 * s,
        );
        part(
          crest,
          pin,
          coat,
          s * 0.322,
          0.213,
          -0.156,
          0.264,
          0.321,
          0.247,
          0,
          0,
          -0.42 * s,
        );
        part(
          crest,
          pin,
          0xff91b7,
          s * 0.327,
          0.201,
          -0.232,
          0.16,
          0.228,
          0.124,
          0,
          0,
          -0.42 * s,
        );
      }
      break;
    case 3:
      part(crest, hat, 0xffca53, 0, 0.289, 0.027, 1.464, 0.447, 1.394, 0.077);
      part(
        crest,
        ring,
        shade,
        0,
        0.07,
        0.019,
        1.49,
        1.417,
        0.98,
        PI / 2 + 0.077,
      );
      part(crest, hat, shade, 0, 0.479, 0.03, 0.423, 0.157, 0.451, 0.077);
      break;
    case 4:
      for (const s of [-1, 1]) {
        part(
          crest,
          bead,
          light,
          s * 0.339,
          0.241,
          -0.038,
          0.122,
          0.574,
          0.125,
          0.11,
          0,
          -0.66 * s,
        );
        part(
          crest,
          bead,
          sun,
          s * 0.404,
          0.337,
          -0.03,
          0.076,
          0.379,
          0.079,
          -0.04,
          0,
          0.21 * s,
        );
        part(
          crest,
          pin,
          light,
          s * 0.521,
          0.408,
          -0.041,
          0.095,
          0.215,
          0.081,
          -0.06,
          0,
          -0.11 * s,
        );
        part(
          crest,
          bead,
          coat,
          s * 0.476,
          0.064,
          -0.048,
          0.312,
          0.109,
          0.171,
          0,
          0,
          0.46 * s,
        );
      }
      break;
    case 5:
      for (const s of [-1, 1]) {
        part(
          crest,
          orb,
          cream,
          s * 0.224,
          0.313,
          -0.014,
          0.242,
          0.708,
          0.172,
          0.365,
          0,
          -s * 0.374,
        );
        part(
          crest,
          bead,
          0xff79a7,
          s * 0.228,
          0.31,
          -0.094,
          0.149,
          0.529,
          0.068,
          0.365,
          0,
          -s * 0.374,
        );
        part(crest, bead, hair, s * 0.437, -0.108, 0.228, 0.36, 0.359, 0.384);
        part(
          crest,
          ring,
          sun,
          s * 0.424,
          -0.117,
          0.23,
          0.365,
          0.36,
          0.793,
          0.02,
          (s * PI) / 2,
        );
      }
  }
  for (const s of [-1, 1]) {
    const thigh = joint(pelvis, s * 0.161, 0, 0, "Hip");
    const calf = joint(thigh, 0, -0.46, 0, "Knee");
    const boot = joint(calf, 0, -0.46, 0, "Shoe");
    part(thigh, orb, midnight, 0, -0.196, 0, 0.287, 0.59, 0.312);
    part(thigh, lapel, shade, 0, -0.112, 0, 0.309, 0.245, 0.355);
    part(thigh, band, coat, 0, -0.209, 0, 0.265, 0.051, 0.326);
    part(calf, bead, midnight, 0, -0.15, 0, 0.23, 0.54, 0.231);
    part(calf, bead, ink, 0, 0, -0.063, 0.249, 0.268, 0.206);
    part(calf, gem, accent, 0, 0.017, -0.166, 0.152, 0.151, 0.033);
    part(calf, band, cream, 0, -0.327, 0, 0.206, 0.224, 0.205);
    part(calf, band, shade, 0, -0.244, 0, 0.212, 0.049, 0.216);
    if (detail) part(calf, band, midnight, 0, -0.292, 0, 0.208, 0.024, 0.208);
    part(boot, bead, midnight, 0, -0.087, -0.071, 0.248, 0.111, 0.437);
    part(boot, orb, cream, 0, -0.056, -0.072, 0.272, 0.106, 0.461);
    part(boot, orb, coat, 0, 0.012, -0.066, 0.262, 0.194, 0.44);
    part(boot, band, ink, 0, 0.06, 0.012, 0.232, 0.124, 0.236);
    part(boot, cube, accent, 0, 0.016, 0.133, 0.097, 0.083, 0.045);
    part(boot, bead, cream, 0, 0.046, -0.175, 0.253, 0.067, 0.088, 0.47);
    const arm = joint(body, s * 0.331, 0.583, 0, "Shoulder");
    const forearm = joint(arm, 0, -0.356, 0, "Elbow");
    const hand = joint(forearm, 0, -0.31, 0, "Hand");
    part(arm, orb, coat, 0, -0.059, 0, 0.323, 0.368, 0.341);
    part(arm, band, shade, 0, -0.162, 0, 0.266, 0.072, 0.287);
    part(arm, band, sun, 0, -0.17, 0, 0.272, 0.024, 0.293);
    part(arm, bead, skin, 0, -0.269, 0, 0.199, 0.351, 0.193);
    part(forearm, bead, midnight, 0, -0.105, 0, 0.217, 0.389, 0.211);
    part(forearm, band, cream, 0, -0.198, 0, 0.218, 0.14, 0.212);
    part(forearm, band, coat, 0, -0.242, 0, 0.24, 0.071, 0.232);
    part(hand, bead, skin, 0, -0.064, -0.013, 0.245, 0.253, 0.232);
    part(hand, bead, skin, -s * 0.083, -0.058, -0.084, 0.129, 0.144, 0.123);
    part(hand, bead, ink, s * 0.049, -0.051, 0.032, 0.205, 0.226, 0.209);
    part(hand, gem, sun, s * 0.146, -0.071, 0.033, 0.059, 0.131, 0.137);
    limbs.push({ side: s, thigh, calf, boot, arm, forearm, hand });
  }
  const model = bakeRig(root);
  rigs.set(model, {
    pelvis,
    body,
    head,
    eyes,
    limbs,
    ties,
    hat: crest,
    index,
    last: -1,
    phase: hero ? 0.72 : tau * (index * 0.143),
    lean: 0,
    stride: 0,
    fly: 0,
  });
  return model;
}

// One cycle per leg, with contact at phase zero. Boot coordinates in the
// runner's sagital plane. A flexed trailing ankle clears the deck at toe-off.
const step = [
  [-0.336, 0.158, 0.104],
  [-0.117, 0.143, 0],
  [0.104, 0.143, 0],
  [0.343, 0.189, -0.232],
  [0.584, 0.356, -0.852],
  [0.663, 0.594, -1.34],
  [0.432, 0.753, -1.46],
  [0.051, 0.674, -1.11],
  [-0.301, 0.484, -0.373],
  [-0.456, 0.274, 0.094],
];
function gait(t: number, k: number) {
  const integral = Math.floor(t),
    u = t - integral;
  const a = step[(integral + 9) % 10][k],
    b = step[integral % 10][k];
  const c = step[(integral + 1) % 10][k],
    d = step[(integral + 2) % 10][k];
  return (
    b +
    0.5 *
      u *
      (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
  );
}

export function animateRunner(group: G, t: number, pose: Pose) {
  const r = rigs.get(group)!;
  const { body, head, limbs, ties, eyes, pelvis, index } = r;
  const dt =
    r.last < 0 || t - r.last > 0.25 ? 1 / 60 : clamp(t - r.last, 0, 0.066);
  r.last = t;
  const normal = pose.speed / 213;
  const hero = pose.hero;
  const dash = pose.turbo > 0 ? 1 : 0;
  const impact = pose.impact || 0;
  const turn = pose.steer;
  const drift = pose.drift ? 1 : 0;
  const target = hero ? 1 : smoothstep(pose.speed, 0, 65);
  r.stride = lerp(r.stride, target, hero ? 1 : 1 - Math.exp(-dt * 15));
  r.lean = lerp(r.lean, turn * (0.198 + drift * 0.154), 1 - Math.exp(-dt * 10));
  r.fly = lerp(r.fly, smoothstep(pose.air, 0.01, 0.74), 1 - Math.exp(-dt * 16));
  const { lean, fly } = r;
  const run = r.stride;
  // Keep steps readable even at arcade turbo speeds.
  const rate = hero ? 0.95 : 1.04 + Math.sqrt(normal) * 1.62 + dash * 0.11;
  r.phase = (r.phase + dt * tau * rate * run * (1 - fly * 0.9)) % tau;
  const phase = r.phase;
  const swing = cos(phase + 0.32);
  const stride = run * (1 - drift * 0.28) * (1 - fly);
  const sway = sin(phase * 2);
  const height =
    lerp(1.047 + 0.008 * sin(3 * t), 0.964 - 0.043 * sway, run) -
    drift * 0.077 -
    impact * 0.1;
  const pitch =
    0.079 +
    run * 0.201 +
    dash * 0.097 +
    0.07 * drift +
    0.085 * fly -
    0.18 * impact;
  pelvis.position.set(0, height, 0);
  pelvis.rotation.y = hero ? 0.145 : 0;
  body.rotation.set(
    -pitch,
    -0.203 * stride * swing - lean * 0.25,
    -lean + stride * 0.044 * sin(phase) + sin(t * 39) * 0.101 * impact,
  );
  head.rotation.set(
    pitch * 0.69 + 0.046 * run * sway + 0.111 * impact,
    (hero ? 0.316 : 0) + 0.139 * stride * swing - 0.24 * turn,
    lean * 0.41 - 0.032 * sin(phase),
  );
  const blink = (t * 0.309 + index * 0.17) % 1;
  eyes.scale.y = 1 - 0.936 * Math.max(0, 1 - Math.abs(blink - 0.69) * 48);
  r.hat.rotation.x =
    0.066 * sin(phase * 2 - 0.45) * run + 0.03 * sin(t * 4) + 0.09 * impact;
  for (const { side: s, thigh, calf, boot, arm, forearm, hand } of limbs) {
    const f = ((phase / tau + (s > 0 ? 0 : 0.5)) % 1) * 10;
    const rear = s * swing;
    let z = lerp(0.072 * s, gait(f, 0), run);
    let y = lerp(0.143, gait(f, 1), run);
    let pitchShoe = lerp(0, gait(f, 2), run);
    z = lerp(z, s < 0 ? -0.295 : 0.661, fly);
    y = lerp(y, s < 0 ? 0.684 : 0.422, fly);
    pitchShoe = lerp(pitchShoe, s < 0 ? -0.427 : -1.17, fly);
    // Resolve the knee hinge from ankle target and equal thigh / shin lengths.
    const dy = height - y;
    const flex = acos(clamp(hypot(z, dy) / 0.92, 0, 1));
    const thighAngle = atan2(-z, dy) + flex;
    thigh.rotation.set(
      thighAngle,
      s * 0.078,
      -lean * 0.19 + s * (0.094 + drift * 0.22 + 0.15 * fly),
    );
    calf.rotation.x = -flex * 2;
    boot.rotation.set(
      pitchShoe - thighAngle + 2 * flex,
      -s * (0.12 + fly * 0.22),
      -0.086 * s,
    );
    const shoulder = lerp(0.131, -0.33 - 0.96 * rear, run);
    arm.rotation.set(
      lerp(shoulder + pitch, -0.23 + s * 0.51, fly) + drift * turn * s * 0.28,
      -s * 0.169,
      s * (0.259 + 0.203 * run + 0.729 * fly + 0.671 * drift),
    );
    forearm.rotation.set(
      lerp(0.281 + 0.137 * sin(3 * t), 1.346 - 0.24 * rear, run) *
        (1 - 0.66 * fly - 0.63 * drift),
      s * 0.304,
      -0.128 * s,
    );
    hand.rotation.x = -0.176 + 0.133 * run * rear;
  }
  for (const [k, chain] of ties.entries()) {
    const s = k ? 1 : -1;
    for (const [i, tie] of chain.entries()) {
      const wave = t * (6 + 5 * run) - i * 0.94 + k;
      const angle = i === 0 ? lerp(1.08, 0.305, run) + 0.222 * fly : 0;
      tie.rotation.set(
        angle + 0.156 * sin(wave),
        i === 0 ? s * (0.58 + 0.14 * run) - lean * 0.45 : 0.088 * cos(wave),
        i === 0 ? s * 0.23 : 0.089 * sin(wave),
      );
    }
  }
}
export function phaseRunner(group: G) {
  return rigs.get(group)?.phase ?? 0;
}
