import { flowers } from "./garden";
import { course } from "./courses";
// Painted, seamless horizontal panorama. Parallax follows the heading of the chase camera.
export function sky(canvas: HTMLCanvasElement) {
  const menu = canvas.id === "sky";
  const w = (canvas.width = menu ? 1920 : 4096),
    h = (canvas.height = 1080),
    c = canvas.getContext("2d")!;
  let seed = 1057;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function path(fill: string, ...p: number[]) {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  function circ(color: string, x: number, y: number, a: number, b = a) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function line(color: string, width: number, ...p: number[]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  }
  function blend(stops: [number, string][], y = 0, end = h) {
    const g = c.createLinearGradient(0, y, 0, end);
    for (const [a, b] of stops) g.addColorStop(a, b);
    return g;
  }
  const palettes: [number, string][][] = [
    [[0,"#1d577f"],[0.15,"#328eb3"],[0.31,"#83cbd4"],[0.45,"#ffeebf"],[0.57,"#ffb16e"],[1,"#ffdec6"]],
    [[0,"#211752"],[0.24,"#81458a"],[0.37,"#e86765"],[0.46,"#ffc450"],[0.62,"#f77b47"],[1,"#963d65"]],
    // Neon Night
    [[0,"#05031a"],[0.22,"#1a0b45"],[0.4,"#3d1470"],[0.55,"#8a1c8f"],[0.68,"#ff2f92"],[0.8,"#1a1440"],[1,"#0a0625"]],
    // Snow Peak
    [[0,"#5f93c4"],[0.2,"#93bfe0"],[0.38,"#cfe8f7"],[0.52,"#fff3da"],[0.68,"#ffd9c2"],[1,"#eaf6ff"]],
  ];
  c.fillStyle = blend(palettes[course] ?? palettes[0]);
  c.fillRect(0, 0, w, h);
  const sun = (x: number, y: number, radius: number) => {
    c.save();
    c.translate(x, y);
    for (const [j, color] of [
      "#ffefd21a",
      "#ffefd22b",
      "#293250",
      "#fff5d5",
      "#ff4825",
    ].entries()) {
      circ(color, 0, 0, radius * [1.3, 1.15, 1.044, 1.032, 1][j]);
    }
    c.clip();
    c.fillStyle = blend(
      [
        [0, "#f72129"],
        [1, "#ff7737"],
      ],
      -radius,
      radius,
    );
    c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    for (let j = 0; j < 21; j++)
      ((c.fillStyle = "#ffae652b"),
        c.fillRect(
          -radius,
          radius * (0.1 + 0.05 * j),
          radius * 2,
          1 + j * 0.21,
        ));
    c.restore();
  };
  if (menu) sun(1370, 404, 275);
  else if (course === 2) {
    // Neon moon + stars + city glow dots
    for (let j = 0; j < 420; j++)
      circ(j % 5 ? "#ffffff" : "#7fe7ff", r() * w, r() * 520, 1 + r() * 2.4);
    circ("#fff6ff", 2450, 300, 92); circ("#1a0b45", 2492, 272, 84);
    for (let j = 0; j < 260; j++)
      circ(["#ff2fd6","#00e5ff","#ffd23e"][j % 3], r() * w, 600 + r() * 180, 2 + r() * 4);
  } else if (course === 3) {
    sun(2450, 323, 110);
    for (let j = 0; j < 520; j++)
      circ("#ffffff", r() * w, r() * h, 1.4 + r() * 3.4);
  } else sun(2450, course ? 392 : 323, 124);
  function streak(x: number, y: number, a: number, b: number, col: string) {
    path(
      col,
      x - a,
      y + 3,
      x - a * 0.5,
      y - b,
      x + a * 0.15,
      y - b * 0.9,
      x + a,
      y - 4,
      x + a * 0.4,
      y + b,
      x,
      y + b,
    );
  }
  for (let j = 0; j < (menu ? 48 : 130); j++) {
    let x = r() * w,
      y = r() * 490,
      a = 20 + 180 * r();
    for (let n = 0; n < 3; n++)
      streak(
        x + r() * 120 - 60,
        y + r() * 17,
        a * (0.44 + r()),
        0.65 + r() * 3,
        y < 230 ? "#e6f9ff76" : "#fff4d8c0",
      );
  }
  function fuji(x: number, y: number, s: number, mirror: number) {
    c.save();
    c.translate(x, y);
    c.scale(s * mirror, s);
    const rim = [
      [-370, 232],
      [-219, 155],
      [-116, 79],
      [-40, 0],
      [32, 0],
      [129, 98],
      [231, 169],
      [370, 232],
    ];
    const snow = [
      [-370, 232],
      [-190, 155],
      [-133, 92],
      [-82, 83],
      [-78, 114],
      [-50, 65],
      [-39, 137],
      [-8, 67],
      [10, 122],
      [23, 68],
      [79, 125],
      [65, 75],
      [114, 111],
      [101, 82],
      [168, 147],
      [159, 132],
      [370, 232],
    ];
    path(
      "#273855",
      -385,
      236,
      -219,
      152,
      -117,
      74,
      -41,
      -3,
      34,
      -3,
      130,
      95,
      232,
      166,
      380,
      236,
    );
    path("#38678c", ...rim.flat());
    for (let i = 0; i < 34; i++) {
      const a = -1 + i / 16;
      path(
        ["#173e67", "#598daf", "#2c537e", "#255276", "#749ab3"][i % 5],
        a * 28,
        0,
        a * 315,
        233,
        a * 315 + 10 + r() * 37,
        233,
      );
    }
    path("#fff7da", ...rim.flat(), ...snow.reverse().flat());
    path("#c0d8dd", -40, 0, -12, 0, -50, 65, -80, 111, -69, 64, -122, 85);
    for (let j = 0; j < 14; j++)
      streak(
        r() * 540 - 270,
        133 + r() * 100,
        r() * 150,
        1 + r() * 4,
        "#ffefd3c9",
      );
    c.restore();
  }
  if (menu) {
    fuji(505, 302, 1.75, 1);
    fuji(1640, 435, 1.1, -1);
  } else
    for (let j = 0; j < 8; j++)
      fuji(255 + j * 510, 308 + r() * 118, 0.83 + r() * 0.65, j % 2 ? -1 : 1);
  function flock(x: number, y: number, s: number) {
    for (let j = 0; j < 4; j++) {
      const u = x + j * 37 * s,
        v = y + Math.abs(j - 1) * 13 * s;
      path(
        "#253850",
        u - 15 * s,
        v - 7 * s,
        u - 5 * s,
        v - 6 * s,
        u,
        v,
        u + 5 * s,
        v - 5 * s,
        u + 15 * s,
        v - 7 * s,
        u + 4 * s,
        v - 2 * s,
        u,
        v + 5 * s,
        u - 4 * s,
        v - 2 * s,
      );
    }
  }
  flock(835, 164, 0.75);
  flock(2125, 320, 0.82);
  flock(172, 252, 0.69);
  flock(3260, 185, 1);
  function clouds(
    y: number,
    rad: number,
    base: string,
    rim: string,
    top: string,
    shade: string,
  ) {
    const circles: number[][] = [];
    for (let x = -rad; x < w + rad; x += rad * 0.62) {
      const b = rad * (r() * 0.8 + 0.53);
      circles.push([x, y + r() * rad * 0.37, b * 1.14, b]);
    }
    for (const [x, v, a, b] of circles) circ(rim, x, v, a + 1, b + 1.6);
    for (const [x, v, a, b] of circles) circ(top, x, v, a, b);
    for (const [x, v, a, b] of circles) {
      circ(base, x, v + b * 0.2, a, b * 0.87);
      circ(shade, x - 13, v + b * 0.44, a * 0.94, b * 0.6);
      streak(x, v - b * 0.35, r() * a, 1.5, top);
    }
    c.fillStyle = base;
    c.fillRect(0, y + rad * 0.6, w, h);
  }
  clouds(menu ? 675 : 556, 57, "#ffddb2", "#bb7d72", "#fff3cf", "#eaa384");
  clouds(menu ? 803 : 673, 86, "#fff0c8", "#f4ac80", "#fff7db", "#ffcd99");
  if (menu) {
    // A pagoda and groves to frame the flying rider.
    function pagoda(x: number, y: number, s: number) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      path("#202940", -4, 10, 0, -103, 5, 10);
      for (let j = 0; j < 6; j++) {
        circ("#27304a", 0, -45 - j * 6, 7 - j * 0.8, 1.6);
      }
      for (let j = 0; j < 5; j++) {
        const a = 63 + 16 * j,
          b = j * 62;
        c.fillStyle = "#942b37";
        c.fillRect(-a * 0.57, b + 13, a * 1.14, 76);
        for (let k = -2; k < 3; k++) {
          c.fillStyle = "#ffca6c";
          c.fillRect(k * a * 0.205 - 4, b + 38, 8, 24);
          c.fillStyle = "#3c233b";
          c.fillRect(k * a * 0.205 + 7, b + 38, 4, 24);
        }
        path(
          "#232741",
          -a,
          b + 34,
          -a - 19,
          b + 4,
          -a + 5,
          b + 16,
          -22,
          b - 9,
          0,
          b - 32,
          22,
          b - 9,
          a - 5,
          b + 16,
          a + 19,
          b + 4,
          a,
          b + 34,
        );
        line(
          "#fb8637",
          3,
          -a - 16,
          b + 11,
          -a,
          b + 31,
          a,
          b + 31,
          a + 16,
          b + 11,
        );
      }
      c.restore();
    }
    pagoda(1754, 394, 1.28);
    pagoda(135, 511, 0.84);
  }
  clouds(menu ? 934 : 813, 111, "#fcd2a2", "#cf8773", "#fff2c9", "#f4ac86");
  clouds(1064, 139, "#f4af92", "#d37b6b", "#ffdeb6", "#e78778");
  if (menu) {
    const blooms = [flowers(0).image, flowers(1).image];
    // Gnarled branches with layers of flowers climbing into the frame.
    for (let side of [0, 1]) {
      c.save();
      if (side) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      const branch = (lw: number, ...xy: number[]) => {
        c.lineJoin = "round";
        line("#372339", lw, ...xy);
        line(
          "#874149",
          lw * 0.23,
          ...xy.map((coord, i) => (i % 2 ? coord - lw * 0.34 : coord)),
        );
      };
      branch(78, -56, 530, 43, 675, 51, 821, 131, 919, 211, 1050, 320, 1110);
      branch(25, 27, 716, 104, 803, 278, 822, 351, 913);
      branch(14, 86, 778, 137, 693, 201, 716, 245, 660);
      branch(12, 172, 979, 223, 963, 344, 991, 456, 913);
      for (const [x, y, size] of [
        [50, 990, 348],
        [339, 1050, 267],
        [202, 892, 264],
        [296, 838, 154],
        [103, 763, 224],
        [78, 645, 171],
        [-28, 592, 258],
        [174, 700, 110],
        [241, 681, 77],
        [343, 967, 143],
        [439, 932, 105],
        [480, 891, 65],
      ]) {
        const base = side ? 0 : 1;
        c.save();
        c.translate(x, y);
        c.rotate(r() * 0.52 - 0.31);
        c.drawImage(
          blooms[r() > 0.42 ? base : 1 - base],
          -size * 0.53,
          -size * 0.53,
          size * 1.06,
          size * 1.06,
        );
        c.restore();
      }
      // Large foreground five-petal flowers and yellow stamens
      for (let j = 0; j < 39; j++) {
        const d = r(),
          x = d * 416 - 33,
          y = 633 + d * 497 + r() * 134;
        c.save();
        c.translate(x, y);
        const sz = 12 + r() * 37;
        c.scale(sz, sz);
        c.rotate(r() * 3);
        for (let k = 0; k < 5; k++) {
          c.rotate((2 * Math.PI) / 5);
          c.fillStyle = j % 3 ? "#ffbac3" : "#ffe0ce";
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(-0.97, -0.59, -0.41, -1.59, 0, -1.12);
          c.bezierCurveTo(0.47, -1.61, 0.91, -0.6, 0, 0);
          c.fill();
          path("#ff7095", 0, -0.6, -0.17, -0.07, 0, 0.1, 0.17, -0.07);
          circ("#ffc24c", 0, -0.42, 0.062);
        }
        circ("#d73569", 0, 0, 0.13);
        c.restore();
      }
      c.restore();
    }
  }
  if (!menu && course === 2) {
    c.fillStyle = "rgba(16,8,64,.34)"; c.fillRect(0, 480, w, h - 480);
    for (let j = 0; j < 180; j++)
      circ(["#ff2fd6","#00e5ff"][j % 2], r() * w, 560 + r() * 300, 2 + r() * 5);
  }
  if (!menu && course === 3) {
    c.fillStyle = "rgba(234,246,255,.30)"; c.fillRect(0, 500, w, h - 500);
    for (let j = 0; j < 420; j++) circ("#ffffff", r() * w, r() * h, 1.6 + r() * 3.6);
  }
  // Sparse print texture at native resolution.
  const img = c.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    let n = (r() - 0.5) * 8;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  c.putImageData(img, 0, 0);
}
