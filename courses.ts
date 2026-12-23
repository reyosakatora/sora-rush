import sakura from "./track.json";

// The longer route climbs from a broad valley, crosses a lake and doubles
// back through a winding pass under the lanterns.
const dusk = {
  ...sakura,
  length: 2400,
  gifts: [150, 512, 858, 1284, 1690, 2050, 2280],
  boost: [300, 674, 1100, 1410, 1755, 1960, 2220, 2340],
  jump: 704,
  water: [848, 1410],
  tunnel: [1792, 2032],
  points: [
    [0, 0, 0],
    [90, 0, 0],
    [190, 8, 2],
    [276, 12, 56],
    [279, 7, 130],
    [226, 2, 188],
    [214, -6, 247],
    [254, -12, 292],
    [333, -5, 306],
    [390, 3, 358],
    [394, 9, 443],
    [339, 8, 493],
    [259, 2, 472],
    [171, -7, 419],
    [110, -12, 441],
    [72, -6, 518],
    [0, 9, 572],
    [-90, 16, 576],
    [-167, 12, 551],
    [-201, 4, 498],
    [-190, 0, 421],
    [-140, -2, 351],
    [-151, -6, 287],
    [-217, -12, 266],
    [-288, -16, 293],
    [-368, -10, 294],
    [-405, -4, 227],
    [-375, 2, 155],
    [-288, 4, 137],
    [-215, 0, 102],
    [-168, 0, 35],
    [-90, 0, 0],
  ],
};
// Neon Night: mirrored Sakura route under city lights.
const neon = {
  ...sakura,
  gifts: [220, 640, 980, 1380],
  boost: [330, 860, 1120, 1490],
  jump: 470,
  water: [560, 900],
  tunnel: [1180, 1390],
  points: sakura.points.map(([x, y, z]) => [-x, y, z]),
};
// Snow Peak: mirrored Senja route in winter.
const snow = {
  ...dusk,
  gifts: [190, 560, 920, 1330, 1720, 2080, 2260],
  boost: [360, 720, 1080, 1460, 1810, 2020, 2200, 2350],
  jump: 780,
  water: [880, 1440],
  tunnel: [1840, 2080],
  points: dusk.points.map(([x, y, z]) => [-x, y, z]),
};
export const tracks = [sakura, dusk, neon, snow];
export const courseNames = [
  "Sakura Skyway",
  "Senja Heights",
  "Neon Night",
  "Snow Peak",
];
export let course = 0;
export let track = tracks[0];
export function select(i: number) {
  course = i;
  track = tracks[i];
}
