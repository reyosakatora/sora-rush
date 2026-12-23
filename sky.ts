import { flowers } from "./garden";
import { course } from "./courses";
// Painted, seamless horizontal panorama. Parallax follows the heading of the chase camera.
export function sky(canvas: HTMLCanvasElement) {
  const menu = canvas.id === "sky";
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const hiResMenu =
    menu && Math.max(window.innerWidth * dpr, window.innerHeight * dpr) >= 2400;
  const scale = hiResMenu ? 2 : 1;
  const w = menu ? 1920 : 4096,
    h = 1080;
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = canvas.getContext("2d")!;
  if (scale !== 1) c.scale(scale, scale);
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
    // Neon Night: langit malam indigo/navy gelap + pendar kota neon tipis di cakrawala
    [
      [0, "#04061a"],
      [0.2, "#080d2e"],
      [0.38, "#14144a"],
      [0.54, "#27155e"],
      [0.66, "#4d186b"],
      [0.78, "#11123a"],
      [1, "#05071b"],
    ],
    // Snow Peak
    [[0,"#5f93c4"],[0.2,"#93bfe0"],[0.38,"#cfe8f7"],[0.52,"#fff3da"],[0.68,"#ffd9c2"],[1,"#eaf6ff"]],
    // Fuji Malam: langit malam berbintang, bulan terang, puncak salju Fuji
    [[0,"#030616"],[0.22,"#0a1536"],[0.44,"#162a58"],[0.64,"#234074"],[0.8,"#15234a"],[1,"#091128"]],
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
  const moon = (x: number, y: number, radius: number) => {
    // Bintang malam di atas langit Fuji Malam
    for (let j = 0; j < (menu ? 260 : 560); j++) {
      const sx = r() * w;
      const sy = r() * (menu ? 560 : 540);
      const sz = 0.9 + r() * 2.5;
      circ(j % 7 === 0 ? "#ffe7a8" : j % 4 === 0 ? "#a9dcff" : "#ffffff", sx, sy, sz);
      if (j % 37 === 0) {
        path("#ffffffcc", sx - sz * 3.2, sy, sx, sy - sz * 0.7, sx + sz * 3.2, sy, sx, sy + sz * 0.7);
        path("#ffffffcc", sx, sy - sz * 3.2, sx + sz * 0.7, sy, sx, sy + sz * 3.2, sx - sz * 0.7, sy);
      }
    }
    // Bulan purnama bercahaya lembut (tanpa gradasi AI-slop, cincin poster Jepang)
    for (const [mult, col] of [
      [1.62, "#d8eeff18"],
      [1.34, "#e6f4ff29"],
      [1.14, "#fff6d842"],
      [1.03, "#14224a"],
      [1.0, "#fff8de"],
    ] as const) {
      circ(col, x, y, radius * mult);
    }
    // Kawah halus bulan
    circ("#ecdcb044", x - radius * 0.28, y - radius * 0.16, radius * 0.24, radius * 0.19);
    circ("#ecdcb038", x + radius * 0.24, y + radius * 0.22, radius * 0.3, radius * 0.22);
    circ("#ecdcb030", x + radius * 0.12, y - radius * 0.34, radius * 0.14);
  };
  const neonMoon = (x: number, y: number, radius: number) => {
    // Bintang malam kota neon di atas langit (menu & balapan)
    for (let j = 0; j < (menu ? 240 : 520); j++) {
      const sx = r() * w;
      const sy = r() * (menu ? 560 : 530);
      const sz = 0.8 + r() * 2.3;
      const col =
        j % 11 === 0
          ? "#ffe052"
          : j % 5 === 0
            ? "#ff8ef0"
            : j % 3 === 0
              ? "#6ef2ff"
              : "#eef8ff";
      circ(col, sx, sy, sz);
      if (j % 41 === 0) {
        const starCol = j % 2 ? "#7df4ffcc" : "#ff8ef0cc";
        path(
          starCol,
          sx - sz * 3.1,
          sy,
          sx,
          sy - sz * 0.65,
          sx + sz * 3.1,
          sy,
          sx,
          sy + sz * 0.65,
        );
        path(
          starCol,
          sx,
          sy - sz * 3.1,
          sx + sz * 0.65,
          sy,
          sx,
          sy + sz * 3.1,
          sx - sz * 0.65,
          sy,
        );
      }
    }
    // Bulan purnama dingin bergaya poster Jepang + cincin rim cyan/magenta
    for (const [mult, col] of [
      [1.56, "#00e5ff14"],
      [1.32, "#ff2fd61a"],
      [1.14, "#00e5ff2c"],
      [1.035, "#0b0e2a"],
      [1.0, "#e6faff"],
    ] as const) {
      circ(col, x, y, radius * mult);
    }
    c.save();
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.clip();
    // Pendar halus rim cyan & bayangan malam di sisi bulan
    circ("#00e5ff22", x - radius * 0.16, y - radius * 0.12, radius * 0.96);
    circ("#ff2fd618", x + radius * 0.42, y + radius * 0.48, radius * 0.78);
    circ("#8cc8e838", x - radius * 0.28, y - radius * 0.16, radius * 0.24, radius * 0.19);
    circ("#7ab0de30", x + radius * 0.24, y + radius * 0.22, radius * 0.3, radius * 0.22);
    circ("#9cd9f52b", x + radius * 0.12, y - radius * 0.34, radius * 0.14);
    c.restore();
    c.strokeStyle = "#00e5ff99";
    c.lineWidth = menu ? 3.5 : 2.5;
    c.beginPath();
    c.arc(x, y, radius + 1.5, Math.PI * 0.95, Math.PI * 1.78);
    c.stroke();
    c.strokeStyle = "#ff2fd680";
    c.lineWidth = menu ? 3 : 2;
    c.beginPath();
    c.arc(x, y, radius + 1.5, Math.PI * 0.05, Math.PI * 0.72);
    c.stroke();
  };
  if (course === 4) {
    moon(menu ? 1370 : 2450, menu ? 345 : 275, menu ? 175 : 112);
    // Aurora tipis bergaya poster Jepang (hijau giok & mint lembut, bukan gradasi ungu generik)
    c.save();
    for (let band = 0; band < 3; band++) {
      c.beginPath();
      const baseY = (menu ? 135 : 115) + band * 44;
      c.moveTo(0, baseY);
      for (let x = 0; x <= w; x += 64) {
        const y =
          baseY +
          Math.sin((x / w) * Math.PI * (menu ? 3 : 6) + band * 1.4) * 34 +
          Math.cos((x / w) * Math.PI * (menu ? 5 : 10) - band) * 14;
        c.lineTo(x, y);
      }
      for (let x = w; x >= 0; x -= 64) {
        const y =
          baseY +
          38 +
          band * 12 +
          Math.sin((x / w) * Math.PI * (menu ? 3 : 6) + band * 1.4 + 0.35) * 28;
        c.lineTo(x, y);
      }
      c.closePath();
      c.fillStyle =
        band === 0 ? "#4ce8b41c" : band === 1 ? "#7ff7d416" : "#b8f2ff14";
      c.fill();
    }
    // Bintang jatuh statis aksen poster di langit malam Fuji
    const meteors = menu
      ? [[420, 140, 130, 38], [980, 110, 110, 30]]
      : [[620, 130, 150, 42], [1740, 160, 135, 36], [3120, 120, 165, 44]];
    for (const [mx, my, dx, dy] of meteors) {
      const g = c.createLinearGradient(mx, my, mx - dx, my - dy);
      g.addColorStop(0, "#fff8d6ee");
      g.addColorStop(0.35, "#9eeeff88");
      g.addColorStop(1, "#9eeeff00");
      c.strokeStyle = g;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(mx, my);
      c.lineTo(mx - dx, my - dy);
      c.stroke();
      circ("#fffbe6", mx, my, 3.2);
    }
    c.restore();
  } else if (course === 2) {
    neonMoon(menu ? 1370 : 2450, menu ? 340 : 275, menu ? 172 : 108);
  } else if (menu) {
    sun(1370, 404, 275);
    if (course === 1) {
      // Sinar senja keemasan bergaya flat poster memancar dari matahari
      c.save();
      const rays = [
        [1370, 404, 520, 0, 740, 0],
        [1370, 404, 0, 180, 0, 390],
        [1370, 404, 0, 620, 0, 810],
        [1370, 404, 1760, 0, 1920, 110],
        [1370, 404, 1920, 560, 1920, 720],
      ];
      for (let i = 0; i < rays.length; i++) {
        const [x0, y0, x1, y1, x2, y2] = rays[i];
        path(i % 2 ? "#ffd87518" : "#ffb54c1c", x0, y0, x1, y1, x2, y2);
      }
      c.restore();
    } else if (course === 3) {
      // Aurora kutub tipis & kilau kristal salju di langit Snow Peak
      for (let band = 0; band < 2; band++) {
        c.beginPath();
        const by = 115 + band * 38;
        c.moveTo(0, by);
        for (let x = 0; x <= w; x += 64) {
          c.lineTo(x, by + Math.sin((x / w) * Math.PI * 3.5 + band * 1.4) * 28);
        }
        for (let x = w; x >= 0; x -= 64) {
          c.lineTo(x, by + 34 + Math.sin((x / w) * Math.PI * 3.5 + band * 1.4 + 0.3) * 22);
        }
        c.closePath();
        c.fillStyle = band === 0 ? "#4ce8c830" : "#88f2ff24";
        c.fill();
      }
      for (let j = 0; j < 190; j++) {
        const sx = r() * w, sy = r() * 680, sz = 1.2 + r() * 3.1;
        circ(j % 3 ? "#ffffffcc" : "#bfe6ffcc", sx, sy, sz);
      }
    } else if (course === 1) {
      // Balon udara warna-warni di langit Senja Heights menu
      const balloons: [number, number, number, string][] = [
        [360, 290, 44, "#f6372b"],
        [890, 240, 32, "#ffcb54"],
        [1640, 310, 38, "#21e6e3"],
      ];
      for (const [bx, by, br, col] of balloons) {
        circ("#11213e", bx, by, br + 3, br * 1.15 + 3);
        circ(col, bx, by, br, br * 1.15);
        circ("#fff6da", bx, by, br * 0.42, br * 1.12);
        c.fillStyle = "#5c3424";
        c.fillRect(bx - br * 0.25, by + br * 1.28, br * 0.5, br * 0.34);
      }
    }
  } else if (course === 3) {
    sun(2450, 323, 110);
    // Aurora tipis di panorama balapan Snow Peak
    for (let band = 0; band < 2; band++) {
      c.beginPath();
      const by = 92 + band * 40;
      c.moveTo(0, by);
      for (let x = 0; x <= w; x += 80) {
        c.lineTo(x, by + Math.sin((x / w) * Math.PI * 6 + band * 1.5) * 26);
      }
      for (let x = w; x >= 0; x -= 80) {
        c.lineTo(x, by + 32 + Math.sin((x / w) * Math.PI * 6 + band * 1.5 + 0.3) * 20);
      }
      c.closePath();
      c.fillStyle = band === 0 ? "#4ce8c834" : "#9af4ff24";
      c.fill();
    }
    for (let j = 0; j < 520; j++)
      circ("#ffffff", r() * w, r() * h, 1.4 + r() * 3.4);
  } else {
    sun(2450, course ? 392 : 323, 124);
    if (course === 1) {
      // Sinar senja & kabut hangat lembah untuk panorama balapan Senja Heights
      for (let i = 0; i < 6; i++) {
        const rx = 2450 + (i - 2.5) * 480;
        path(
          i % 2 ? "#ffd97d1a" : "#ffa84c18",
          2450,
          392,
          rx - 140,
          0,
          rx + 140,
          0,
        );
      }
    }
  }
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
        course === 2
          ? y < 240
            ? "#00e5ff3b"
            : "#c26bff33"
          : y < 230
            ? "#e6f9ff76"
            : "#fff4d8c0",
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
      course === 2 ? "#070921" : course === 4 ? "#0c1733" : "#273855",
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
    path(
      course === 2 ? "#10143b" : course === 4 ? "#172d59" : "#38678c",
      ...rim.flat(),
    );
    for (let i = 0; i < 34; i++) {
      const a = -1 + i / 16;
      path(
        (course === 2
          ? ["#0a0e2c", "#1c184f", "#12153d", "#0c1133", "#261b5c"]
          : course === 4
            ? ["#0e1f44", "#244378", "#162d5c", "#12274f", "#2e528c"]
            : ["#173e67", "#598daf", "#2c537e", "#255276", "#749ab3"])[i % 5],
        a * 28,
        0,
        a * 315,
        233,
        a * 315 + 10 + r() * 37,
        233,
      );
    }
    path(
      course === 2 ? "#d6f8ff" : course === 4 ? "#f4f9ff" : "#fff7da",
      ...rim.flat(),
      ...snow.reverse().flat(),
    );
    path(
      course === 2 ? "#36689e" : course === 4 ? "#a9c9eb" : "#c0d8dd",
      -40,
      0,
      -12,
      0,
      -50,
      65,
      -80,
      111,
      -69,
      64,
      -122,
      85,
    );
    if (course === 2) {
      // Rim cyan tajam menyusuri siluet puncak salju Fuji Malam Neon
      line("#00e5ff", 3.5, -225, 156, -116, 79, -40, 0, 32, 0, 129, 98, 232, 169);
      line("#7cf6ff", 1.6, -116, 79, -40, 0, 32, 0, 129, 98);
    }
    for (let j = 0; j < 14; j++)
      streak(
        r() * 540 - 270,
        133 + r() * 100,
        r() * 150,
        1 + r() * 4,
        course === 2
          ? j % 2
            ? "#00e5ff38"
            : "#ff2fd62b"
          : "#ffefd3c9",
      );
    c.restore();
  }
  if (menu) {
    fuji(505, 302, 1.75, 1);
    fuji(1640, 435, 1.1, -1);
  } else
    for (let j = 0; j < 8; j++)
      fuji(255 + j * 510, 308 + r() * 118, 0.83 + r() * 0.65, j % 2 ? -1 : 1);
  if (course === 2) {
    // Skyline kota malam siluet gelap + jendela menyala + papan neon flat poster
    const baseY = menu ? 745 : 625;
    const drawTower = (tx: number, tw: number, th: number, styleIdx: number) => {
      const topY = baseY - th;
      c.fillStyle = styleIdx % 3 === 0 ? "#090c24" : styleIdx % 3 === 1 ? "#0e1133" : "#13123d";
      c.fillRect(tx, topY, tw, th + 20);
      // Garis rim atap neon tipis
      c.fillStyle = styleIdx % 2 === 0 ? "#00e5ff99" : "#ff2fd688";
      c.fillRect(tx, topY, tw, 2);
      // Antena / puncak atap pada gedung tinggi
      if (th > 145 && styleIdx % 2 === 0) {
        c.fillStyle = "#0b0e2a";
        c.fillRect(tx + tw * 0.45, topY - 22, 3, 22);
        circ("#ff2fd6", tx + tw * 0.45 + 1.5, topY - 23, 2.6);
      }
      // Grid jendela menyala kecil & bersih
      const cols = Math.max(2, Math.floor((tw - 10) / 11));
      const rows = Math.max(3, Math.floor((th - 18) / 14));
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const v = r();
          if (v < 0.56) continue;
          const wx = tx + 6 + col * ((tw - 12) / cols);
          const wy = topY + 10 + row * 13;
          c.fillStyle =
            v > 0.91
              ? "#ff2fd6"
              : v > 0.78
                ? "#00e5ff"
                : "#ffe052";
          c.fillRect(wx, wy, 5, 6);
        }
      }
      // Papan neon vertikal/kotak di beberapa menara (flat poster, tanpa blur)
      if (th > 120 && styleIdx % 4 === 1) {
        const sx = tx + (styleIdx % 8 === 1 ? -9 : tw - 2);
        const sy = topY + 18;
        const sh = Math.min(62, th * 0.45);
        const neonCol = styleIdx % 3 === 0 ? "#ffe052" : styleIdx % 2 ? "#ff2fd6" : "#00e5ff";
        c.fillStyle = "#080b22";
        c.fillRect(sx, sy, 11, sh);
        c.strokeStyle = neonCol;
        c.lineWidth = 2;
        c.strokeRect(sx, sy, 11, sh);
        c.fillStyle = neonCol;
        for (let k = 0; k < Math.floor(sh / 11); k++) {
          c.fillRect(sx + 3, sy + 5 + k * 10, 5, 4);
        }
      }
    };
    let bx = 0;
    let idx = 0;
    while (bx < w) {
      const tw = menu ? 34 + r() * 44 : 42 + r() * 56;
      // Di menu, buat siluet lebih tenang di tengah agar logo & karakter tetap bersih
      const centerCalm =
        menu && bx > 580 && bx < 1260 ? 0.52 : menu && bx > 1520 ? 0.78 : 1;
      const th = (menu ? 68 + r() * 140 : 75 + r() * 165) * centerCalm;
      drawTower(bx, tw, th, idx);
      // Seamless wrap ke kiri untuk panorama balapan
      if (!menu && bx + tw > w) drawTower(bx - w, tw, th, idx);
      bx += tw + 3 + r() * 12;
      idx++;
    }
  }
  function flock(x: number, y: number, s: number) {
    for (let j = 0; j < 4; j++) {
      const u = x + j * 37 * s,
        v = y + Math.abs(j - 1) * 13 * s;
      path(
        course === 2 ? "#0b1030" : "#253850",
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
    const rimPadX = course === 2 ? 2.2 : 1;
    const rimPadY = course === 2 ? 2.8 : 1.6;
    for (const [x, v, a, b] of circles) circ(rim, x, v, a + rimPadX, b + rimPadY);
    for (const [x, v, a, b] of circles) circ(top, x, v, a, b);
    for (const [x, v, a, b] of circles) {
      circ(base, x, v + b * 0.2, a, b * 0.87);
      circ(shade, x - 13, v + b * 0.44, a * 0.94, b * 0.6);
      streak(x, v - b * 0.35, r() * a, 1.5, course === 2 ? rim : top);
    }
    c.fillStyle = base;
    c.fillRect(0, y + rad * 0.6, w, h);
  }
  if (course === 4) {
    clouds(menu ? 690 : 570, 57, "#1a2b56", "#0b132b", "#37558c", "#121f42");
    clouds(menu ? 816 : 688, 86, "#1f3466", "#0f1c3d", "#486ba3", "#15254d");
  } else if (course === 2) {
    // Awan malam indigo/navy gelap dengan rim cyan & magenta
    clouds(menu ? 690 : 570, 57, "#11153d", "#00e5ff", "#253e75", "#090c29");
    clouds(menu ? 816 : 688, 86, "#171242", "#ff2fd6", "#3d2273", "#0d0a2b");
  } else {
    clouds(menu ? 675 : 556, 57, "#ffddb2", "#bb7d72", "#fff3cf", "#eaa384");
    clouds(menu ? 803 : 673, 86, "#fff0c8", "#f4ac80", "#fff7db", "#ffcd99");
  }
  if (menu) {
    // A pagoda and groves to frame the flying rider.
    function pagoda(x: number, y: number, s: number) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      const neonPagoda = course === 2;
      path(neonPagoda ? "#0a0d26" : "#202940", -4, 10, 0, -103, 5, 10);
      for (let j = 0; j < 6; j++) {
        circ(
          neonPagoda ? (j % 2 ? "#00e5ff" : "#1b204a") : "#27304a",
          0,
          -45 - j * 6,
          7 - j * 0.8,
          1.6,
        );
      }
      if (neonPagoda) circ("#00e5ff", 0, -104, 3.5);
      for (let j = 0; j < 5; j++) {
        const a = 63 + 16 * j,
          b = j * 62;
        c.fillStyle = neonPagoda ? "#151238" : "#942b37";
        c.fillRect(-a * 0.57, b + 13, a * 1.14, 76);
        for (let k = -2; k < 3; k++) {
          c.fillStyle = neonPagoda
            ? (j + k + 4) % 3 === 0
              ? "#ffe052"
              : (j + k + 4) % 2 === 0
                ? "#00e5ff"
                : "#ff3de0"
            : "#ffca6c";
          c.fillRect(k * a * 0.205 - 4, b + 38, 8, 24);
          c.fillStyle = neonPagoda ? "#090b22" : "#3c233b";
          c.fillRect(k * a * 0.205 + 7, b + 38, 4, 24);
        }
        path(
          neonPagoda ? "#090c26" : "#232741",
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
          neonPagoda ? (j % 2 === 0 ? "#00e5ff" : "#ff2fd6") : "#fb8637",
          neonPagoda ? 3.2 : 3,
          -a - 16,
          b + 11,
          -a,
          b + 31,
          a,
          b + 31,
          a + 16,
          b + 11,
        );
        if (neonPagoda) {
          // Lentera neon kecil di ujung atap pagoda
          const lCol = j % 2 === 0 ? "#ff2fd6" : "#00e5ff";
          for (const dir of [-1, 1]) {
            const lx = dir * (a + 7),
              ly = b + 39;
            line("#0b0e29", 1.8, lx, b + 29, lx, ly - 4);
            circ(lCol + "55", lx, ly, 7.5);
            circ(lCol, lx, ly, 4.2, 5.4);
            circ("#ffffff", lx, ly, 1.8, 2.4);
          }
        }
      }
      c.restore();
    }
    pagoda(1754, 394, 1.28);
    pagoda(135, 511, 0.84);
  }
  if (course === 4) {
    clouds(menu ? 940 : 820, 111, "#16254a", "#0b142c", "#2f4d82", "#101b3a");
    clouds(1064, 139, "#0f1936", "#080f22", "#223966", "#0b132a");
    // Lentera hangat berkilau di kejauhan kaki Gunung Fuji
    for (let j = 0; j < (menu ? 45 : 140); j++) {
      const lx = r() * w, ly = (menu ? 620 : 540) + r() * 240;
      circ("#ff6a2b55", lx, ly, 4 + r() * 5);
      circ("#ffda75", lx, ly, 1.8 + r() * 2.2);
    }
  } else if (course === 2) {
    clouds(menu ? 940 : 820, 111, "#0f1438", "#00d4f5", "#223b6e", "#080b24");
    clouds(1064, 139, "#080a22", "#e02ac4", "#1b1747", "#040514");
    // Kilau lampu kota neon halus di sela awan malam
    for (let j = 0; j < (menu ? 36 : 115); j++) {
      const lx = r() * w,
        ly = (menu ? 650 : 550) + r() * 260;
      const neonDot = j % 5 === 0 ? "#ffe052" : j % 2 ? "#00e5ff" : "#ff2fd6";
      circ(neonDot + "44", lx, ly, 4 + r() * 4.5);
      circ(neonDot, lx, ly, 1.6 + r() * 2);
    }
  } else {
    clouds(menu ? 934 : 813, 111, "#fcd2a2", "#cf8773", "#fff2c9", "#f4ac86");
    clouds(1064, 139, "#f4af92", "#d37b6b", "#ffdeb6", "#e78778");
    if (course === 1) {
      // Kabut hangat & lentera berpendar di lembah Senja Heights
      const mist = c.createLinearGradient(0, menu ? 640 : 540, 0, menu ? 870 : 760);
      mist.addColorStop(0, "#ffd08a00");
      mist.addColorStop(0.5, "#ffba6b2e");
      mist.addColorStop(1, "#ff995c00");
      c.fillStyle = mist;
      c.fillRect(0, menu ? 640 : 540, w, 230);
      for (let j = 0; j < (menu ? 36 : 95); j++) {
        const lx = r() * w,
          ly = (menu ? 560 : 490) + r() * 290;
        circ("#ffae3d44", lx, ly, 4.5 + r() * 5);
        circ("#fff1a8", lx, ly, 1.8 + r() * 2);
      }
    }
  }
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
        line(course === 2 ? "#110d2b" : "#372339", lw, ...xy);
        line(
          course === 2 ? "#3f2c85" : "#874149",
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
      // Large foreground five-petal flowers and stamens
      for (let j = 0; j < 39; j++) {
        const d = r(),
          x = d * 416 - 33,
          y = 633 + d * 497 + r() * 134;
        c.save();
        c.translate(x, y);
        const sz = 12 + r() * 37;
        c.scale(sz, sz);
        c.rotate(r() * 3);
        const petalFill =
          course === 2
            ? j % 3 === 0
              ? "#471470"
              : j % 3 === 1
                ? "#78188c"
                : "#a6209e"
            : j % 3
              ? "#ffbac3"
              : "#ffe0ce";
        const veinFill =
          course === 2
            ? j % 2
              ? "#ff2fd6"
              : "#00d8ff"
            : "#ff7095";
        const stamenFill =
          course === 2
            ? j % 3 === 0
              ? "#ffe052"
              : "#00e5ff"
            : "#ffc24c";
        const coreFill = course === 2 ? "#150a33" : "#d73569";
        for (let k = 0; k < 5; k++) {
          c.rotate((2 * Math.PI) / 5);
          c.fillStyle = petalFill;
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(-0.97, -0.59, -0.41, -1.59, 0, -1.12);
          c.bezierCurveTo(0.47, -1.61, 0.91, -0.6, 0, 0);
          c.fill();
          if (course === 2) {
            c.strokeStyle = "#160730";
            c.lineWidth = 0.06;
            c.stroke();
          }
          path(veinFill, 0, -0.6, -0.17, -0.07, 0, 0.1, 0.17, -0.07);
          circ(stamenFill, 0, -0.42, 0.062);
        }
        circ(coreFill, 0, 0, 0.13);
        c.restore();
      }
      c.restore();
    }
  }
  if (!menu && course === 3) {
    c.fillStyle = "rgba(234,246,255,.30)"; c.fillRect(0, 500, w, h - 500);
    for (let j = 0; j < 420; j++) circ("#ffffff", r() * w, r() * h, 1.6 + r() * 3.6);
  }
  // Fast tiled print grain (works cleanly at 1080p and 4K 3840x2160 without scanning 8M pixels).
  const grain = document.createElement("canvas");
  grain.width = grain.height = 128;
  const gc = grain.getContext("2d")!;
  const gi = gc.createImageData(128, 128);
  for (let i = 0; i < gi.data.length; i += 4) {
    const v = r() > 0.5 ? 255 : 0;
    gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = v;
    gi.data[i + 3] = 5;
  }
  gc.putImageData(gi, 0, 0);
  const pat = c.createPattern(grain, "repeat");
  if (pat) {
    c.fillStyle = pat;
    c.fillRect(0, 0, w, h);
  }
}
