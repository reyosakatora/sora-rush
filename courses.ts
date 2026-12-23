import sakuraRaw from "./track.json";

export type ShortcutPad = { s: number; x: number };

const sakura = {
  ...sakuraRaw,
  shortcuts: [
    { s: 120, x: 4.8 },
    { s: 1080, x: -4.8 },
  ] as ShortcutPad[],
};

// The longer route climbs from a broad valley, crosses a lake and doubles
// back through a winding pass under the lanterns.
const dusk = {
  ...sakura,
  length: 2400,
  gifts: [150, 512, 858, 1284, 1690, 2050, 2280],
  boost: [300, 674, 1100, 1410, 1755, 1960, 2220, 2340],
  shortcuts: [
    { s: 440, x: -4.8 },
    { s: 1580, x: 4.8 },
  ] as ShortcutPad[],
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
  shortcuts: [
    { s: 270, x: -4.8 },
    { s: 1040, x: 4.8 },
  ] as ShortcutPad[],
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
  shortcuts: [
    { s: 460, x: 4.8 },
    { s: 1620, x: -4.8 },
  ] as ShortcutPad[],
  jump: 780,
  water: [880, 1440],
  tunnel: [1840, 2080],
  points: dusk.points.map(([x, y, z]) => [-x, y, z]),
};
// Fuji Malam: lintasan malam mengelilingi Gunung Fuji bersalju, danau bulan, dan lorong torii lentera.
const fuji = {
  ...sakura,
  length: 2000,
  gifts: [165, 445, 760, 1110, 1380, 1740],
  boost: [285, 590, 960, 1270, 1680, 1895],
  shortcuts: [
    { s: 340, x: -4.8 },
    { s: 1200, x: 4.8 },
  ] as ShortcutPad[],
  jump: 515,
  water: [620, 1020],
  tunnel: [1420, 1650],
  points: [
    [0, 0, 0],
    [95, 2, 0],
    [195, 10, 18],
    [275, 18, 86],
    [290, 14, 172],
    [238, 6, 245],
    [155, -4, 290],
    [120, -10, 355],
    [172, -12, 430],
    [258, -6, 468],
    [295, 4, 540],
    [236, 12, 610],
    [138, 16, 622],
    [40, 11, 578],
    [-48, 4, 520],
    [-142, -4, 512],
    [-228, -9, 462],
    [-276, -4, 385],
    [-264, 5, 298],
    [-204, 10, 232],
    [-176, 6, 152],
    [-198, 2, 74],
    [-145, 0, 14],
    [-76, 0, 0],
  ],
};
export const tracks = [sakura, dusk, neon, snow, fuji];
export const courseNames = [
  "Sakura Skyway",
  "Senja Heights",
  "Neon Night",
  "Snow Peak",
  "Fuji Malam",
];
export let course = 0;
export let track = tracks[0];
export function select(i: number) {
  course = i;
  track = tracks[i];
}
