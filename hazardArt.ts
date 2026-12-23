import * as T from "three";
import { center, obstacles, type Obstacle } from "./hazards";
import { track } from "./courses";

type Kind = Obstacle["kind"];
type Brush = CanvasRenderingContext2D;
type Put = (g: T.Group, s: number, x: number, h: number) => T.Group;
const ink = "#1a1832",
  red = "#eb302b",
  sun = "#ffbd34",
  cream = "#fff3d4",
  vermilion = "#fd4634";
const tau = Math.PI * 2;
function disc(c: Brush, fill: string, x: number, y: number, r: number, h = r) {
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function poly(c: Brush, fill: string, ...p: number[]) {
  c.beginPath();
  for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function decal(size: number, draw: (c: Brush) => void) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  c.scale(size / 512, size / 512);
  draw(c);
  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  tx.anisotropy = 2;
  return tx;
}

// Two expressive brows and a twisting moustache distinguish the tumbling
// dolls from collectible gifts. Painted at runtime, all art stays local.
function daruma(c: Brush) {
  c.fillStyle = red;
  c.fillRect(0, 0, 512, 512);
  disc(c, "#a51d31", 256, 236, 226, 169);
  disc(c, sun, 256, 222, 221, 163);
  disc(c, cream, 256, 222, 212, 154);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(256, 0);
    c.scale(side, 1);
    disc(c, ink, 96, 214, 65, 56);
    disc(c, "#fffdf4", 96, 214, 58, 50);
    disc(c, ink, 83, 213, 34, 41);
    disc(c, "#fffdfa", 75, 200, 9);
    disc(c, "#fb8062", 143, 278, 31, 14);
    // Brush-like eyebrows and whiskers.
    poly(
      c,
      ink,
      6,
      179,
      25,
      141,
      56,
      123,
      136,
      104,
      151,
      88,
      158,
      121,
      124,
      145,
      54,
      164,
      43,
      177,
      20,
      194,
    );
    poly(c, ink, 23, 138, 63, 105, 114, 100, 132, 88, 120, 112);
    c.beginPath();
    c.moveTo(0, 300);
    c.bezierCurveTo(55, 251, 93, 344, 169, 298);
    c.bezierCurveTo(114, 376, 45, 295, 0, 318);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(130 + 27 * i, 394 - i * 8);
      c.rotate(-0.8 + 0.2 * i);
      disc(c, sun, 0, 0, 10, 57);
      c.restore();
    }
    c.restore();
  }
  disc(c, "#dd2921", 256, 274, 21, 15);
  poly(c, ink, 222, 331, 289, 331, 256, 364);
  // Golden festival crest.
  disc(c, ink, 256, 440, 64);
  disc(c, sun, 256, 440, 58);
  disc(c, "#bc2528", 256, 440, 45);
  c.save();
  c.translate(256, 440);
  for (let i = 0; i < 5; i++) {
    disc(c, cream, 0, -20, 11, 16);
    c.rotate(tau / 5);
  }
  disc(c, sun, 0, 0, 9);
  c.restore();
}
function taiko(c: Brush) {
  c.fillStyle = ink;
  c.fillRect(0, 0, 512, 512);
  for (const [color, r] of [
    [sun, 244],
    [ink, 222],
    [cream, 214],
    [red, 175],
    [ink, 167],
  ] as const)
    disc(c, color, 256, 256, r);
  c.translate(256, 256);
  for (let i = 0; i < 24; i++) {
    disc(c, ink, 0, -194, 9);
    disc(c, sun, 0, -194, 4);
    c.rotate(tau / 24);
  }
  // Triple comma crest on the drum skin.
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i === 0 ? sun : vermilion;
    c.beginPath();
    c.moveTo(133, -54);
    c.bezierCurveTo(44, -152, -21, 2, -86, -42);
    c.bezierCurveTo(-150, -101, -19, -224, 133, -54);
    c.fill();
    c.rotate(tau / 3);
  }
  disc(c, cream, 0, 0, 22);
}
function fence(c: Brush) {
  c.fillStyle = ink;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = sun;
  c.fillRect(7, 23, 498, 467);
  c.fillStyle = ink;
  c.fillRect(12, 46, 488, 421);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(256, 0);
    c.scale(side, 1);
    for (let i = 0; i < 3; i++) {
      const x = 79 + 57 * i;
      poly(
        c,
        i % 2 ? cream : sun,
        x,
        84,
        x + 37,
        84,
        x + 78,
        256,
        x + 37,
        427,
        x,
        427,
        x + 41,
        256,
      );
    }
    c.restore();
  }
  poly(c, red, 172, 255, 256, 9, 340, 255, 256, 503);
  poly(c, cream, 242, 138, 270, 138, 265, 299, 247, 299);
  disc(c, cream, 256, 356, 11, 29);
}
function toriiFace(c: Brush) {
  c.fillStyle = "#c1271e"; c.fillRect(0, 0, 512, 512);
  c.fillStyle = "#fff3d4"; c.fillRect(56, 56, 400, 400);
  disc(c, "#eb302b", 256, 256, 130);
  disc(c, "#ffbd34", 256, 256, 92);
  c.fillStyle = "#1a1832";
  c.font = "900 120px sans-serif"; c.textAlign = "center";
  c.fillText("鳥", 256, 300);
}
function tongFace(c: Brush) {
  c.fillStyle = "#7a4a21"; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? "#8f5a2a" : "#6b3f1c";
    c.fillRect(i * 86, 0, 84, 512);
  }
  c.fillStyle = "#2b2b3a";
  c.fillRect(0, 70, 512, 42); c.fillRect(0, 400, 512, 42);
  disc(c, "#ffbd34", 256, 256, 74);
  c.fillStyle = "#1a1832"; c.font = "900 84px sans-serif"; c.textAlign = "center";
  c.fillText("酒", 256, 286);
}
function anginFace(c: Brush) {
  c.fillStyle = "#123a5e"; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = i % 2 ? "#7fe7ff" : "#ffffff";
    c.lineWidth = 26 - i * 3; c.beginPath();
    c.arc(256, 256, 60 + i * 42, i * 1.2, i * 1.2 + 4.2); c.stroke();
  }
  disc(c, "#ffffff", 256, 256, 34);
}
function paluFace(c: Brush) {
  c.fillStyle = "#3a3a48"; c.fillRect(0, 0, 512, 512);
  disc(c, "#ffd23e", 256, 256, 150);
  c.fillStyle = "#1a1832"; c.font = "900 150px sans-serif"; c.textAlign = "center";
  c.fillText("!", 256, 310);
}
function apiFace(c: Brush) {
  c.fillStyle = "#d63c14"; c.fillRect(0, 0, 512, 512);
  disc(c, "#ff9b27", 256, 256, 190);
  disc(c, "#ffd23e", 256, 280, 120);
  disc(c, "#fff3d4", 256, 310, 62);
}
function laserFace(c: Brush) {
  c.fillStyle = "#12002e"; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "#ff2fd6"; c.lineWidth = 34;
  for (let i = -1; i < 4; i++) {
    c.beginPath(); c.moveTo(i * 170, 512); c.lineTo(i * 170 + 256, 0); c.stroke();
  }
  disc(c, "#ffffff", 256, 256, 44);
}
function licinFace(c: Brush) {
  c.fillStyle = "#bfe6ff"; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "#ffffff"; c.lineWidth = 20;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    c.beginPath(); c.moveTo(256, 256);
    c.lineTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); c.stroke();
  }
  disc(c, "#54b9ff", 256, 256, 52);
}
function warning(c: Brush) {
  c.fillStyle = "rgba(90,18,24,.4)";
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = "rgba(245,51,24,.64)";
  c.fillRect(0, 0, 512, 365);
  c.fillStyle = sun;
  c.fillRect(0, 0, 20, 512);
  c.fillRect(492, 0, 20, 512);
  c.fillStyle = ink;
  c.fillRect(0, 359, 512, 153);
  for (let j = 0; j < 6; j++) {
    const x = j * 88 - 8;
    poly(c, sun, x, 371, x + 44, 371, x + 12, 496, x - 32, 496);
  }
  c.fillStyle = cream;
  c.fillRect(0, 496, 512, 16);
}

