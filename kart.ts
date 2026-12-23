import * as T from "three";
import { bakeRig } from "./rig";
import type { Pose } from "./characters";

type P = [number, number, number];
type Wheel = {
  upright: T.Group;
  axle: T.Group;
  sign: number;
  front: boolean;
  radius: number;
};
type Chassis = {
  wheels: Wheel[];
  springs: T.Group;
  head: T.Group;
  eyes: T.Group;
  wheel: T.Group;
  flames: T.Group[];
  wing: T.Group;
  phase: number;
  last: number;
  speed: number;
  steer: number;
  kick: number;
  boost: number;
  offset: number;
};
const rigs = new WeakMap<T.Group, Chassis>();
const paint = [
  // lacquer, shade, graphics, metal trim, visor reflection
  [0xfa3022, 0xa0162e, 0xffefcd, 0xffbe24, 0xff9132],
  [0x00d7ce, 0x066184, 0xf4ffec, 0xffcb4d, 0x59e5ff],
  [0x9445ef, 0x4c276f, 0xf4e1ff, 0xffbe25, 0xe778ff],
  [0xffaf12, 0xd64417, 0xfff8d3, 0x233d66, 0xffcd39],
  [0x31c96d, 0x0b7056, 0xe6ffac, 0xe3fb63, 0x86ff9e],
  [0xff548e, 0xae2650, 0xffecdf, 0xffcc56, 0xffbdff],
];
const ink = 0x141935,
  rubber = 0x141424,
  tread = 0x292a40,
  steel = 0x576581,
  ice = 0xdefaff;
const { PI, sin, cos, abs } = Math;
const TAU = 2 * PI;
const box = new T.BoxGeometry();
const cone = new T.ConeGeometry(0.5, 1, 7);
const gem = new T.OctahedronGeometry(0.5);
const sphere = new T.SphereGeometry(0.5, 16, 10);
const lowSphere = new T.SphereGeometry(0.5, 9, 6);
const button = new T.SphereGeometry(0.5, 7, 5);
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 16);
const lowCylinder = new T.CylinderGeometry(0.5, 0.5, 1, 9);
const crescent = new T.TorusGeometry(0.35, 0.076, 5, 20, 1.1 * PI).rotateZ(
  0.95 * PI,
);
const coat = new Map<number, T.MeshBasicMaterial>();
function part(
  parent: T.Group,
  shape: T.BufferGeometry,
  col: number,
  at: P,
  scale: P = [1, 1, 1],
  rot: P = [0, 0, 0],
) {
  if (!coat.has(col)) coat.set(col, new T.MeshBasicMaterial({ color: col }));
  const m = new T.Mesh(shape, coat.get(col));
  m.position.set(...at);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}