// Bake all trim, rims, pegs and painted faces into one draw call per prop.
function buildBody(kind: Kind) {
  const vertices: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const vec = new T.Vector3(),
    normal = new T.Vector3();
  const light = new T.Vector3(-0.5, 0.87, 0.4).normalize();
  const color = new T.Color();
  function part(
    geo: T.BufferGeometry,
    fill: string,
    x: number,
    y: number,
    z: number,
    rx = 0,
    rz = 0,
    painted = false,
  ) {
    const matrix = new T.Matrix4().makeRotationFromEuler(
      new T.Euler(rx, 0, rz),
    );
    const pos = geo.getAttribute("position"),
      n = geo.getAttribute("normal");
    for (let j = 0; j < (geo.index?.count ?? pos.count); j++) {
      const i = geo.index ? geo.index.getX(j) : j;
      vec.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(n, i).applyMatrix4(matrix);
      vertices.push(vec.x + x, vec.y + y, vec.z + z);
      const lit = normal.dot(light);
      const shade = lit < -0.22 ? 0.49 : lit < 0.25 ? 0.79 : 1;
      color.set(fill).multiplyScalar(shade);
      colors.push(color.r, color.g, color.b);
      if (painted && normal.z >= 0) {
        const u = kind === "barrier" ? vec.x / 4.15 : vec.x / 1.94;
        const v = kind === "barrier" ? vec.y / 1.2 : vec.y / 1.94;
        uv.push(
          Math.min(0.998, Math.max(0.002, u + 0.5)),
          Math.min(0.998, Math.max(0.002, v + 0.5)),
        );
      } else uv.push(0.001, 0.001);
    }
    geo.dispose();
  }
  // Corner texels are reserved white for plain vertex-coloured geometry.
  const tx = decal(512, (c) => {
    if (kind === "daruma") daruma(c);
    else if (kind === "taiko") taiko(c);
    else if (kind === "torii") toriiFace(c);
    else if (kind === "tong") tongFace(c);
    else if (kind === "angin") anginFace(c);
    else if (kind === "palu") paluFace(c);
    else if (kind === "api") apiFace(c);
    else if (kind === "laser") laserFace(c);
    else if (kind === "licin") licinFace(c);
    else fence(c);
    c.fillStyle = "#fff";
    c.fillRect(0, 502, 10, 10);
  });
  const cylinder = (r: number, h: number, segments = 24) =>
    new T.CylinderGeometry(r, r, h, segments);
  const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
  if (kind === "daruma") {
    part(
      new T.SphereGeometry(1.11, 28, 18).scale(0.96, 1.05, 0.88),
      ink,
      0,
      0,
      0,
    );
    part(
      new T.SphereGeometry(1.08, 28, 18).scale(0.96, 1.05, 0.88),
      "#ffffff",
      0,
      0.013,
      0.072,
      0,
      0,
      true,
    );
    part(cylinder(0.72, 0.19), ink, 0, -0.965, 0);
    part(cylinder(0.75, 0.075), sun, 0, -0.91, 0);
    part(
      new T.SphereGeometry(1, 10, 6).scale(0.15, 0.046, 0.09),
      cream,
      -0.28,
      1.03,
      0.29,
    );
  } else if (kind === "taiko") {
    part(cylinder(1.075, 1.13), ink, 0, 0, 0, Math.PI / 2);
    part(cylinder(1.089, 0.83), vermilion, 0, 0, 0, Math.PI / 2);
    for (let side of [-1, 1]) {
      part(cylinder(1.097, 0.068), sun, 0, 0, 0.406 * side, Math.PI / 2);
      part(cylinder(1.11, 0.12), ink, 0, 0, 0.595 * side, Math.PI / 2);
    }
    part(new T.CircleGeometry(0.99, 32), "#ffffff", 0, 0, 0.661, 0, 0, true);
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      part(
        box(0.079, 0.06, 0.75),
        cream,
        1.086 * Math.sin(a),
        1.086 * Math.cos(a),
        0,
        0,
        -a,
      );
    }
  } else if (kind === "torii") {
    // Mini torii gate: two vermilion pillars, double lintel, centre plaque.
    for (const side of [-1, 1]) {
      part(cylinder(0.21, 2.3, 12), vermilion, side * 0.82, 0, 0);
      part(cylinder(0.27, 0.22, 12), ink, side * 0.82, -1.08, 0);
      part(cylinder(0.24, 0.16, 12), sun, side * 0.82, 0.62, 0);
    }
    part(box(2.75, 0.3, 0.42), ink, 0, 1.28, 0);
    part(box(2.55, 0.24, 0.36), vermilion, 0, 1.08, 0);
    part(box(2.15, 0.2, 0.3), vermilion, 0, 0.62, 0);
    part(box(0.34, 0.72, 0.3), ink, 0, 0.92, 0);
    part(new T.PlaneGeometry(0.62, 0.62), "#fff", 0, 0.92, 0.17, 0, 0, true);
    for (const side of [-1, 1])
      part(box(0.62, 0.34, 0.14), sun, side * 1.18, 1.34, 0, 0, side * 0.28);
  } else if (kind === "tong") {
    // Sake barrel with iron bands and painted face.
    part(cylinder(0.92, 1.85, 20), "#7a4a21", 0, 0, 0);
    part(cylinder(0.96, 0.2, 20), ink, 0, 0.68, 0);
    part(cylinder(0.96, 0.2, 20), ink, 0, -0.68, 0);
    part(cylinder(0.8, 0.14, 20), "#a9743a", 0, 0.96, 0);
    part(new T.PlaneGeometry(1.35, 1.35), "#fff", 0, 0, 0.93, 0, 0, true);
  } else if (kind === "angin") {
    // Floating wind vortex: concentric swirl rings, spun in draw.
    part(new T.TorusGeometry(1.0, 0.16, 8, 28), "#123a5e", 0, 0, 0);
    part(new T.TorusGeometry(0.72, 0.13, 8, 24), "#7fe7ff", 0, 0, 0.08);
    part(new T.TorusGeometry(0.44, 0.11, 8, 20), cream, 0, 0, 0.16);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      part(box(0.26, 0.85, 0.1), i % 2 ? "#7fe7ff" : "#ffffff",
        Math.sin(a) * 0.86, Math.cos(a) * 0.86, 0.12, 0, -a + 0.55);
    }
    part(new T.SphereGeometry(0.26, 12, 8), sun, 0, 0, 0.2);
    part(new T.CircleGeometry(0.4, 20), "#fff", 0, 0, -0.06, 0, 0, true);
  } else if (kind === "palu") {
    // Palu ayun raksasa: gagang panjang + kepala palu bergaris bahaya.
    part(cylinder(0.14, 2.6, 10), "#7a4a21", 0, 1.15, 0);
    part(box(2.5, 1.35, 1.1), "#3a3a48", 0, -0.35, 0);
    part(box(2.56, 0.34, 1.16), sun, 0, -0.35, 0);
    part(new T.PlaneGeometry(1.15, 1.15), "#fff", 0, -0.35, 0.57, 0, 0, true);
    for (const side of [-1, 1])
      part(cylinder(0.3, 0.24, 12), ink, side * 1.28, -0.35, 0, 0, Math.PI / 2);
  } else if (kind === "api") {
    // Bola api menggelinding: inti membara + lidah api.
    part(new T.SphereGeometry(1.08, 20, 14), "#d63c14", 0, 0, 0);
    part(new T.SphereGeometry(0.92, 18, 12), "#ffffff", 0, 0, 0.18, 0, 0, true);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      part(new T.ConeGeometry(0.3, 0.85, 7), i % 2 ? "#ff9b27" : sun,
        Math.sin(a) * 1.02, Math.cos(a) * 1.02, -0.1, 0, -a);
    }
  } else if (kind === "laser") {
    // Gerbang laser: dua tiang + sinar menyilang, celah di tengah jalan lain.
    for (const side of [-1, 1]) {
      part(box(0.42, 2.7, 0.42), ink, side * 1.25, 0, 0);
      part(new T.SphereGeometry(0.3, 12, 8), "#ff2fd6", side * 1.25, 1.28, 0);
      part(box(0.6, 0.3, 0.6), sun, side * 1.25, -1.28, 0);
    }
    part(box(2.9, 0.22, 0.22), "#ff2fd6", 0, 0.95, 0);
    part(box(2.9, 0.16, 0.16), "#ffffff", 0, 0.95, 0.06);
    part(box(3.1, 0.2, 0.2), "#ff2fd6", 0, 0, 0, 0, 0.62);
    part(box(3.1, 0.2, 0.2), "#ff2fd6", 0, 0, 0, 0, -0.62);
    part(new T.PlaneGeometry(0.8, 0.8), "#fff", 0, 0, 0.16, 0, 0, true);
  } else if (kind === "licin") {
    // Lantai es licin: lempeng biru mengkilap + kristal.
    part(cylinder(1.55, 0.22, 24), "#54b9ff", 0, -0.95, 0);
    part(cylinder(1.32, 0.26, 24), "#bfe6ff", 0, -0.9, 0);
    part(new T.CircleGeometry(1.18, 24).rotateX(-Math.PI / 2), "#fff", 0, -0.76, 0, 0, 0, true);
    for (const [x, z, h] of [[-0.95, 0.4, 0.95], [0.9, -0.35, 1.25], [0.25, 0.85, 0.7]] as const)
      part(new T.ConeGeometry(0.34, h, 6), "#eaf6ff", x, -0.8 + h / 2, z, 0, x * 0.35);
  } else {
    for (const side of [-1, 1]) {
      const x = side * 1.72;
      part(box(0.38, 2, 0.4), ink, x, -0.16, 0);
      part(box(0.68, 0.27, 1.03), ink, x, -1.02, 0);
      part(box(0.54, 0.075, 0.94), sun, x, -0.875, 0);
      part(cylinder(0.215, 0.15, 10), ink, x, 0.81, 0);
      part(cylinder(0.162, 0.24, 10), red, x, 1, 0);
      part(cylinder(0.168, 0.103, 10), cream, x, 1, 0);
      part(cylinder(0.189, 0.083, 10), ink, x, 1.155, 0);
    }
    part(box(4.24, 1.31, 0.45), red, 0, 0, 0);
    part(box(4.3, 1.4, 0.32), ink, 0, 0, 0);
    part(new T.PlaneGeometry(4.15, 1.2), "#fff", 0, 0, 0.23, 0, 0, true);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map: tx, vertexColors: true }),
  );
}
export function createHazards(scene: T.Scene, put: Put) {
  const props = {
    daruma: buildBody("daruma"),
    taiko: buildBody("taiko"),
    barrier: buildBody("barrier"),
    torii: buildBody("torii"),
    tong: buildBody("tong"),
    angin: buildBody("angin"),
    palu: buildBody("palu"),
    api: buildBody("api"),
    laser: buildBody("laser"),
    licin: buildBody("licin"),
  };
  const decalMaterial = new T.MeshBasicMaterial({
    map: decal(256, warning),
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const markings = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pool = obstacles(0).map((h) => {
    return [0, 1].map(() => {
      const root = new T.Group();
      const body = props[h.kind].clone();
      const pad = new T.Mesh(markings, decalMaterial);
      pad.scale.set(2 * h.hit, 1, 4.35);
      pad.position.set(0, 0.073, 1.55);
      root.add(body, pad);
      root.visible = false;
      scene.add(root);
      return { root, body };
    });
  });
  return (distance: number, time: number) => {
    // Keep the first row visible while approaching it over the finish line.
    const length = track.length;
    const lap = Math.floor(distance / length);
    for (let j = 0; j < pool.length; j++) {
      const row = obstacles(lap)[j];
      const next = lap * length + row.s < distance - 1.6;
      const targetLap = next ? lap + 1 : lap;
      const h = obstacles(targetLap)[j];
      const delta = targetLap * length + h.s - distance;
      for (let i = 0; i < 2; i++) {
        const { root, body } = pool[j][i];
        root.visible =
          targetLap < track.laps && delta <= 173 && i < h.lanes.length;
        if (!root.visible) continue;
        const x = center(h, h.lanes[i], time);
        put(root, h.s, x, 0);
        const phase = h.phase + time * h.rate;
        const wobble = h.kind === "daruma";
        body.position.y =
          h.kind === "palu"
            ? 2.15
            : h.kind === "laser"
              ? 1.42
              : h.kind === "licin"
                ? 1.0
                : h.kind === "api"
                  ? 1.12 + 0.08 * Math.abs(Math.sin(time * 9 + h.s))
                  : h.kind === "torii"
                    ? 1.18
            : h.kind === "tong"
              ? 0.98 + 0.05 * Math.abs(Math.sin(time * 6 + h.s))
              : h.kind === "angin"
                ? 1.55
                : wobble
                  ? 1.26 + 0.09 * Math.sin(time * 5 + h.s)
                  : 1.17;
        body.rotation.z =
          h.kind === "palu"
            ? Math.sin(phase) * 0.62
            : h.kind === "api"
              ? -time * 6 - h.phase
              : h.kind === "angin"
                ? time * 7 + h.phase
            : h.kind === "tong"
              ? Math.sin(phase) * 0.22
              : wobble
                ? -0.18 * Math.cos(phase)
                : h.kind === "taiko"
                  ? -x * 0.92 + i
                  : 0;
        body.rotation.y =
          h.kind === "tong"
            ? Math.sin(time * 3 + h.s) * 0.3
            : wobble
              ? 0.15 * Math.sin(phase)
              : 0;
        // Let the camera pass without the prop popping up over the rider.
        const k = T.MathUtils.smoothstep(delta, -1.6, 0.15);
        body.scale.setScalar(k);
      }
    }
  };
}