function pivot(parent: T.Group, name: string, x: number, y: number, z: number) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Longitudinal sections give the nose, air scoops and spoilers a shared
// bevel. Hard normals make each plane catch a different band of light.
type Slice = [z: number, halfWidth: number, bottom: number, top: number];
function panel(parent: T.Group, col: number, sections: Slice[], x = 0) {
  const pts: number[] = [],
    tri: number[] = [];
  sections.forEach(([z, w, b, t], j) => {
    const a = (t - b) * 0.21;
    for (const [u, v] of [
      [w, b + a],
      [w, t - a],
      [0.79 * w, t],
      [-0.79 * w, t],
      [-w, t - a],
      [-w, b + a],
      [-w * 0.78, b],
      [w * 0.78, b],
    ])
      pts.push(x + u, v, z);
    const f = j * 8;
    if (j)
      for (let k = 0; k < 8; k++) {
        const l = f + k,
          r = f + ((k + 1) % 8);
        tri.push(l - 8, r - 8, l, r - 8, r, l);
      }
    for (let k = 1; k < 7; k++) {
      if (!j) tri.push(0, k + 1, k);
      if (j === sections.length - 1) tri.push(f, f + k, f + k + 1);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.setIndex(tri);
  const geometry = g.toNonIndexed();
  geometry.computeVertexNormals();
  return part(parent, geometry, col, [0, 0, 0]);
}

function tireShape(detail: boolean) {
  // Lathe axis is Y, mapped onto each wheel's X axle.
  const profile = detail
    ? [
        [0.46, -0.5],
        [0.84, -0.5],
        [0.97, -0.42],
        [1, -0.29],
        [1, 0.27],
        [0.97, 0.42],
        [0.83, 0.5],
        [0.46, 0.5],
      ]
    : [
        [0.4, -0.5],
        [0.85, -0.5],
        [1, -0.37],
        [1, 0.37],
        [0.85, 0.5],
        [0.4, 0.5],
      ];
  return new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    detail ? 26 : 14,
  ).rotateZ(-PI / 2);
}
const tires = [tireShape(false), tireShape(true)];
function numeral(
  parent: T.Group,
  index: number,
  scale: number,
  x: number,
  y: number,
  z: number,
  rx: number,
  back: boolean,
) {
  const plate = pivot(parent, "Roundel", x, y, z);
  plate.rotation.set(rx, back ? 0 : PI, 0);
  const r = scale;
  part(
    plate,
    cylinder,
    ink,
    [0, 0, 0],
    [r * 1.1, 0.022, r * 1.1],
    [PI / 2, 0, 0],
  );
  part(plate, cylinder, 0xfff1cf, [0, 0, 0.012], [r, 0.024, r], [PI / 2, 0, 0]);
  const mask = ["bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd"][index];
  for (const key of mask) {
    const h = "agd".includes(key);
    const u = h || index === 0 ? 0 : "bc".includes(key) ? 0.17 : -0.17;
    const v =
      key === "a"
        ? 0.32
        : key === "d"
          ? -0.32
          : key === "g"
            ? 0
            : "bf".includes(key)
              ? 0.16
              : -0.16;
    part(
      plate,
      box,
      ink,
      [(u + v * 0.14) * r, v * r, 0.027],
      [r * (h ? 0.4 : 0.115), r * (h ? 0.107 : 0.4), 0.012],
      [0, 0, h ? 0 : -0.14],
    );
  }
}

export function makeKart(
  index: number,
  hero: boolean,
  detailed: boolean,
): T.Group {
  const full = hero || detailed;
  const [color, shade, white, gold, reflection] = paint[index];
  const root = new T.Group();
  root.name = "Matsuri Racing";
  const springs = pivot(root, "Suspension", 0, 0, 0);
  const wheels: Wheel[] = [],
    flames: T.Group[] = [];
  const round = full ? sphere : lowSphere;
  const disc = full ? cylinder : lowCylinder;
  // Low tapered monocoque, flared side pods and a split front wing.
  panel(springs, ink, [
    [-1.53, 0.27, 0.11, 0.25],
    [-0.54, 0.59, 0.09, 0.28],
    [0.48, 0.67, 0.085, 0.36],
    [1.37, 0.59, 0.14, 0.42],
  ]);
  panel(springs, shade, [
    [-1.57, 0.29, 0.21, 0.38],
    [-0.46, 0.58, 0.13, 0.65],
    [0.72, 0.63, 0.18, 0.81],
    [1.3, 0.57, 0.23, 0.63],
  ]);
  panel(springs, color, [
    [-1.58, 0.22, 0.295, 0.42],
    [-1.31, 0.34, 0.34, 0.49],
    [-0.47, 0.56, 0.4, 0.75],
    [-0.08, 0.56, 0.42, 0.8],
    [0.54, 0.61, 0.45, 0.86],
    [1.29, 0.57, 0.5, 0.75],
  ]);
  panel(springs, white, [
    [-1.59, 0.096, 0.32, 0.428],
    [-1.31, 0.14, 0.44, 0.501],
    [-0.45, 0.162, 0.52, 0.767],
  ]);
  panel(springs, ink, [
    [-1.62, 0.92, 0.089, 0.137],
    [-1.38, 1.05, 0.1, 0.25],
  ]);
  panel(springs, color, [
    [-1.601, 0.92, 0.132, 0.18],
    [-1.38, 1.025, 0.18, 0.286],
  ]);
  part(springs, box, gold, [0, 0.15, -1.62], [1.85, 0.038, 0.03]);
  panel(springs, ink, [
    [0.68, 0.46, 0.66, 0.99],
    [1, 0.45, 0.65, 0.92],
    [1.36, 0.5, 0.48, 0.74],
  ]);
  // Engine shroud and rear diffuser.
  panel(springs, color, [
    [0.7, 0.39, 0.69, 1.019],
    [1.05, 0.36, 0.66, 0.92],
    [1.38, 0.42, 0.5, 0.718],
  ]);
  part(springs, box, ink, [0, 0.43, 1.332], [1.17, 0.476, 0.16]);
  part(springs, box, 0xff192c, [0, 0.59, 1.421], [1.09, 0.092, 0.032]);
  part(springs, box, 0xffc28a, [0, 0.607, 1.44], [1.04, 0.024, 0.012]);
  for (let i = -2; i <= 2; i++)
    part(
      springs,
      box,
      steel,
      [i * 0.108, 0.213, 1.415],
      [0.038, 0.169, 0.207],
      [-0.13, 0, 0],
    );
  part(springs, box, ink, [0, 0.82, 0.039], [1.03, 0.22, 1.2]);
  part(springs, round, steel, [0, 0.829, -0.312], [1.09, 0.353, 0.557]);
  part(springs, round, ink, [0, 0.864, -0.298], [1.063, 0.346, 0.532]);
  // An active two-deck wing inspired by the upturned eaves of a shrine.
  const wing = pivot(springs, "Air brake", 0, 1.025, 1.238);
  const span = [1.046, 0.99, 1.025, 1.086, 1.035, 1.06][index];
  panel(wing, ink, [
    [-0.18, span - 0.09, -0.093, -0.035],
    [0.196, span, -0.03, 0.065],
  ]);
  panel(wing, color, [
    [-0.151, span - 0.08, -0.06, 0.003],
    [0.206, span, -0.014, 0.099],
  ]);
  part(wing, box, gold, [0, 0.1, 0.18], [2 * span, 0.037, 0.055]);
  for (const sign of [-1, 1]) {
    const s = sign;
    // Endplates, graphics and lights.
    part(
      springs,
      box,
      ink,
      [s * 0.984, 0.235, -1.491],
      [0.07, 0.294, 0.376],
      [0.17, 0, 0],
    );
    part(
      springs,
      box,
      color,
      [s * 1.02, 0.261, -1.503],
      [0.035, 0.184, 0.307],
      [0.17, 0, 0],
    );
    part(
      springs,
      box,
      white,
      [s * 0.744, 0.246, -1.482],
      [0.13, 0.031, 0.27],
      [-0.43, 0, 0],
    );
    part(
      springs,
      box,
      ink,
      [s * 0.38, 0.478, -1.198],
      [0.309, 0.119, 0.191],
      [-0.32, s * 0.22, s * 0.13],
    );
    part(
      springs,
      box,
      ice,
      [s * 0.396, 0.502, -1.27],
      [0.244, 0.067, 0.089],
      [-0.32, s * 0.22, s * 0.13],
    );
    part(
      springs,
      box,
      gold,
      [s * 0.526, 0.523, -1.215],
      [0.041, 0.103, 0.117],
      [-0.32, s * 0.22, s * 0.13],
    );
    panel(
      springs,
      ink,
      [
        [-0.575, 0.15, 0.125, 0.246],
        [0.48, 0.217, 0.118, 0.296],
      ],
      s * 0.734,
    );
    panel(
      springs,
      color,
      [
        [-0.518, 0.136, 0.224, 0.505],
        [-0.265, 0.238, 0.19, 0.667],
        [0.455, 0.2, 0.208, 0.777],
      ],
      s * 0.713,
    );
    part(
      springs,
      box,
      ink,
      [s * 0.719, 0.467, -0.487],
      [0.25, 0.148, 0.085],
      [-0.46, 0, 0],
    );
    part(
      springs,
      box,
      white,
      [s * 0.915, 0.398, 0.066],
      [0.051, 0.109, 0.807],
      [0.127, s * 0.044, 0],
    );
    if (full)
      for (let j = 0; j < 3; j++)
        part(
          springs,
          box,
          j === 1 ? gold : ink,
          [s * 0.729, 0.716 + j * 0.022, 0.006 + 0.128 * j],
          [0.24, 0.037, 0.064],
          [-0.14, s * 0.22, 0],
        );
    part(
      springs,
      box,
      ink,
      [s * 0.458, 0.847, 1.191],
      [0.085, 0.512, 0.129],
      [0.32, 0, s * 0.153],
    );
    part(
      wing,
      box,
      shade,
      [s * span, 0.056, 0.003],
      [0.071, 0.317, 0.515],
      [0.174, 0, 0],
    );
    part(
      wing,
      box,
      gold,
      [s * span, 0.215, -0.012],
      [0.074, 0.039, 0.505],
      [0.174, 0, 0],
    );
    part(
      wing,
      box,
      white,
      [s * (span - 0.204), 0.065, 0.017],
      [0.129, 0.032, 0.376],
      [0.267, 0, 0],
    );
    part(wing, box, 0xff3146, [s * 0.74, 0.038, 0.218], [0.488, 0.078, 0.028]);
    part(wing, box, 0xffdf8d, [s * 0.74, 0.039, 0.238], [0.412, 0.029, 0.019]);
    // Twin polished exhaust bells and animated jet stream.
    const px = s * 0.401;
    part(
      springs,
      disc,
      steel,
      [px, 0.376, 1.425],
      [0.307, 0.275, 0.307],
      [PI / 2, 0, 0],
    );
    part(
      springs,
      disc,
      0xb7d4ee,
      [px, 0.376, 1.536],
      [0.319, 0.067, 0.319],
      [PI / 2, 0, 0],
    );
    part(
      springs,
      disc,
      ink,
      [px, 0.376, 1.57],
      [0.248, 0.021, 0.248],
      [PI / 2, 0, 0],
    );
    part(
      springs,
      disc,
      0xff6821,
      [px, 0.376, 1.587],
      [0.154, 0.017, 0.154],
      [PI / 2, 0, 0],
    );
    const jet = pivot(springs, "Jet", px, 0.376, 1.586);
    flames.push(jet);
    part(jet, cone, 0xff7629, [0, 0, 0.34], [0.24, 0.7, 0.24], [PI / 2, 0, 0]);
    part(
      jet,
      cone,
      0xffeb74,
      [0, 0.022, 0.28],
      [0.219, 0.614, 0.232],
      [PI / 2, 0, 0],
    );
    part(jet, gem, 0xfff7e7, [0, 0.067, 0.144], [0.148, 0.111, 0.437]);
    for (const front of [true, false]) {
      const z = front ? -0.903 : 0.916;
      const radius = front ? 0.357 : 0.405,
        width = front ? 0.326 : 0.403;
      const upright = pivot(
        root,
        "Upright",
        s * (front ? 0.837 : 0.87),
        radius,
        z,
      );
      const axle = pivot(upright, "Axle", 0, 0, 0);
      wheels.push({ upright, axle, sign: s, front, radius });
      part(
        axle,
        tires[Number(full)],
        rubber,
        [0, 0, 0],
        [width, radius, radius],
      );
      const side = width * 0.5;
      const cap = (r: number, h: number, c: number, extra: number) =>
        part(
          axle,
          disc,
          c,
          [s * (side + extra), 0, 0],
          [r * radius * 2, h, r * radius * 2],
          [0, 0, PI / 2],
        );
      cap(0.74, 0.035, tread, -0.01);
      cap(0.64, 0.032, gold, 0.009);
      cap(0.553, 0.028, ink, 0.021);
      cap(0.226, 0.082, steel, 0.033);
      cap(0.145, 0.055, white, 0.049);
      const spokes = [5, 6, 3, 7, 5, 4][index];
      for (let j = 0; j < spokes; j++) {
        const angle = (TAU * j) / spokes;
        part(
          axle,
          box,
          full ? white : gold,
          [
            s * (side + 0.044),
            sin(angle) * radius * 0.349,
            cos(angle) * radius * 0.349,
          ],
          [0.018, 0.047, radius * 0.446],
          [-angle + s * 0.19, 0, 0],
        );
      }
      if (full) {
        // The sidewall marks remain readable while the hub spins.
        for (let j = 0; j < 14; j++) {
          const a = (j * TAU) / 14;
          part(
            axle,
            box,
            j % 7 < 3 ? gold : tread,
            [
              s * (side + 0.003),
              radius * 0.799 * sin(a),
              radius * 0.799 * cos(a),
            ],
            [0.01, 0.087, 0.019],
            [-a, 0, 0],
          );
        }
        for (let j = 0; j < 18; j++) {
          const a = (j * TAU) / 18;
          part(
            axle,
            box,
            tread,
            [0, radius * 0.993 * sin(a), radius * 0.993 * cos(a)],
            [width * 0.41, 0.029, 0.008],
            [-a, 0.26 * s, 0],
          );
        }
      }
    }
  }
  // Driver and moving hands on a steering yoke.
  part(springs, round, shade, [0, 1.026, 0.167], [0.819, 0.684, 0.652]);
  const wheel = pivot(springs, "Yoke", 0, 1.066, -0.287);
  part(wheel, box, ink, [0, 0, 0], [0.779, 0.082, 0.106]);
  for (const s of [-1, 1]) {
    part(
      springs,
      round,
      color,
      [s * 0.368, 1.035, 0.011],
      [0.238, 0.243, 0.577],
      [0.22, -s * 0.22, 0],
    );
    part(wheel, button, ink, [s * 0.343, 0.039, 0], [0.24, 0.227, 0.239]);
    part(
      wheel,
      button,
      white,
      [s * 0.364, 0.078, -0.059],
      [0.185, 0.144, 0.186],
    );
  }
  const head = pivot(springs, "Driver", 0, 1.49, 0.112);
  part(head, round, color, [0, 0, 0], [0.964, 0.921, 0.937]);
  part(head, round, shade, [0, -0.183, 0.008], [0.945, 0.58, 0.914]);
  part(head, round, white, [0, 0.123, 0], [0.214, 0.703, 0.913]);
  part(head, round, ink, [0, 0.009, -0.155], [0.982, 0.627, 0.798]);
  part(head, round, 0x182444, [0, 0.049, -0.202], [0.936, 0.482, 0.724]);
  part(head, round, ink, [0, 0.218, -0.223], [1.01, 0.128, 0.735]);
  if (full)
    part(
      head,
      round,
      reflection,
      [-0.264, 0.152, -0.432],
      [0.269, 0.041, 0.107],
      [0, 0.45, -0.03],
    );
  const eyes = pivot(head, "Visor", 0, 0.004, -0.51);
  for (const s of [-1, 1]) {
    part(
      eyes,
      button,
      0xffedb5,
      [s * 0.153, 0, 0.005],
      [0.096, 0.154, 0.106],
      [0, -s * 0.31, s * 0.153],
    );
    part(
      head,
      disc,
      ink,
      [s * 0.455, -0.048, -0.008],
      [0.278, 0.081, 0.278],
      [0, 0, PI / 2],
    );
    part(
      head,
      disc,
      gold,
      [s * 0.499, -0.048, -0.008],
      [0.177, 0.032, 0.177],
      [0, 0, PI / 2],
    );
    part(
      head,
      disc,
      color,
      [s * 0.523, -0.048, -0.008],
      [0.104, 0.028, 0.104],
      [0, 0, PI / 2],
    );
    if (index === 1)
      part(
        head,
        cone,
        gold,
        [s * 0.414, 0.1, 0.181],
        [0.176, 0.482, 0.199],
        [1.14, 0, -s * 0.55],
      );
    if (index === 2)
      part(
        head,
        cone,
        ink,
        [s * 0.321, 0.344, -0.048],
        [0.31, 0.414, 0.314],
        [0, 0, -s * 0.155],
      );
    if (index === 4)
      for (let k = 0; k < 2; k++)
        part(
          head,
          cone,
          gold,
          [s * (0.337 + k * 0.076), 0.324, 0.044 - k * 0.175],
          [0.135, 0.497, 0.151],
          [0.434 - k * 0.68, 0, -s * 0.569],
        );
    if (index === 5) {
      part(
        head,
        round,
        white,
        [s * 0.225, 0.441, 0.067],
        [0.205, 0.54, 0.189],
        [0.508, 0, -s * 0.312],
      );
      part(
        head,
        button,
        color,
        [s * 0.231, 0.487, 0.004],
        [0.116, 0.332, 0.103],
        [0.508, 0, -s * 0.312],
      );
    }
    if (full)
      part(
        head,
        box,
        white,
        [s * 0.223, -0.069, 0.411],
        [0.249, 0.055, 0.048],
        [0, s * 0.435, s * 0.33],
      );
  }
  if (index === 0)
    part(head, crescent, gold, [0, 0.452, -0.246], [0.86, 0.756, 0.521]);
  if (index === 3) {
    part(head, cone, 0xffbd3d, [0, 0.358, 0.013], [1.19, 0.328, 1.194]);
    part(head, disc, ink, [0, 0.185, 0.013], [1.198, 0.038, 1.204]);
  }
  part(head, gem, gold, [0, 0.32, -0.393], [0.248, 0.248, 0.111], [0.41, 0, 0]);
  if (full) {
    numeral(springs, index, 0.459, 0, 0.617, -0.956, -1.872, false);
    numeral(wing, index, 0.327, 0, 0.057, 0.228, 0, true);
    numeral(head, index, 0.323, 0, 0.007, 0.471, 0, true);
  }
  const model = bakeRig(root);
  rigs.set(model, {
    wheels,
    springs,
    head,
    eyes,
    wheel,
    flames,
    wing,
    phase: 0,
    last: -1,
    speed: 0,
    steer: 0,
    kick: 0,
    boost: 0,
    offset: index * 1.713,
  });
  return model;
}

export function animateKart(group: T.Group, t: number, pose: Pose) {
  const k = rigs.get(group)!;
  const dt = Math.max(0, Math.min(0.075, t - k.last)),
    v = pose.speed / 3.6;
  const throttle = T.MathUtils.clamp(
    (v - k.speed) / Math.max(0.002, dt) / 55,
    -1,
    1,
  );
  if (k.last >= 0) k.kick += (throttle - k.kick) * (1 - Math.exp(-dt * 12));
  k.last = t;
  k.speed = v;
  k.phase = (k.phase + dt * (pose.hero ? 3.5 : v / 0.405)) % TAU;
  k.steer +=
    ((pose.hero ? 0.163 * Math.sin(t * 1.29) : pose.steer) - k.steer) *
    (1 - Math.exp(-dt * 15));
  k.boost += (Number(pose.turbo > 0) - k.boost) * (1 - Math.exp(-dt * 13));
  const pulse = t * 17 + k.offset;
  const impact = pose.impact || 0;
  const air = pose.hero ? 0 : T.MathUtils.smoothstep(pose.air, 0, 1.4);
  const drift = Number(pose.drift > 0);
  const jounce =
    sin(pulse) * 0.01 +
    sin(2.07 * pulse) * 0.004 +
    impact * 0.035 * sin(2.76 * pulse);
  k.springs.position.y = jounce - 0.025 * air;
  k.springs.rotation.set(
    k.kick * 0.037 + k.boost * 0.027 + impact * 0.051 * sin(pulse),
    0,
    k.steer * (0.054 + 0.033 * drift) + impact * 0.06 * cos(pulse),
  );
  k.head.rotation.set(
    0.062 - 0.113 * k.kick + 0.041 * sin(pulse * 0.37) + 0.18 * impact,
    -0.47 * k.steer +
      (pose.hero ? 0.211 + 0.101 * sin(t * 1.9) : 0.061 * sin(t * 2.7)),
    -0.173 * k.steer + 0.071 * cos(t * 2.86),
  );
  k.head.position.y = 1.49 + 0.043 * sin(t * 4.6 + k.offset) + jounce * 0.77;
  k.eyes.scale.y =
    0.06 +
    0.94 *
      T.MathUtils.smoothstep(abs(((t + k.offset) % 3.56) - 2.37), 0.014, 0.092);
  k.wheel.rotation.z = -k.steer * 0.51;
  k.wing.rotation.x =
    -0.042 -
    0.22 * drift -
    0.25 * Math.max(0, -k.kick) -
    0.322 * air +
    0.02 * sin(pulse * 0.52);
  for (const w of k.wheels) {
    w.upright.rotation.y = w.front ? -k.steer * (drift ? -0.26 : 0.32) : 0;
    w.upright.position.y = w.radius - 0.067 * air;
    w.axle.rotation.x = -k.phase * (0.405 / w.radius);
  }
  k.flames.forEach((g, i) => {
    const amount =
      0.048 + k.boost * 0.86 + (0.023 + 0.112 * k.boost) * sin(pulse * 2 + i);
    g.scale.set(0.44 + 0.51 * k.boost, 0.44 + 0.51 * k.boost, amount);
  });
}

export function phaseKart(group: T.Group) {
  return rigs.get(group)!.phase;
}
