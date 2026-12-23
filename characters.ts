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
const ink = 0x16203b,
  shadow = 0x0e152c,
  gold = 0xffbc2e,
  lemon = 0xffe47a;
const ivory = 0xfff7e8,
  pearl = 0xeaded6,
  red = 0xf42c28;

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
  [red, 0x991224, 0x1d2b52, ivory, ink],
  [0x00c4d4, 0x066184, 0x183861, 0x7ef2f5, 0x123e6b],
  [0x9a4eff, 0x5c2b91, 0x352059, 0xd9b8ff, 0x462268],
  [0xffb514, 0xba4518, 0x4f2c36, 0xffe08a, 0x4d2730],
  [0x34cc6a, 0x0f7052, 0x13383d, 0x9ef5be, 0x124a42],
  [0xff4c88, 0xa1205a, 0x57204d, 0xffb8d2, 0x632248],
];

// 14 Character skins: vivid, high-contrast saturated palettes readable on all 5 maps
export const charSkins = [
  { name: "KLASIK", coat: 0xf42c28, shade: 0x991224, helmet: 0x1d2b52, accent: 0xffc636, css: "#f42c28" },
  { name: "NEON", coat: 0x00e5ff, shade: 0x0063e6, helmet: 0x18073d, accent: 0xff2fd6, css: "#00e5ff" },
  { name: "EMAS", coat: 0xffbc14, shade: 0xa65900, helmet: 0x3b1f05, accent: 0xfff5b8, css: "#ffb800" },
  { name: "SAKURA", coat: 0xff4f94, shade: 0xb3205e, helmet: 0x4d1743, accent: 0xffe6f2, css: "#ff4f94" },
  { name: "HUTAN", coat: 0x20c966, shade: 0x0b6340, helmet: 0x0a2e22, accent: 0xd8ff4d, css: "#20c966" },
  { name: "GALAKSI", coat: 0x7b2cff, shade: 0x340c70, helmet: 0x140436, accent: 0x3df5ff, css: "#7b2cff" },
  { name: "SALJU", coat: 0x5cc4ff, shade: 0x1a68a8, helmet: 0x12385e, accent: 0xff4252, css: "#5cc4ff" },
  { name: "HITAM", coat: 0x26293b, shade: 0x0f111c, helmet: 0x151826, accent: 0xffd438, css: "#2c3045" },
  { name: "ROBOT", coat: 0x7c95bf, shade: 0x3a4d70, helmet: 0xc2d5f5, accent: 0x00f2ee, css: "#7c95bf" },
  { name: "NINJA", coat: 0x20233a, shade: 0x0d0f1e, helmet: 0x20233a, accent: 0xff2e34, css: "#232640" },
  { name: "ASTRONOT", coat: 0xf4f8ff, shade: 0x89a1cc, helmet: 0xffc428, accent: 0xf6372b, css: "#eef4ff" },
  { name: "BAJAK LAUT", coat: 0xb02820, shade: 0x5c110d, helmet: 0x18223d, accent: 0xffcb3d, css: "#b02820" },
  { name: "PENYIHIR", coat: 0x5e24cc, shade: 0x2b0d6b, helmet: 0x4b18ab, accent: 0xffd447, css: "#5e24cc" },
  { name: "SAMURAI", coat: 0xba1c32, shade: 0x630c1c, helmet: 0xa1152a, accent: 0xffce3d, css: "#ba1c32" },
];

// 18 Vehicle skins: saturated crisp hues — ZERO pale/washed-out plumage, distinct on all 5 maps
export const vehSkins = [
  { name: "BANGAU PUTIH", body: ivory, tip: ink, accent: 0xf42c28, css: "#fff6e5" },
  { name: "NEON PINK", body: 0xff52c8, tip: 0x42005c, accent: 0x00f0ff, css: "#ff2fd6" },
  { name: "EMAS", body: 0xffc124, tip: 0x7a3400, accent: 0xfff4b8, css: "#ffb300" },
  { name: "MINT", body: 0x26e6a0, tip: 0x064f45, accent: 0xd8ff66, css: "#1fd995" },
  { name: "GALAKSI", body: 0x6b2cf5, tip: 0x18043d, accent: 0x38f2ff, css: "#6b2cf5" },
  { name: "ES BIRU", body: 0x38b6ff, tip: 0x0b3a78, accent: 0xe8f9ff, css: "#2aaeff" },
  { name: "API", body: 0xff5a1f, tip: 0x731008, accent: 0xffdc4a, css: "#ff5a1f" },
  { name: "BAYANGAN", body: 0x2e3654, tip: 0x0b0e1c, accent: 0x00e8ff, css: "#2e3654" },
  { name: "NAGA API", body: 0x3ec442, tip: 0xe6351c, accent: 0xffcb54, css: "#3ec442" },
  { name: "ROKET", body: 0xf4f7ff, tip: 0xe82e24, accent: 0xffcb54, css: "#e8eeff" },
  { name: "BALON UDARA", body: 0xff407a, tip: 0xc21f5e, accent: 0xffcb54, css: "#ff407a" },
  { name: "PESAWAT KERTAS", body: 0xf8fbff, tip: 0x2aa8ff, accent: 0xf6372b, css: "#eef6ff" },
  { name: "KURA TERBANG", body: 0x24b85e, tip: 0x0b5944, accent: 0xffcb54, css: "#24b85e" },
  { name: "MOBIL TERBANG", body: 0xffc824, tip: 0x182039, accent: 0xf6372b, css: "#ffc824" },
  { name: "DINO", body: 0x45c440, tip: 0x1f6e2b, accent: 0xff8c2b, css: "#45c440" },
  { name: "AYAM", body: 0xfffaf0, tip: 0xf12828, accent: 0xff9b27, css: "#fff6e5" },
  { name: "UNICORN", body: 0xff9ce0, tip: 0xe61eb8, accent: 0xffcb54, css: "#ff8cd9" },
  { name: "KOI", body: 0xff7024, tip: 0xe8261e, accent: 0xfff6e5, css: "#ff7024" },
];

export type Skin = { char: number; veh: number };
export const isGroundedVehicle = (veh: number) =>
  veh === 13 || veh === 14 || veh === 15 || veh === 16;
export const isWalkerVehicle = (veh: number) =>
  veh === 14 || veh === 15 || veh === 16;

// ---------- 4K High-Resolution Procedural Surface Textures & Anisotropy ----------
type DetailKind = "none" | "fabric" | "feather" | "scale" | "panel" | "paper" | "magic";

let maxAnisotropy = 4;
export function setCharacterMaxAnisotropy(n: number) {
  maxAnisotropy = Math.max(1, Math.min(16, n | 0));
  for (const tex of detailTexCache.values()) {
    tex.anisotropy = Math.min(maxAnisotropy, tex.userData.targetAniso || 4);
    tex.needsUpdate = true;
  }
}

// Smooth anti-aliased 3-band cel shading ramp (crisp poster breaks without jagged 4K stair-stepping)
const toonRamp = (() => {
  const w = 64;
  const data = new Uint8Array(w * 4);
  for (let i = 0; i < w; i++) {
    const u = i / (w - 1);
    let v: number;
    if (u < 0.34) v = 148;
    else if (u < 0.40) v = Math.round(148 + ((u - 0.34) / 0.06) * (216 - 148));
    else if (u < 0.69) v = 216;
    else if (u < 0.75) v = Math.round(216 + ((u - 0.69) / 0.06) * (255 - 216));
    else v = 255;
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new T.DataTexture(data, w, 1, T.RGBAFormat);
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

const detailTexCache = new Map<string, T.CanvasTexture>();

function getDetailTexture(kind: DetailKind, texTier: 0 | 1 | 2): T.CanvasTexture | null {
  if (kind === "none" || texTier === 0) return null;
  const key = `${kind}:${texTier}`;
  const hit = detailTexCache.get(key);
  if (hit) return hit;

  const size = texTier >= 2 ? 1024 : 512;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  const sc = size / 512;
  c.scale(sc, sc);

  // Bright neutral base so saturated vertex colors stay vivid & never muddy
  c.fillStyle = "#f7f7fa";
  c.fillRect(0, 0, 512, 512);

  if (kind === "fabric") {
    // Crisp racing lacquer twill weave + fine stitch seam lines
    c.strokeStyle = "rgba(24,36,68,0.08)";
    c.lineWidth = 2;
    for (let i = -512; i < 1024; i += 16) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 512, 512);
      c.stroke();
    }
    c.strokeStyle = "rgba(255,255,255,0.45)";
    c.lineWidth = 1.5;
    for (let i = -512; i < 1024; i += 32) {
      c.beginPath();
      c.moveTo(i + 4, 0);
      c.lineTo(i + 516, 512);
      c.stroke();
    }
    // Tailored racing panel seams
    c.strokeStyle = "rgba(20,30,58,0.16)";
    c.lineWidth = 2.5;
    c.setLineDash([10, 6]);
    for (const y of [128, 384]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(512, y);
      c.stroke();
    }
    c.setLineDash([]);
  } else if (kind === "feather") {
    // Crisp overlapping anime crane/bird plumage arcs & quill highlight lines
    const rows = 8;
    const cols = 8;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = -1; r <= rows; r++) {
      const off = (r & 1) ? cw * 0.5 : 0;
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + off;
        const cy = r * rh;
        c.fillStyle = (r + col) % 2 ? "#ffffff" : "#f2f4fa";
        c.beginPath();
        c.arc(cx, cy, cw * 0.62, 0.1 * PI, 0.9 * PI);
        c.fill();
        c.strokeStyle = "rgba(26,42,78,0.18)";
        c.lineWidth = 2.2;
        c.stroke();
        // Delicate feather quill highlight
        c.strokeStyle = "rgba(255,255,255,0.75)";
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(cx, cy + 4);
        c.lineTo(cx, cy + rh * 0.68);
        c.stroke();
      }
    }
  } else if (kind === "scale") {
    // Stylized Japanese dragon / dino / turtle / koi interlocking scales
    const rows = 10;
    const cols = 8;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = -1; r <= rows; r++) {
      const off = (r & 1) ? cw * 0.5 : 0;
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + off;
        const cy = r * rh;
        const g = c.createRadialGradient(cx, cy + rh * 0.15, 2, cx, cy + rh * 0.25, cw * 0.6);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.65, "#f0f3f9");
        g.addColorStop(1, "#d8dfee");
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx, cy, cw * 0.56, 0.08 * PI, 0.92 * PI);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(18,32,62,0.22)";
        c.lineWidth = 2.2;
        c.stroke();
      }
    }
  } else if (kind === "panel") {
    // Aerospace / GT racing metallic panels with clean bevels & micro-rivets
    c.fillStyle = "#f9fafe";
    c.fillRect(0, 0, 512, 512);
    // Subtle brushed metal lines
    c.strokeStyle = "rgba(255,255,255,0.6)";
    c.lineWidth = 1;
    for (let y = 0; y < 512; y += 6) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(512, y);
      c.stroke();
    }
    const grid = 128;
    for (let gx = 0; gx < 512; gx += grid) {
      for (let gy = 0; gy < 512; gy += grid) {
        c.fillStyle = ((gx + gy) / grid) % 2 ? "rgba(255,255,255,0.25)" : "rgba(20,34,66,0.04)";
        c.fillRect(gx + 3, gy + 3, grid - 6, grid - 6);
        // Dark seam + white top highlight
        c.strokeStyle = "rgba(18,32,64,0.24)";
        c.lineWidth = 2.4;
        c.strokeRect(gx + 1, gy + 1, grid - 2, grid - 2);
        c.strokeStyle = "rgba(255,255,255,0.7)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(gx + 4, gy + 4);
        c.lineTo(gx + grid - 4, gy + 4);
        c.stroke();
        // Corner aerospace rivets
        c.fillStyle = "rgba(22,36,70,0.28)";
        for (const [rx, ry] of [[12, 12], [grid - 12, 12], [12, grid - 12], [grid - 12, grid - 12]]) {
          c.beginPath();
          c.arc(gx + rx, gy + ry, 3.2, 0, PI * 2);
          c.fill();
        }
      }
    }
  } else if (kind === "paper") {
    // Crisp Japanese washi paper fibers + stitched fold lines
    let s = 31337;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const len = 10 + rnd() * 28;
      const ang = rnd() * PI;
      c.strokeStyle = i % 2 ? "rgba(255,255,255,0.55)" : "rgba(30,48,88,0.08)";
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + cos(ang) * len, y + sin(ang) * len);
      c.stroke();
    }
    // Clean stitched fabric / origami crease stripes
    c.strokeStyle = "rgba(24,40,78,0.18)";
    c.lineWidth = 2.2;
    for (let x = 64; x < 512; x += 128) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 512);
      c.stroke();
    }
  } else if (kind === "magic") {
    // Pearlescent sheen waves + crisp 4-point starlight sparkles
    const g = c.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "#f2f0ff");
    g.addColorStop(1, "#ffffff");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    let s = 7717;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 42; i++) {
      const sx = rnd() * 512;
      const sy = rnd() * 512;
      const r = 6 + rnd() * 11;
      c.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.95)" : "rgba(220,235,255,0.7)";
      c.beginPath();
      c.moveTo(sx, sy - r);
      c.quadraticCurveTo(sx + r * 0.16, sy - r * 0.16, sx + r, sy);
      c.quadraticCurveTo(sx + r * 0.16, sy + r * 0.16, sx, sy + r);
      c.quadraticCurveTo(sx - r * 0.16, sy + r * 0.16, sx - r, sy);
      c.quadraticCurveTo(sx - r * 0.16, sy - r * 0.16, sx, sy - r);
      c.closePath();
      c.fill();
    }
  }

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  const targetAniso = texTier >= 2 ? 16 : 4;
  tex.userData.targetAniso = targetAniso;
  tex.anisotropy = Math.min(maxAnisotropy, targetAniso);
  detailTexCache.set(key, tex);
  return tex;
}

const toonMatPool = new Map<string, T.MeshToonMaterial>();

function getStyledToonMaterial(
  kind: DetailKind,
  texTier: 0 | 1 | 2,
  detailStrength = 0.28,
): T.MeshToonMaterial {
  const key = `${kind}:${texTier}:${detailStrength.toFixed(2)}`;
  const hit = toonMatPool.get(key);
  if (hit) return hit;

  const tex = getDetailTexture(kind, texTier);
  const mat = new T.MeshToonMaterial({
    vertexColors: true,
    gradientMap: toonRamp,
  });
  const strength = tex ? detailStrength : 0;
  mat.customProgramCacheKey = () => `soraToon4k_${key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDetailMap = { value: tex };
    shader.uniforms.uDetailStr = { value: strength };
    shader.vertexShader =
      "attribute float shine;\nvarying float vShine;\nvarying vec2 vDetailUv;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvShine = shine;\nvDetailUv = uv;",
      );
    shader.fragmentShader =
      `varying float vShine;\nvarying vec2 vDetailUv;\nuniform float uDetailStr;\n` +
      (tex ? "uniform sampler2D uDetailMap;\n" : "") +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        if (vShine > 0.001) {
          vec3 eye = normalize(vViewPosition);
          vec3 nrm = normalize(normal);
          ${
            tex
              ? `vec3 det = texture2D(uDetailMap, vDetailUv).rgb;
                 outgoingLight *= mix(vec3(1.0), det, uDetailStr);`
              : ""
          }
          // Self-lit emissive boost for glowing LEDs, headlights, flames, crystals (vShine > 1.15)
          if (vShine > 1.15) {
            outgoingLight = max(outgoingLight, vColor.rgb * 1.18);
          } else {
            // Crisp cel specular sheen + sky-tinted rim highlight (keeps dark skins readable on night maps!)
            vec3 h = normalize(eye + vec3(-0.55, 0.78, 0.36));
            float sheen = smoothstep(0.952, 0.985, dot(h, nrm));
            float rimBase = 1.0 - smoothstep(0.0, 0.38, abs(dot(eye, nrm)));
            float rimTop = smoothstep(-0.12, 0.62, nrm.y);
            float rim = rimBase * (0.35 + 0.65 * rimTop);
            outgoingLight += vShine * sheen * 0.48 * vec3(1.0, 0.96, 0.86);
            outgoingLight += rim * (0.14 + vShine * 0.24) * vec3(0.92, 0.95, 1.0);
          }
        } else {
          // Pure crisp dark ink outline (never washed out by ambient lighting or fog glow)
          outgoingLight = vColor.rgb;
        }
        #include <opaque_fragment>
        `,
      );
  };
  toonMatPool.set(key, mat);
  return mat;
}

// ---------- Tier-Aware LOD Geometry Pools (cached once, zero per-frame allocations) ----------
type GeoPool = {
  sph: T.BufferGeometry;
  cone: T.BufferGeometry;
  cyl: T.BufferGeometry;
  box: T.BufferGeometry;
  smooth: T.BufferGeometry;
  ellipse: T.BufferGeometry;
  small: T.BufferGeometry;
  coin: T.BufferGeometry;
  hat: T.BufferGeometry;
  diamond: T.BufferGeometry;
  vane: T.BufferGeometry;
  spike: T.BufferGeometry;
  rod: T.BufferGeometry;
  moon: T.BufferGeometry;
  brim: T.BufferGeometry;
  trim: T.BufferGeometry;
  torus: (radius: number, tube: number) => T.BufferGeometry;
};

const geoPools = new Map<0 | 1 | 2, GeoPool>();

function getGeoPool(lod: 0 | 1 | 2): GeoPool {
  const hit = geoPools.get(lod);
  if (hit) return hit;

  const sphW = lod === 2 ? 36 : lod === 1 ? 22 : 12;
  const sphH = lod === 2 ? 24 : lod === 1 ? 15 : 8;
  const cylS = lod === 2 ? 32 : lod === 1 ? 18 : 10;
  const torR = lod === 2 ? 14 : lod === 1 ? 8 : 6;
  const torT = lod === 2 ? 40 : lod === 1 ? 24 : 16;

  const torusCache = new Map<string, T.BufferGeometry>();
  const torus = (radius: number, tube: number) => {
    const k = `${radius.toFixed(3)}:${tube.toFixed(3)}`;
    let g = torusCache.get(k);
    if (!g) {
      g = new T.TorusGeometry(radius, tube, torR, torT);
      g.userData.isTorus = true;
      torusCache.set(k, g);
    }
    return g;
  };

  const moon = new T.TorusGeometry(0.366, 0.097, torR, torT, PI * 1.1).rotateZ(0.95 * PI);
  moon.userData.isTorus = true;
  const brim = new T.TorusGeometry(0.462, 0.037, torR, torT + 8).rotateX(PI * 0.5);
  brim.userData.isTorus = true;
  const trim = new T.TorusGeometry(0.46, 0.036, Math.max(6, torR - 2), torT);
  trim.userData.isTorus = true;

  const pool: GeoPool = {
    sph: new T.SphereGeometry(0.5, sphW, sphH),
    cone: new T.ConeGeometry(0.5, 1, cylS),
    cyl: new T.CylinderGeometry(0.5, 0.5, 1, cylS),
    box: new T.BoxGeometry(1, 1, 1),
    smooth: new T.SphereGeometry(0.5, lod === 2 ? 42 : lod === 1 ? 28 : 16, lod === 2 ? 28 : lod === 1 ? 18 : 11),
    ellipse: new T.SphereGeometry(0.5, lod === 2 ? 28 : lod === 1 ? 18 : 12, lod === 2 ? 18 : lod === 1 ? 12 : 8),
    small: new T.SphereGeometry(0.5, lod === 2 ? 18 : lod === 1 ? 12 : 9, lod === 2 ? 12 : lod === 1 ? 9 : 7),
    coin: new T.CylinderGeometry(0.5, 0.5, 1, cylS).rotateX(PI / 2),
    hat: new T.ConeGeometry(0.5, 1, lod === 2 ? 40 : lod === 1 ? 28 : 16),
    diamond: new T.OctahedronGeometry(0.5),
    vane: new T.ConeGeometry(0.5, 1, 5),
    spike: new T.ConeGeometry(0.5, 1, lod === 2 ? 24 : lod === 1 ? 14 : 10),
    rod: new T.CylinderGeometry(0.5, 0.5, 1, lod === 2 ? 22 : lod === 1 ? 14 : 10),
    moon,
    brim,
    trim,
    torus,
  };
  geoPools.set(lod, pool);
  return pool;
}

// Reusable scratch math objects (zero allocations during baking)
const _p = new T.Vector3();
const _n = new T.Vector3();
const _u = new T.Vector3();
const _q = new T.Quaternion();
const _e = new T.Euler();
const _pos = new T.Vector3();
const _scl = new T.Vector3();
const _m = new T.Matrix4();
const _nm = new T.Matrix3();
const _col = new T.Color();

// Rigid sub-group mesh baker: merges many primitive parts + smooth back-face ink outlines
// into ONE single draw call per articulated sub-group (reduces draw calls by 75-90%!).
class PartBaker {
  private verts: number[] = [];
  private norms: number[] = [];
  private uvs: number[] = [];
  private cols: number[] = [];
  private shines: number[] = [];
  private tris: number[] = [];

  add(
    geo: T.BufferGeometry,
    colHex: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    outline = 0.022,
    detailed = true,
    shineVal = 0.12,
  ) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _pos.set(x, y, z);
    _scl.set(sx, sy, sz);
    _m.compose(_pos, _q, _scl);
    _nm.getNormalMatrix(_m);

    const posAttr = geo.getAttribute("position");
    const normAttr = geo.getAttribute("normal");
    const uvAttr = geo.getAttribute("uv");
    const idx = geo.index;
    const isTorus = !!geo.userData.isTorus;
    const uvScale = Math.max(0.75, Math.cbrt(Math.abs(sx * sy * sz)) * 1.15);
    const shells = outline > 0 && detailed ? 2 : 1;

    for (let shell = 0; shell < shells; shell++) {
      _col.setHex(shell ? shadow : colHex);
      const start = this.verts.length / 3;
      const shVal = shell ? 0 : shineVal;
      for (let j = 0; j < posAttr.count; j++) {
        _p.fromBufferAttribute(posAttr, j);
        _n.fromBufferAttribute(normAttr, j);
        if (shell) {
          if (isTorus) {
            _u.copy(_n).normalize().applyMatrix3(_nm).normalize();
          } else {
            _u.copy(_p).normalize().applyQuaternion(_q);
          }
          _p.applyMatrix4(_m).addScaledVector(_u, outline);
          _n.applyMatrix3(_nm).normalize().negate();
        } else {
          _p.applyMatrix4(_m);
          _n.applyMatrix3(_nm).normalize();
        }
        this.verts.push(_p.x, _p.y, _p.z);
        this.norms.push(_n.x, _n.y, _n.z);
        if (uvAttr) {
          this.uvs.push(uvAttr.getX(j) * uvScale, uvAttr.getY(j) * uvScale);
        } else {
          this.uvs.push((_p.x + _p.z) * 0.65, _p.y * 0.65);
        }
        this.cols.push(_col.r, _col.g, _col.b);
        this.shines.push(shVal);
      }
      const triCount = idx ? idx.count : posAttr.count;
      for (let i = 0; i < triCount; i += 3) {
        const a = start + (idx ? idx.getX(i) : i);
        const b = start + (idx ? idx.getX(i + 1) : i + 1);
        const c = start + (idx ? idx.getX(i + 2) : i + 2);
        if (shell) this.tris.push(a, c, b);
        else this.tris.push(a, b, c);
      }
    }
  }

  finish(parent: T.Object3D, mat: T.Material) {
    if (!this.verts.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.verts, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.norms, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.cols, 3));
    g.setAttribute("shine", new T.Float32BufferAttribute(this.shines, 1));
    g.setIndex(this.tris);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    parent.add(m);
    return m;
  }
}

// GLB ellipsoids were authored as individual triangles. Weld shared positions & restore smooth normals.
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
type VehAnimOut = { dy?: number; rz?: number; rx?: number } | void;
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
  veh: number;
  customChar: boolean;
  vehicleAnim?: (t: number, run: number, phase: number, air: number, lean: number) => VehAnimOut;
  seatY: number;
};
const rigs = new WeakMap<T.Group, Rig>();

function vehDetailKind(veh: number): DetailKind {
  if (veh === 8 || veh === 12 || veh === 14 || veh === 17) return "scale";
  if (veh === 9 || veh === 13) return "panel";
  if (veh === 10 || veh === 11) return "paper";
  if (veh === 15) return "feather";
  if (veh === 16) return "magic";
  return "feather";
}

function charDetailKind(ch: number): DetailKind {
  if (ch === 8 || ch === 10) return "panel";
  if (ch === 5 || ch === 12) return "magic";
  return "fabric";
}

// 10 Custom Vehicle Models (veh 8..17): 4K smooth geometry + baked sub-groups + procedural surface detail + full animation
function addVehicle(
  model: T.Group,
  veh: number,
  detailed: boolean,
  lod: 0 | 1 | 2,
  texTier: 0 | 1 | 2,
): Rig["vehicleAnim"] {
  const vehGroup = new T.Group();
  model.add(vehGroup);
  const geo = getGeoPool(lod);
  const mat = getStyledToonMaterial(vehDetailKind(veh), texTier, veh === 11 ? 0.16 : 0.28);
  const grp = (parent: T.Object3D, x: number, y: number, z: number) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const part = (
    baker: PartBaker,
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    outline = 0.022,
    shineVal = 0.14,
  ) => baker.add(g, c, x, y, z, rx, ry, rz, sx, sy, sz, outline, detailed, shineVal);

  if (veh === 8) {
    // NAGA API — 4K emerald-jade fire dragon, sculpted snout, glowing gold eyes, swept horns, flapping wings, fire tail
    const body = grp(vehGroup, 0, 0, 0);
    const bBody = new PartBaker();
    part(bBody, geo.sph, 0x3ec442, 0, 0.98, 0.12, 0, 0, 0, 1.22, 1.04, 2.30, 0.024, 0.18);
    part(bBody, geo.sph, 0xf8ecc0, 0, 0.76, -0.02, 0, 0, 0, 0.88, 0.74, 1.92, 0, 0.08);
    // Belly ribs for 4K readability
    for (let i = 0; i < 4; i++)
      part(bBody, geo.sph, 0xe8c474, 0, 0.64, -0.45 + i * 0.36, 0, 0, 0, 0.76 - i * 0.04, 0.14, 0.22, 0, 0.12);
    // Crimson & gold rider saddle (clean, zero dorsal spikes underneath rider!)
    part(bBody, geo.sph, 0xa8261e, 0, 1.45, 0.14, 0, 0, 0, 0.92, 0.24, 0.96, 0.018, 0.3);
    part(bBody, geo.sph, 0xffcb54, 0, 1.52, 0.14, 0, 0, 0, 0.78, 0.14, 0.82, 0, 0.85);
    // Arched scaly neck
    part(bBody, geo.sph, 0x3ec442, 0, 1.40, -0.86, -0.52, 0, 0, 0.74, 1.22, 0.76, 0.022, 0.18);
    part(bBody, geo.sph, 0xf8ecc0, 0, 1.28, -0.95, -0.52, 0, 0, 0.50, 0.90, 0.54, 0, 0.1);
    for (let i = 0; i < 3; i++)
      part(bBody, geo.cone, 0xf5421d, 0, 1.95 - i * 0.19, -0.94 + i * 0.21, 0.55, 0, 0, 0.18, 0.44 - i * 0.04, 0.30, 0.014, 0.65);
    // Tucked muscular clawed legs
    for (const side of [-1, 1]) {
      for (const z of [-0.42, 0.62]) {
        part(bBody, geo.cyl, 0x2c9c33, side * 0.54, 0.48, z, 0.35, 0, side * 0.18, 0.30, 0.58, 0.30, 0.018, 0.15);
        part(bBody, geo.sph, 0x1f7328, side * 0.56, 0.24, z - 0.12, 0, 0, 0, 0.34, 0.18, 0.44, 0.015, 0.15);
        for (const ci of [-0.08, 0.08])
          part(bBody, geo.cone, 0xfff6da, side * 0.56 + ci, 0.20, z - 0.34, -PI / 2, 0, 0, 0.08, 0.20, 0.08, 0, 0.6);
      }
    }
    bBody.finish(body, mat);

    // Sculpted Dragon Head
    const head = grp(body, 0, 1.80, -1.25);
    const bHead = new PartBaker();
    part(bHead, geo.sph, 0x3ec442, 0, 0.05, 0.04, 0, 0, 0, 0.86, 0.78, 0.94, 0.022, 0.22);
    part(bHead, geo.sph, 0x2fa834, 0, -0.05, -0.46, 0, 0, 0, 0.68, 0.48, 0.82, 0.02, 0.2);
    part(bHead, geo.sph, 0x1f7328, 0, -0.22, -0.44, 0.12, 0, 0, 0.56, 0.22, 0.70, 0.016, 0.16);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0xfff4c2, side * 0.29, 0.15, -0.25, 0, 0, 0, 0.27, 0.27, 0.22, 0.014, 0.9);
      part(bHead, geo.sph, 0xff5414, side * 0.32, 0.15, -0.34, 0, 0, 0, 0.18, 0.20, 0.11, 0, 1.25);
      part(bHead, geo.sph, 0x121933, side * 0.33, 0.15, -0.38, 0, 0, 0, 0.09, 0.16, 0.07, 0, 0.8);
      part(bHead, geo.sph, 0xffffff, side * 0.34, 0.21, -0.40, 0, 0, 0, 0.06, 0.06, 0.04, 0, 1.3);
      part(bHead, geo.sph, 0x1f7328, side * 0.27, 0.30, -0.24, 0, 0, side * -0.34, 0.30, 0.11, 0.28, 0.012, 0.18);
      part(bHead, geo.cone, 0xffcb54, side * 0.24, 0.44, 0.18, -0.78, 0, side * -0.32, 0.18, 0.62, 0.18, 0.016, 0.95);
      part(bHead, geo.cone, 0xf5421d, side * 0.42, 0.12, 0.18, 0.2, 0, side * -0.95, 0.18, 0.44, 0.13, 0.014, 0.5);
      part(bHead, geo.sph, 0x14223b, side * 0.14, 0.07, -0.82, 0, 0, 0, 0.11, 0.09, 0.08, 0, 0.2);
      part(bHead, geo.cone, 0xfff6da, side * 0.19, -0.22, -0.70, PI, 0, 0, 0.09, 0.19, 0.09, 0, 0.6);
      part(bHead, geo.cyl, 0xffcb54, side * 0.38, -0.08, -0.46, 1.35, side * -0.45, side * 0.65, 0.058, 0.78, 0.058, 0.01, 0.95);
    }
    bHead.finish(head, mat);

    // Articulated Flapping Dragon Wings
    const wings: T.Group[] = [];
    for (const side of [-1, 1]) {
      const w = grp(body, side * 0.50, 1.24, 0.02);
      wings.push(w);
      const bW = new PartBaker();
      part(bW, geo.box, 0xe02c1e, side * 0.80, 0.08, 0.14, 0.1, side * 0.28, side * 0.22, 1.60, 0.075, 0.92, 0.02, 0.25);
      part(bW, geo.box, 0xff9f26, side * 0.76, 0.12, 0.10, 0.1, side * 0.28, side * 0.22, 1.26, 0.045, 0.58, 0, 0.45);
      part(bW, geo.cyl, 0x1f7328, side * 0.78, 0.16, -0.25, 0, 0, PI / 2 - side * 0.22, 0.11, 1.66, 0.11, 0.015, 0.2);
      part(bW, geo.cone, 0xffcb54, side * 1.54, 0.35, -0.36, -0.4, 0, side * -0.45, 0.11, 0.28, 0.11, 0.01, 0.95);
      bW.finish(w, mat);
    }

    // Segmented Dragon Tail + Animated Fire Plume
    const tail = grp(body, 0, 0.96, 1.12);
    const bTail = new PartBaker();
    for (let i = 0; i < 4; i++) {
      const sc = 0.84 - i * 0.15;
      part(bTail, geo.sph, 0x3ec442, 0, i * 0.07, 0.28 + i * 0.42, 0, 0, 0, sc, sc * 0.88, 0.88, 0.02, 0.18);
      part(bTail, geo.cone, 0xf5421d, 0, 0.38 + i * 0.06, 0.28 + i * 0.42, 0.42, 0, 0, 0.14, 0.38 - i * 0.04, 0.26, 0.014, 0.6);
    }
    bTail.finish(tail, mat);
    const flameGrp = grp(tail, 0, 0.34, 2.08);
    const bFlame = new PartBaker();
    part(bFlame, geo.cone, 0xff5a1f, 0, 0, 0, PI / 2.2, 0, 0, 0.52, 0.92, 0.52, 0.016, 1.3);
    part(bFlame, geo.cone, 0xffe04a, 0, 0.02, -0.1, PI / 2.2, 0, 0, 0.28, 0.58, 0.28, 0, 1.4);
    bFlame.finish(flameGrp, mat);

    return (t, run, phase) => {
      const flap = sin(phase * 1.15);
      wings[0].rotation.z = -0.25 - flap * 0.48;
      wings[1].rotation.z = 0.25 + flap * 0.48;
      tail.rotation.y = sin(phase * 0.9) * (0.18 + run * 0.18);
      head.rotation.x = sin(t * 2.8) * 0.06;
      flameGrp.scale.set(1 + sin(t * 18) * 0.08, 1 + sin(t * 18) * 0.08, 0.92 + run * 0.28 + cos(t * 22) * 0.14);
      const dy = sin(phase * 1.15 - 0.5) * 0.05;
      body.position.y = dy;
      return { dy };
    };
  } else if (veh === 9) {
    // ROKET — 4K aerospace fuselage with panel lines, detailed turbine bell, cockpit canopy, twin boosters & delta fins
    const body = grp(vehGroup, 0, 0, 0);
    const bBody = new PartBaker();
    // Smooth fuselage + crimson ogive nose + gold/red racing bands
    part(bBody, geo.cyl, 0xf4f7ff, 0, 0.96, 0.14, PI / 2, 0, 0, 1.06, 2.24, 1.06, 0.024, 0.42);
    part(bBody, geo.cone, 0xeb2d24, 0, 0.96, -1.58, -PI / 2, 0, 0, 1.06, 1.24, 1.06, 0.024, 0.5);
    part(bBody, geo.sph, 0xffcb54, 0, 0.96, -2.18, 0, 0, 0, 0.16, 0.16, 0.20, 0.01, 0.95); // tip sensor
    part(bBody, geo.torus(0.535, 0.072), 0xffcb54, 0, 0.96, -0.96, 0, 0, 0, 1, 1, 1, 0.016, 0.95);
    part(bBody, geo.torus(0.535, 0.068), 0xeb2d24, 0, 0.96, 0.84, 0, 0, 0, 1, 1, 1, 0.016, 0.45);
    part(bBody, geo.torus(0.535, 0.042), 0x1b2748, 0, 0.96, -0.35, 0, 0, 0, 1, 1, 1, 0, 0.5);
    // Cyan panoramic cockpit canopy + specular bar + saddle pad + headrest fairing
    part(bBody, geo.sph, 0x35bfff, 0, 1.30, -0.78, 0, 0, 0, 0.62, 0.44, 0.72, 0.018, 0.85);
    part(bBody, geo.sph, 0xd8f8ff, -0.10, 1.44, -0.92, 0, 0, 0.35, 0.22, 0.08, 0.36, 0, 1.25);
    part(bBody, geo.sph, 0x18213c, 0, 1.44, 0.14, 0, 0, 0, 0.88, 0.18, 0.94, 0.015, 0.25);
    part(bBody, geo.box, 0xeb2d24, 0, 1.54, 0.72, -0.35, 0, 0, 0.48, 0.34, 0.44, 0.016, 0.4);
    // Detailed rear jet turbine nozzle (metallic bell + gold flange + glowing cyan/amber core!)
    part(bBody, geo.cyl, 0x243050, 0, 0.96, 1.34, PI / 2, 0, 0, 0.82, 0.34, 0.82, 0.02, 0.65);
    part(bBody, geo.torus(0.41, 0.065), 0xffcb54, 0, 0.96, 1.44, 0, 0, 0, 1, 1, 1, 0.014, 0.95);
    part(bBody, geo.cyl, 0x10172b, 0, 0.96, 1.46, PI / 2, 0, 0, 0.64, 0.14, 0.64, 0, 0.2);
    part(bBody, geo.torus(0.28, 0.045), 0x38e8ff, 0, 0.96, 1.51, 0, 0, 0, 1, 1, 1, 0, 1.35);
    // Top vertical stabilizer fin
    part(bBody, geo.box, 0xeb2d24, 0, 1.58, 1.02, -0.45, 0, 0, 0.10, 0.56, 0.56, 0.016, 0.45);
    part(bBody, geo.box, 0xffcb54, 0, 1.76, 1.12, -0.45, 0, 0, 0.11, 0.12, 0.44, 0, 0.9);
    // Twin side rocket boosters + struts + swept aero fins + rear exhaust bells
    for (const side of [-1, 1]) {
      part(bBody, geo.box, 0x243050, side * 0.52, 0.86, 0.36, 0, 0, 0, 0.38, 0.14, 0.72, 0.012, 0.5);
      part(bBody, geo.cyl, 0xd8e2f5, side * 0.76, 0.82, 0.36, PI / 2, 0, 0, 0.40, 1.44, 0.40, 0.02, 0.45);
      part(bBody, geo.cone, 0xeb2d24, side * 0.76, 0.82, -0.58, -PI / 2, 0, 0, 0.40, 0.48, 0.40, 0.016, 0.5);
      part(bBody, geo.torus(0.20, 0.036), 0xffcb54, side * 0.76, 0.82, -0.34, 0, 0, 0, 1, 1, 1, 0, 0.95);
      part(bBody, geo.cyl, 0x243050, side * 0.76, 0.82, 1.12, PI / 2, 0, 0, 0.32, 0.22, 0.32, 0.014, 0.6);
      part(bBody, geo.box, 0xeb2d24, side * 0.78, 1.18, 0.88, 0, side * -0.18, side * 0.38, 0.82, 0.09, 0.62, 0.018, 0.45);
      part(bBody, geo.box, 0xffcb54, side * 1.12, 1.32, 0.96, 0, side * -0.18, side * 0.38, 0.14, 0.11, 0.56, 0, 0.9);
    }
    bBody.finish(body, mat);

    // Multi-layered pulsing plasma thruster flames
    const mainFlame = grp(body, 0, 0.96, 1.54);
    const bMF = new PartBaker();
    part(bMF, geo.cone, 0xff6b1a, 0, 0, 0.44, PI / 2, 0, 0, 0.62, 1.06, 0.62, 0.014, 1.3);
    part(bMF, geo.cone, 0xffe459, 0, 0, 0.28, PI / 2, 0, 0, 0.38, 0.72, 0.38, 0, 1.4);
    part(bMF, geo.cone, 0xffffff, 0, 0, 0.16, PI / 2, 0, 0, 0.20, 0.38, 0.20, 0, 1.45);
    bMF.finish(mainFlame, mat);

    const sideFlames: T.Group[] = [];
    for (const side of [-1, 1]) {
      const sf = grp(body, side * 0.76, 0.82, 1.24);
      const bSF = new PartBaker();
      part(bSF, geo.cone, 0xff7b21, 0, 0, 0.34, PI / 2, 0, 0, 0.34, 0.76, 0.34, 0.012, 1.3);
      part(bSF, geo.cone, 0xfff08a, 0, 0, 0.20, PI / 2, 0, 0, 0.18, 0.46, 0.18, 0, 1.4);
      bSF.finish(sf, mat);
      sideFlames.push(sf);
    }

    return (t, run) => {
      const f = 0.86 + run * 0.38 + sin(t * 28) * 0.14;
      mainFlame.scale.set(1, 1, f);
      sideFlames.forEach((m, i) => m.scale.set(1, 1, 0.78 + run * 0.3 + cos(t * 32 + i) * 0.12));
      const dy = sin(t * 5) * 0.03;
      body.position.y = dy;
      return { dy };
    };
  } else if (veh === 10) {
    // BALON UDARA — 4K vibrant striped balloon canopy well clear above tall hats, brass burner, woven gondola + sandbags
    const body = grp(vehGroup, 0, 0, 0);
    const canopy = grp(body, 0, 4.02, 0.36);
    const bCan = new PartBaker();
    part(bCan, geo.sph, 0xf6372b, 0, 0, 0, 0, 0, 0, 1.84, 1.96, 1.84, 0.025, 0.22);
    part(bCan, geo.sph, 0xffcb38, 0, 0, 0, 0, 0, 0, 1.24, 1.99, 1.87, 0, 0.25);
    part(bCan, geo.sph, 0x26b8ff, 0, 0, 0, 0, 0, 0, 0.62, 2.01, 1.89, 0, 0.25);
    part(bCan, geo.torus(0.92, 0.055), 0xffcb54, 0, -0.02, 0, PI / 2, 0, 0, 1, 1, 1, 0.012, 0.85);
    part(bCan, geo.cyl, 0x18213c, 0, -0.98, 0, 0, 0, 0, 0.72, 0.22, 0.72, 0.016, 0.5);
    part(bCan, geo.torus(0.36, 0.045), 0xffcb54, 0, -1.06, 0, PI / 2, 0, 0, 1, 1, 1, 0, 0.9);
    bCan.finish(canopy, mat);

    const bBasket = new PartBaker();
    part(bBasket, geo.box, 0xa86c32, 0, 0.76, 0.12, 0, 0, 0, 1.12, 0.80, 1.12, 0.022, 0.1);
    part(bBasket, geo.box, 0x73441b, 0, 0.76, 0.12, 0, 0, 0, 1.16, 0.16, 1.16, 0, 0.08);
    part(bBasket, geo.box, 0x73441b, 0, 0.44, 0.12, 0, 0, 0, 1.15, 0.12, 1.15, 0, 0.08);
    part(bBasket, geo.box, 0xf5deb3, 0, 1.17, 0.12, 0, 0, 0, 1.22, 0.14, 1.22, 0.018, 0.2);
    // Hanging sandbags on gondola sides
    for (const sx of [-1, 1]) {
      part(bBasket, geo.sph, 0xd9ba84, sx * 0.62, 0.82, 0.12, 0, 0, 0, 0.22, 0.30, 0.22, 0.012, 0.08);
      part(bBasket, geo.torus(0.08, 0.022), 0x6b3e19, sx * 0.62, 0.96, 0.12, PI / 2, 0, 0, 1, 1, 1, 0, 0.1);
    }
    // 4 taut suspension cables rising cleanly to canopy throat
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        part(bBasket, geo.cyl, 0x6b4320, sx * 0.43, 2.08, 0.24 + sz * 0.36, sz * 0.08, 0, sx * 0.06, 0.052, 1.88, 0.052, 0.008, 0.15);
      }
    }
    bBasket.finish(body, mat);

    const flame = grp(body, 0, 2.86, 0.36);
    const bFl = new PartBaker();
    part(bFl, geo.cone, 0xff7b21, 0, 0, 0, 0, 0, 0, 0.36, 0.50, 0.36, 0.012, 1.35);
    part(bFl, geo.cone, 0xfff08a, 0, -0.05, 0, 0, 0, 0, 0.20, 0.30, 0.20, 0, 1.45);
    bFl.finish(flame, mat);

    return (t) => {
      const dy = sin(t * 2.4) * 0.06;
      body.position.y = dy;
      canopy.rotation.z = sin(t * 1.8) * 0.04;
      flame.scale.set(1, 0.85 + abs(sin(t * 14)) * 0.42, 1);
      return { dy };
    };
  } else if (veh === 11) {
    // PESAWAT KERTAS — crisp origami washi paper plane, racing stripes, wing sun emblem, twin red tail fins
    const body = grp(vehGroup, 0, 0, 0);
    const b = new PartBaker();
    for (const side of [-1, 1]) {
      part(b, geo.box, 0xf8fbff, side * 0.98, 0.88, 0.16, 0, side * -0.34, side * 0.18, 2.20, 0.075, 1.30, 0.02, 0.18);
      part(b, geo.box, 0x2aa8ff, side * 0.94, 0.925, 0.28, 0, side * -0.34, side * 0.18, 1.78, 0.03, 0.28, 0, 0.35);
      part(b, geo.box, 0xf6372b, side * 0.90, 0.93, 0.52, 0, side * -0.34, side * 0.18, 1.42, 0.025, 0.11, 0, 0.35);
      // Wing emblem disc
      part(b, geo.cyl, 0xf6372b, side * 1.18, 0.97, 0.10, 0, 0, side * 0.18, 0.36, 0.025, 0.36, 0, 0.4);
      part(b, geo.cyl, 0xffcb54, side * 1.18, 0.985, 0.10, 0, 0, side * 0.18, 0.16, 0.025, 0.16, 0, 0.85);
      // Angled twin tail stabilizers
      part(b, geo.box, 0xf6372b, side * 0.46, 1.06, 1.12, -0.42, 0, side * -0.22, 0.08, 0.48, 0.46, 0.014, 0.35);
    }
    part(b, geo.cone, 0xf8fbff, 0, 0.84, -0.34, -PI / 2, 0, 0, 0.74, 2.92, 0.48, 0.022, 0.22);
    part(b, geo.box, 0xc9e4ff, 0, 0.56, 0.20, 0.06, 0, 0, 0.12, 0.54, 2.04, 0.018, 0.15);
    part(b, geo.sph, 0x18213c, 0, 0.98, 0.12, 0, 0, 0, 0.80, 0.16, 0.86, 0.014, 0.3);
    part(b, geo.sph, 0xffcb54, 0, 1.03, 0.12, 0, 0, 0, 0.66, 0.08, 0.70, 0, 0.8);
    b.finish(body, mat);

    return (t, _run, _phase, _air, lean) => {
      const dy = sin(t * 3.4) * 0.04;
      const rz = -lean * 0.12 + sin(t * 2.1) * 0.03;
      body.position.y = dy;
      body.rotation.z = rz;
      return { dy, rz };
    };
  } else if (veh === 12) {
    // KURA TERBANG — 4K jade dome shell with gold rim & scute relief, cute expressive face, 4 animated flippers
    const body = grp(vehGroup, 0, 0, 0);
    const bBody = new PartBaker();
    part(bBody, geo.sph, 0x0e7556, 0, 0.88, 0.12, 0, 0, 0, 1.80, 0.92, 2.14, 0.024, 0.25);
    part(bBody, geo.torus(0.90, 0.075), 0xffcb54, 0, 0.74, 0.12, PI / 2, 0, 0, 1.0, 1.18, 1.0, 0.014, 0.9);
    part(bBody, geo.sph, 0xf6e8b5, 0, 0.62, 0.12, 0, 0, 0, 1.58, 0.42, 1.92, 0.018, 0.12);
    part(bBody, geo.sph, 0x2ec964, 0, 1.04, 0.12, 0, 0, 0, 1.36, 0.66, 1.66, 0, 0.22);
    // Raised hex shell scutes around perimeter
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      part(bBody, geo.sph, 0x45e078, sin(a) * 0.62, 1.02, 0.12 + cos(a) * 0.74, 0, 0, 0, 0.34, 0.22, 0.40, 0, 0.3);
    }
    part(bBody, geo.sph, 0xe82e24, 0, 1.34, 0.12, 0, 0, 0, 0.90, 0.22, 0.94, 0.018, 0.3);
    part(bBody, geo.sph, 0xffcb54, 0, 1.40, 0.12, 0, 0, 0, 0.74, 0.12, 0.78, 0, 0.9);
    part(bBody, geo.cyl, 0x6cd943, 0, 0.84, -0.96, 1.18, 0, 0, 0.46, 0.70, 0.46, 0.02, 0.18);
    part(bBody, geo.cone, 0x45bf3b, 0, 0.72, 1.30, PI / 2.2, 0, 0, 0.34, 0.66, 0.34, 0.016, 0.18);
    bBody.finish(body, mat);

    const head = grp(body, 0, 0.98, -1.34);
    const bH = new PartBaker();
    part(bH, geo.sph, 0x6cd943, 0, 0.04, 0, 0, 0, 0, 0.76, 0.68, 0.82, 0.022, 0.22);
    part(bH, geo.sph, 0xd8f5a6, 0, -0.10, -0.26, 0, 0, 0, 0.52, 0.30, 0.46, 0, 0.15);
    for (const side of [-1, 1]) {
      part(bH, geo.sph, 0xffffff, side * 0.24, 0.14, -0.26, 0, 0, 0, 0.22, 0.24, 0.16, 0.012, 0.85);
      part(bH, geo.sph, 0x16203b, side * 0.25, 0.14, -0.34, 0, 0, 0, 0.12, 0.14, 0.08, 0, 0.9);
      part(bH, geo.sph, 0xffffff, side * 0.26, 0.19, -0.37, 0, 0, 0, 0.05, 0.05, 0.04, 0, 1.3);
      part(bH, geo.sph, 0xff8cb0, side * 0.30, -0.02, -0.25, 0, 0, 0, 0.14, 0.09, 0.08, 0, 0.15);
    }
    bH.finish(head, mat);

    const flippers: T.Group[] = [];
    for (const [side, z, len] of [[-1, -0.36, 0.96], [1, -0.36, 0.96], [-1, 0.62, 0.74], [1, 0.62, 0.74]] as const) {
      const f = grp(body, side * 0.78, 0.68, z);
      flippers.push(f);
      const bF = new PartBaker();
      part(bF, geo.sph, 0x45bf3b, side * (len * 0.44), 0, 0, 0, side * 0.25, 0, len, 0.17, 0.48, 0.018, 0.2);
      part(bF, geo.sph, 0x9cf272, side * (len * 0.52), 0.06, -0.04, 0, side * 0.25, 0, len * 0.55, 0.08, 0.26, 0, 0.25);
      bF.finish(f, mat);
    }

    return (t, run, phase) => {
      const s = sin(phase * 1.4);
      flippers[0].rotation.z = s * 0.36;
      flippers[1].rotation.z = -s * 0.36;
      flippers[2].rotation.z = -s * 0.28;
      flippers[3].rotation.z = s * 0.28;
      head.rotation.y = sin(t * 2.2) * 0.12;
      const dy = sin(phase * 1.4 - 0.6) * (0.04 + run * 0.03);
      body.position.y = dy;
      return { dy };
    };
  } else if (veh === 13) {
    // MOBIL TERBANG — 4K Japanese arcade GT kart, metallic livery, glossy windshield, GT wing, 4 spinning 5-spoke wheels
    const body = grp(vehGroup, 0, 0, 0);
    const bBody = new PartBaker();
    part(bBody, geo.box, 0xffc824, 0, 0.56, 0.08, 0, 0, 0, 1.44, 0.52, 2.40, 0.022, 0.55);
    part(bBody, geo.sph, 0xffc824, 0, 0.58, -0.96, 0, 0, 0, 1.38, 0.50, 1.08, 0.022, 0.55);
    // Twin racing stripes + side intakes
    part(bBody, geo.box, 0xeb2d24, 0, 0.835, -0.82, 0.08, 0, 0, 0.38, 0.05, 1.18, 0, 0.6);
    part(bBody, geo.box, 0xffffff, 0, 0.845, -0.82, 0.08, 0, 0, 0.10, 0.05, 1.18, 0, 0.7);
    part(bBody, geo.box, 0x16203b, 0, 0.50, -1.48, 0, 0, 0, 0.88, 0.26, 0.14, 0.014, 0.45);
    part(bBody, geo.box, 0xe2eaf7, 0, 0.34, -1.50, 0, 0, 0, 1.48, 0.16, 0.18, 0.016, 0.8);
    // Cockpit, steering wheel rim, glossy cyan windshield, bucket backrest
    part(bBody, geo.box, 0x16203b, 0, 0.82, 0.12, 0, 0, 0, 0.98, 0.16, 1.06, 0, 0.3);
    part(bBody, geo.box, 0x3ec8ff, 0, 1.02, -0.48, -0.58, 0, 0, 1.04, 0.44, 0.08, 0.016, 0.9);
    part(bBody, geo.box, 0x16203b, 0, 0.98, 0.68, 0.2, 0, 0, 0.98, 0.48, 0.14, 0.016, 0.35);
    part(bBody, geo.box, 0xeb2d24, 0, 1.20, 1.18, -0.1, 0, 0, 1.68, 0.10, 0.40, 0.02, 0.55);
    for (const side of [-1, 1]) {
      part(bBody, geo.box, 0x16203b, side * 0.52, 0.96, 1.12, 0, 0, 0, 0.10, 0.44, 0.12, 0.012, 0.4);
      part(bBody, geo.box, 0xffcb54, side * 0.84, 1.20, 1.18, -0.1, 0, 0, 0.08, 0.26, 0.46, 0.012, 0.85); // GT wing endplate
      part(bBody, geo.box, 0xeb2d24, side * 1.08, 0.64, 0.24, 0, side * 0.22, side * 0.14, 0.88, 0.08, 0.56, 0.018, 0.5);
      // Glowing headlights + rear brake lights
      part(bBody, geo.sph, 0xfff8c9, side * 0.47, 0.64, -1.40, 0, 0, 0, 0.27, 0.23, 0.16, 0.014, 1.35);
      part(bBody, geo.box, 0xff2828, side * 0.50, 0.66, 1.28, 0, 0, 0, 0.28, 0.12, 0.08, 0.01, 1.3);
      part(bBody, geo.cyl, 0x2c3a59, side * 0.38, 0.46, 1.34, PI / 2, 0, 0, 0.24, 0.30, 0.24, 0.014, 0.7);
      part(bBody, geo.torus(0.11, 0.025), 0xffcb54, side * 0.38, 0.46, 1.48, 0, 0, 0, 1, 1, 1, 0, 0.95);
      for (const z of [-0.74, 0.78])
        part(bBody, geo.cyl, 0x16203b, side * 0.66, 0.30, z, 0, 0, PI / 2, 0.10, 0.34, 0.10, 0, 0.3);
    }
    bBody.finish(body, mat);

    const wheels: T.Group[] = [];
    const flames: T.Group[] = [];
    for (const side of [-1, 1]) {
      const fl = grp(body, side * 0.38, 0.46, 1.50);
      const bFl = new PartBaker();
      part(bFl, geo.cone, 0xff7b1f, 0, 0, 0.22, PI / 2, 0, 0, 0.24, 0.56, 0.24, 0.01, 1.35);
      part(bFl, geo.cone, 0xfff28a, 0, 0, 0.14, PI / 2, 0, 0, 0.13, 0.34, 0.13, 0, 1.45);
      bFl.finish(fl, mat);
      flames.push(fl);

      for (const z of [-0.74, 0.78]) {
        const w = grp(body, side * 0.80, 0.30, z);
        wheels.push(w);
        const bW = new PartBaker();
        part(bW, geo.cyl, 0x1a2236, 0, 0, 0, 0, 0, PI / 2, 0.60, 0.28, 0.60, 0.018, 0.2);
        part(bW, geo.cyl, 0xffcb54, 0, 0, 0, 0, 0, PI / 2, 0.34, 0.31, 0.34, 0, 0.95);
        for (let sp = 0; sp < 3; sp++)
          part(bW, geo.box, 0x16203b, 0, 0, 0, (sp * PI) / 3, 0, 0, 0.33, 0.28, 0.06, 0, 0.3);
        bW.finish(w, mat);
      }
    }

    return (t, run) => {
      for (const w of wheels) w.rotation.x -= 0.08 + run * 0.34;
      flames.forEach((f, i) => f.scale.set(1, 1, 0.62 + run * 0.65 + sin(t * 28 + i) * 0.14));
      body.position.y = sin(t * 22) * (0.008 + run * 0.012);
      return { dy: body.position.y };
    };
  } else if (veh === 14) {
    // DINO T-REX — 4K articulated cel-shaded T-Rex, grounded walking/sprinting legs at y=0, clean saddle, baked sub-groups
    const kulit = 0x45c440, gelap = 0x1f732c, perut = 0xf7ebc0, plat = 0xff8424;
    const torso = grp(vehGroup, 0, 0, 0);
    const bTorso = new PartBaker();
    part(bTorso, geo.sph, kulit, 0, 1.04, 0.34, 0, 0, 0, 1.34, 1.20, 1.48, 0.024, 0.16);
    part(bTorso, geo.sph, kulit, 0, 1.14, -0.34, 0, 0, 0, 1.20, 1.12, 1.36, 0.024, 0.16);
    part(bTorso, geo.sph, perut, 0, 0.88, -0.04, 0, 0, 0, 0.90, 0.78, 1.64, 0, 0.08);
    for (const side of [-1, 1]) {
      part(bTorso, geo.sph, gelap, side * 0.56, 1.24, -0.36, 0, 0, side * 0.35, 0.24, 0.36, 0.48, 0, 0.14);
      part(bTorso, geo.sph, gelap, side * 0.63, 1.12, 0.34, 0, 0, side * 0.3, 0.24, 0.44, 0.54, 0, 0.14);
    }
    part(bTorso, geo.sph, 0x8f431e, 0, 1.60, 0.14, 0, 0, 0, 0.94, 0.24, 0.98, 0.018, 0.28);
    part(bTorso, geo.sph, 0xffcb54, 0, 1.67, 0.14, 0, 0, 0, 0.78, 0.14, 0.82, 0, 0.9);
    part(bTorso, geo.sph, kulit, 0, 1.46, -0.82, -0.52, 0, 0, 0.84, 1.16, 0.86, 0.022, 0.16);
    part(bTorso, geo.sph, perut, 0, 1.32, -0.92, -0.52, 0, 0, 0.58, 0.86, 0.58, 0, 0.08);
    part(bTorso, geo.cone, plat, 0, 1.94, -0.78, 0.45, 0, 0, 0.17, 0.40, 0.32, 0.014, 0.35);
    part(bTorso, geo.cone, plat, 0, 1.78, -0.52, 0.35, 0, 0, 0.16, 0.36, 0.30, 0.014, 0.35);
    bTorso.finish(torso, mat);

    const kepala = grp(torso, 0, 1.78, -1.16);
    const bHead = new PartBaker();
    part(bHead, geo.sph, kulit, 0, 0.14, 0.04, 0, 0, 0, 0.96, 0.86, 1.04, 0.022, 0.18);
    part(bHead, geo.sph, kulit, 0, 0.02, -0.54, 0, 0, 0, 0.80, 0.56, 0.94, 0.022, 0.18);
    part(bHead, geo.sph, gelap, 0, 0.20, -0.64, 0, 0, 0, 0.60, 0.26, 0.68, 0, 0.16);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, gelap, side * 0.32, 0.35, -0.28, 0, side * 0.15, side * -0.32, 0.34, 0.14, 0.36, 0.014, 0.18);
      part(bHead, geo.sph, 0xfff8dc, side * 0.35, 0.18, -0.32, 0, 0, 0, 0.30, 0.30, 0.24, 0.015, 0.85);
      part(bHead, geo.sph, 0xffaa18, side * 0.38, 0.18, -0.39, 0, 0, 0, 0.20, 0.22, 0.12, 0, 0.9);
      part(bHead, geo.sph, 0x16203b, side * 0.40, 0.18, -0.43, 0, 0, 0, 0.12, 0.17, 0.08, 0, 0.9);
      part(bHead, geo.sph, 0xffffff, side * 0.41, 0.25, -0.46, 0, 0, 0, 0.06, 0.06, 0.04, 0, 1.3);
      part(bHead, geo.sph, 0x16421d, side * 0.16, 0.14, -0.95, 0, 0, 0, 0.11, 0.09, 0.08, 0, 0.1);
      for (let i = 0; i < 3; i++)
        part(bHead, geo.cone, 0xfff8eb, side * (0.26 - i * 0.02), -0.23, -0.80 + i * 0.24, PI, 0, 0, 0.10, 0.20, 0.10, 0.008, 0.65);
    }
    part(bHead, geo.cone, 0xfff8eb, -0.09, -0.22, -0.91, PI, 0, 0, 0.09, 0.18, 0.09, 0.008, 0.65);
    part(bHead, geo.cone, 0xfff8eb, 0.09, -0.22, -0.91, PI, 0, 0, 0.09, 0.18, 0.09, 0.008, 0.65);
    bHead.finish(kepala, mat);

    const rahang = grp(kepala, 0, -0.18, -0.08);
    const bJaw = new PartBaker();
    part(bJaw, geo.sph, gelap, 0, -0.08, -0.44, 0, 0, 0, 0.68, 0.28, 0.88, 0.018, 0.16);
    part(bJaw, geo.sph, 0x992035, 0, 0.02, -0.44, 0, 0, 0, 0.54, 0.12, 0.74, 0, 0.15);
    part(bJaw, geo.sph, 0xff75a3, 0, 0.05, -0.52, 0, 0, 0, 0.38, 0.10, 0.58, 0, 0.25);
    for (const side of [-1, 1]) {
      part(bJaw, geo.cone, 0xfff8eb, side * 0.22, 0.08, -0.68, 0, 0, 0, 0.08, 0.15, 0.08, 0, 0.65);
      part(bJaw, geo.cone, 0xfff8eb, side * 0.24, 0.08, -0.46, 0, 0, 0, 0.08, 0.14, 0.08, 0, 0.65);
    }
    bJaw.finish(rahang, mat);

    const tangan: T.Group[] = [];
    for (const side of [-1, 1]) {
      const tg = grp(torso, side * 0.54, 1.08, -0.66);
      tangan.push(tg);
      const bArm = new PartBaker();
      part(bArm, geo.cyl, kulit, side * 0.08, -0.14, -0.08, 0.58, 0, side * 0.42, 0.18, 0.44, 0.18, 0.015, 0.16);
      part(bArm, geo.cyl, gelap, side * 0.18, -0.32, -0.24, 1.3, 0, side * 0.15, 0.14, 0.34, 0.14, 0.012, 0.16);
      for (const cI of [-1, 1])
        part(bArm, geo.cone, 0xfff8eb, side * 0.2 + cI * 0.06, -0.38, -0.44, -PI / 2.2, 0, 0, 0.07, 0.20, 0.07, 0, 0.65);
      bArm.finish(tg, mat);
    }

    const kaki: T.Group[] = [], lutut: T.Group[] = [], telapak: T.Group[] = [];
    for (const side of [-1, 1]) {
      const k = grp(vehGroup, side * 0.64, 0.92, 0.24);
      kaki.push(k);
      const bThigh = new PartBaker();
      part(bThigh, geo.sph, gelap, side * 0.04, -0.20, 0.02, 0, 0, 0, 0.64, 0.88, 0.88, 0.022, 0.16);
      bThigh.finish(k, mat);

      const lt = grp(k, side * 0.04, -0.46, -0.06);
      lutut.push(lt);
      const bCalf = new PartBaker();
      part(bCalf, geo.cyl, kulit, 0, -0.19, -0.02, 0.18, 0, 0, 0.36, 0.44, 0.36, 0.018, 0.16);
      bCalf.finish(lt, mat);

      const ft = grp(lt, 0, -0.39, -0.12);
      telapak.push(ft);
      const bFoot = new PartBaker();
      part(bFoot, geo.box, gelap, 0, 0, -0.06, 0, 0, 0, 0.50, 0.14, 0.64, 0.018, 0.15);
      for (let i = -1; i <= 1; i++)
        part(bFoot, geo.cone, 0xfff8eb, i * 0.16, -0.01, -0.47, -PI / 2.05, 0, i * -0.12, 0.12, 0.32, 0.12, 0.01, 0.65);
      bFoot.finish(ft, mat);
    }

    const ekor = grp(torso, 0, 1.06, 0.96);
    const bTail = new PartBaker();
    for (let i = 0; i < 5; i++) {
      const sc = 0.96 - i * 0.15;
      part(bTail, geo.sph, kulit, 0, i * 0.08, 0.24 + i * 0.4, 0, 0, 0, sc, sc * 0.90, 0.92, 0.022, 0.16);
      part(bTail, geo.cone, plat, 0, 0.43 + i * 0.05, 0.24 + i * 0.4, 0.45, 0, 0, 0.15, 0.46 - i * 0.05, 0.30, 0.014, 0.35);
    }
    part(bTail, geo.cone, gelap, 0, 0.42, 2.36, PI / 2.25, 0, 0, 0.38, 0.84, 0.38, 0.018, 0.16);
    bTail.finish(ekor, mat);

    return (t, run, phase, air) => {
      const airborne = clamp(air / 1.2, 0, 1);
      const langkah = phase * 1.65;
      const amp = 0.42 + run * 0.52;
      kaki[0].rotation.x = sin(langkah) * amp - airborne * 0.25;
      kaki[1].rotation.x = sin(langkah + PI) * amp - airborne * 0.25;
      lutut[0].rotation.x = Math.max(0, sin(langkah - 1.15)) * (0.58 + run * 0.55) + airborne * 0.45;
      lutut[1].rotation.x = Math.max(0, sin(langkah + PI - 1.15)) * (0.58 + run * 0.55) + airborne * 0.45;
      telapak[0].rotation.x = -kaki[0].rotation.x * 0.45 - lutut[0].rotation.x * 0.4;
      telapak[1].rotation.x = -kaki[1].rotation.x * 0.45 - lutut[1].rotation.x * 0.4;
      const dy = abs(sin(langkah)) * (0.04 + run * 0.09) * (1 - airborne * 0.6);
      const rz = sin(langkah) * (0.04 + run * 0.04) * (1 - airborne * 0.5);
      const rx = sin(langkah * 2) * 0.03;
      torso.position.y = dy;
      torso.rotation.z = rz;
      torso.rotation.x = rx;
      rahang.rotation.x = 0.1 + Math.max(0, sin(t * 2.8)) * 0.32;
      kepala.rotation.x = sin(t * 2.8 + 0.5) * 0.06 - rx;
      kepala.rotation.y = sin(t * 1.5) * 0.08;
      ekor.rotation.y = sin(langkah) * (0.2 + run * 0.22);
      ekor.rotation.x = sin(langkah * 2) * 0.05;
      tangan[0].rotation.x = sin(langkah + PI) * 0.38;
      tangan[1].rotation.x = sin(langkah) * 0.38;
      return { dy, rz, rx };
    };
  } else if (veh === 15) {
    // AYAM — 4K plump racing chicken, red comb, glossy eyes, layered feathered wings, colorful fan tail, running feet y=0
    const torso = grp(vehGroup, 0, 0, -0.06);
    const bTorso = new PartBaker();
    part(bTorso, geo.sph, 0xfffcf5, 0, 1.06, 0.08, 0, 0, 0, 1.48, 1.34, 1.94, 0.024, 0.15);
    part(bTorso, geo.sph, 0xfff0cc, 0, 0.88, -0.02, 0, 0, 0, 1.20, 0.96, 1.56, 0, 0.1);
    part(bTorso, geo.sph, 0xeb2d24, 0, 1.66, 0.14, 0, 0, 0, 0.94, 0.20, 0.96, 0.018, 0.3);
    part(bTorso, geo.sph, 0xffcb54, 0, 1.72, 0.14, 0, 0, 0, 0.76, 0.12, 0.80, 0, 0.9);
    bTorso.finish(torso, mat);

    const kepala = grp(torso, 0, 1.62, -0.82);
    const bHead = new PartBaker();
    part(bHead, geo.sph, 0xfffcf5, 0, 0.20, -0.06, 0, 0, 0, 0.88, 0.86, 0.88, 0.022, 0.18);
    for (let i = 0; i < 3; i++)
      part(bHead, geo.sph, 0xf42c28, 0, 0.69 - i * 0.06, -0.22 + i * 0.2, 0, 0, 0, 0.25, 0.36 - i * 0.04, 0.28, 0.016, 0.3);
    part(bHead, geo.cone, 0xff9921, 0, 0.20, -0.63, -PI / 2, 0, 0, 0.35, 0.58, 0.35, 0.016, 0.45);
    part(bHead, geo.cone, 0xe67212, 0, 0.08, -0.53, -PI / 2.2, 0, 0, 0.24, 0.36, 0.22, 0.012, 0.4);
    part(bHead, geo.sph, 0xf42c28, 0, -0.04, -0.45, 0, 0, 0, 0.24, 0.34, 0.22, 0.014, 0.3);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0x16203b, side * 0.32, 0.28, -0.35, 0, 0, 0, 0.17, 0.19, 0.12, 0, 0.95);
      part(bHead, geo.sph, 0xffffff, side * 0.34, 0.33, -0.40, 0, 0, 0, 0.06, 0.06, 0.04, 0, 1.3);
      part(bHead, geo.sph, 0xff94b5, side * 0.35, 0.14, -0.31, 0, 0, 0, 0.15, 0.09, 0.09, 0, 0.15);
    }
    bHead.finish(kepala, mat);

    const sayap: T.Group[] = [];
    for (const side of [-1, 1]) {
      const s = grp(torso, side * 0.70, 1.18, 0.04);
      sayap.push(s);
      const bW = new PartBaker();
      part(bW, geo.sph, 0xfffcf5, side * 0.16, -0.06, 0.04, 0, side * 0.18, side * 0.24, 0.38, 0.74, 1.22, 0.02, 0.18);
      part(bW, geo.sph, 0xffdf99, side * 0.20, -0.14, 0.28, 0, side * 0.24, side * 0.28, 0.30, 0.52, 0.92, 0.016, 0.2);
      bW.finish(s, mat);
    }

    const ekor = grp(torso, 0, 1.38, 0.96);
    const bT = new PartBaker();
    for (let i = -2; i <= 2; i++)
      part(bT, geo.cone, i === 0 ? 0xffcb54 : i % 2 ? 0x18c9c9 : 0x22a648, i * 0.18, 0.38 - abs(i) * 0.05, 0.28, -0.78, 0, i * -0.22, 0.25, 0.98, 0.14, 0.015, 0.35);
    bT.finish(ekor, mat);

    const kaki: T.Group[] = [];
    for (const side of [-1, 1]) {
      const k = grp(vehGroup, side * 0.36, 0.56, 0.02);
      kaki.push(k);
      const bL = new PartBaker();
      part(bL, geo.sph, 0xfffcf5, 0, -0.02, 0, 0, 0, 0, 0.36, 0.30, 0.36, 0.015, 0.15);
      part(bL, geo.cyl, 0xff9521, 0, -0.28, 0, 0, 0, 0, 0.13, 0.46, 0.13, 0.012, 0.3);
      part(bL, geo.box, 0xff9521, 0, -0.52, -0.10, 0, 0, 0, 0.36, 0.08, 0.48, 0.014, 0.3);
      bL.finish(k, mat);
    }

    return (_t, run, phase, air) => {
      const airborne = clamp(air / 1.2, 0, 1);
      const stride = phase * 2.2;
      kaki[0].rotation.x = sin(stride) * (0.45 + run * 0.55);
      kaki[1].rotation.x = sin(stride + PI) * (0.45 + run * 0.55);
      const flap = sin(phase * 2.2);
      sayap[0].rotation.z = -0.18 - flap * (0.28 + airborne * 0.35);
      sayap[1].rotation.z = 0.18 + flap * (0.28 + airborne * 0.35);
      kepala.rotation.x = sin(stride * 2) * 0.1;
      ekor.rotation.x = sin(stride * 2) * 0.08;
      const dy = abs(sin(stride)) * (0.04 + run * 0.08) * (1 - airborne * 0.5);
      const rz = sin(stride) * 0.04;
      torso.position.y = dy;
      torso.rotation.z = rz;
      return { dy, rz };
    };
  } else if (veh === 16) {
    // UNICORN — 4K pearlescent pink-white pegasus, spiraled gold horn, vivid rainbow mane & tail, 4 galloping legs y=0
    const torso = grp(vehGroup, 0, 0, -0.06);
    const bTorso = new PartBaker();
    part(bTorso, geo.sph, 0xffd1ee, 0, 1.06, 0.08, 0, 0, 0, 1.26, 1.06, 2.26, 0.024, 0.32);
    part(bTorso, geo.sph, 0xfff5fb, 0, 0.90, 0.02, 0, 0, 0, 1.02, 0.80, 1.84, 0, 0.25);
    part(bTorso, geo.sph, 0xd4228c, 0, 1.56, 0.16, 0, 0, 0, 0.90, 0.20, 0.94, 0.018, 0.45);
    part(bTorso, geo.sph, 0xffcb54, 0, 1.62, 0.16, 0, 0, 0, 0.76, 0.12, 0.80, 0, 0.95);
    part(bTorso, geo.sph, 0xffd1ee, 0, 1.56, -0.86, -0.52, 0, 0, 0.66, 1.24, 0.70, 0.022, 0.32);
    const maneCols = [0xff24c8, 0xff8c24, 0xffd638, 0x2ee07e, 0x2ec4ff];
    for (let i = 0; i < 5; i++)
      part(bTorso, geo.sph, maneCols[i], 0, 2.10 - i * 0.16, -0.84 + i * 0.14, 0, 0, 0, 0.28, 0.36, 0.36, 0.014, 0.38);
    bTorso.finish(torso, mat);

    const kepala = grp(torso, 0, 2.00, -1.18);
    const bHead = new PartBaker();
    part(bHead, geo.sph, 0xffe8f6, 0, 0.04, 0, 0, 0, 0, 0.70, 0.68, 0.78, 0.022, 0.32);
    part(bHead, geo.sph, 0xffb8e0, 0, -0.10, -0.44, 0.2, 0, 0, 0.50, 0.42, 0.64, 0.018, 0.28);
    part(bHead, geo.cone, 0xffc832, 0, 0.48, -0.26, -0.52, 0, 0, 0.18, 0.86, 0.18, 0.016, 1.0);
    // Spiral rings on horn for 4K detail
    for (let r = 0; r < 3; r++)
      part(bHead, geo.torus(0.075 - r * 0.018, 0.018), 0xfff5b8, 0, 0.30 + r * 0.16, -0.17 - r * 0.09, PI / 2 - 0.52, 0, 0, 1, 1, 1, 0, 1.1);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0x2a144a, side * 0.26, 0.10, -0.23, 0, 0, 0, 0.16, 0.18, 0.11, 0, 0.95);
      part(bHead, geo.sph, 0xffffff, side * 0.28, 0.15, -0.27, 0, 0, 0, 0.055, 0.055, 0.04, 0, 1.35);
      part(bHead, geo.sph, 0xc92c7e, side * 0.11, -0.06, -0.73, 0, 0, 0, 0.07, 0.06, 0.05, 0, 0.2);
      part(bHead, geo.cone, 0xffd1ee, side * 0.24, 0.39, 0.08, -0.2, 0, side * -0.22, 0.18, 0.40, 0.16, 0.014, 0.3);
    }
    bHead.finish(kepala, mat);

    const sayap: T.Group[] = [];
    for (const side of [-1, 1]) {
      const s = grp(torso, side * 0.56, 1.24, 0.06);
      sayap.push(s);
      const bW = new PartBaker();
      part(bW, geo.box, 0xff9ed8, side * 0.70, 0.08, 0.10, 0, side * 0.32, side * 0.24, 1.38, 0.08, 0.76, 0.018, 0.35);
      part(bW, geo.box, 0xffffff, side * 0.64, 0.12, 0.06, 0, side * 0.32, side * 0.24, 1.04, 0.05, 0.50, 0, 0.45);
      bW.finish(s, mat);
    }

    const ekor = grp(torso, 0, 1.18, 1.14);
    const bT = new PartBaker();
    part(bT, geo.cone, 0xff24c8, 0, -0.08, 0.48, PI / 2.3, 0, 0, 0.46, 1.22, 0.46, 0.018, 0.38);
    part(bT, geo.cone, 0x2ec4ff, 0, -0.18, 0.64, PI / 2.2, 0, 0, 0.34, 0.96, 0.34, 0, 0.42);
    part(bT, geo.cone, 0xffd638, 0, 0.02, 0.38, PI / 2.4, 0, 0, 0.28, 0.80, 0.28, 0, 0.5);
    bT.finish(ekor, mat);

    const kaki: T.Group[] = [];
    for (const [side, z] of [[-1, -0.58], [1, -0.58], [-1, 0.62], [1, 0.62]] as const) {
      const k = grp(vehGroup, side * 0.42, 0.80, z - 0.06);
      kaki.push(k);
      const bL = new PartBaker();
      part(bL, geo.cyl, 0xffd1ee, 0, -0.34, 0, 0, 0, 0, 0.26, 0.68, 0.26, 0.016, 0.3);
      part(bL, geo.cyl, 0xffcb54, 0, -0.72, 0, 0, 0, 0, 0.29, 0.16, 0.29, 0.015, 0.95);
      bL.finish(k, mat);
    }

    return (_t, run, phase, air) => {
      const airborne = clamp(air / 1.2, 0, 1);
      const gal = phase * 1.9;
      kaki[0].rotation.x = sin(gal) * (0.4 + run * 0.48);
      kaki[1].rotation.x = sin(gal + 0.7) * (0.4 + run * 0.48);
      kaki[2].rotation.x = sin(gal + PI) * (0.4 + run * 0.48);
      kaki[3].rotation.x = sin(gal + PI + 0.7) * (0.4 + run * 0.48);
      const flap = sin(phase * 1.35);
      sayap[0].rotation.z = -0.22 - flap * (0.34 + airborne * 0.3);
      sayap[1].rotation.z = 0.22 + flap * (0.34 + airborne * 0.3);
      ekor.rotation.y = sin(gal) * 0.2;
      kepala.rotation.x = sin(gal) * 0.08;
      const dy = abs(sin(gal)) * (0.04 + run * 0.08) * (1 - airborne * 0.5);
      torso.position.y = dy;
      return { dy };
    };
  } else if (veh === 17) {
    // KOI — 4K Japanese Nishikigoi sky-carp, vibrant vermilion-orange & Sanke calico markings, shimmering scales, swimming fins
    const body = grp(vehGroup, 0, 0, -0.06);
    const bBody = new PartBaker();
    part(bBody, geo.sph, 0xff6e24, 0, 0.96, 0.04, 0, 0, 0, 1.34, 1.20, 2.56, 0.024, 0.35);
    part(bBody, geo.sph, 0xfff8eb, 0, 0.78, -0.14, 0, 0, 0, 1.10, 0.84, 1.94, 0, 0.25);
    for (const [x, y, z, col] of [
      [-0.45, 1.16, -0.44, 0xe8241e],
      [0.45, 1.18, 0.36, 0xe8241e],
      [-0.41, 1.10, 0.74, 0x141d38],
      [0.43, 1.02, -0.68, 0xffffff],
      [0, 1.22, -0.92, 0xe8241e], // Tancho forehead crown spot!
    ] as const) {
      part(bBody, geo.sph, col, x, y, z, 0, 0, 0, 0.44, 0.32, 0.60, 0, 0.35);
    }
    part(bBody, geo.sph, 0x16203b, 0, 1.49, 0.14, 0, 0, 0, 0.88, 0.18, 0.90, 0.016, 0.35);
    part(bBody, geo.sph, 0xffcb54, 0, 1.55, 0.14, 0, 0, 0, 0.74, 0.10, 0.76, 0, 0.95);
    part(bBody, geo.box, 0xff9542, 0, 1.54, 0.94, -0.38, 0, 0, 0.09, 0.58, 0.82, 0.016, 0.35);
    part(bBody, geo.sph, 0xe82e24, 0, 0.86, -1.22, 0, 0, 0, 0.35, 0.22, 0.20, 0.014, 0.3);
    part(bBody, geo.sph, 0x16203b, 0, 0.86, -1.30, 0, 0, 0, 0.20, 0.12, 0.08, 0, 0.2);
    for (const side of [-1, 1]) {
      part(bBody, geo.sph, 0xffffff, side * 0.43, 1.10, -0.90, 0, 0, 0, 0.25, 0.25, 0.20, 0.014, 0.85);
      part(bBody, geo.sph, 0xffc436, side * 0.46, 1.10, -0.96, 0, 0, 0, 0.17, 0.18, 0.12, 0, 0.9);
      part(bBody, geo.sph, 0x16203b, side * 0.48, 1.10, -0.99, 0, 0, 0, 0.11, 0.13, 0.08, 0, 0.95);
      part(bBody, geo.sph, 0xffffff, side * 0.49, 1.15, -1.02, 0, 0, 0, 0.05, 0.05, 0.04, 0, 1.3);
      part(bBody, geo.cyl, 0xfff6da, side * 0.45, 0.82, -1.06, 1.25, side * -0.45, side * 0.65, 0.058, 0.66, 0.058, 0.01, 0.4);
    }
    bBody.finish(body, mat);

    const fins: T.Group[] = [];
    for (const side of [-1, 1]) {
      const f = grp(body, side * 0.60, 0.82, -0.18);
      fins.push(f);
      const bF = new PartBaker();
      part(bF, geo.box, 0xffb36b, side * 0.46, 0, 0.10, 0, side * 0.38, side * 0.25, 0.94, 0.075, 0.58, 0.016, 0.35);
      part(bF, geo.box, 0xfff3d8, side * 0.52, 0.03, 0.16, 0, side * 0.38, side * 0.25, 0.66, 0.04, 0.32, 0, 0.4);
      bF.finish(f, mat);
    }

    const ekor = grp(body, 0, 0.96, 1.22);
    const bT = new PartBaker();
    for (const side of [-1, 1]) {
      part(bT, geo.box, 0xff7024, side * 0.22, 0.08, 0.48, 0, side * 0.42, side * 0.26, 0.68, 0.08, 1.00, 0.018, 0.35);
      part(bT, geo.box, 0xfff4dc, side * 0.28, 0.10, 0.62, 0, side * 0.42, side * 0.26, 0.44, 0.05, 0.56, 0, 0.4);
    }
    bT.finish(ekor, mat);

    return (_t, run, phase) => {
      const swim = sin(phase * 1.45);
      ekor.rotation.y = swim * (0.28 + run * 0.22);
      fins[0].rotation.z = -0.15 + swim * 0.22;
      fins[1].rotation.z = 0.15 - swim * 0.22;
      const dy = sin(phase * 0.9) * 0.04;
      body.position.y = dy;
      return { dy };
    };
  }
}

// 6 Custom Character Models (char 8..13): baked into just 2 meshes (helmetBone + pilotBone), 4K smooth geometry & detail!
function addCharacter(
  helmetBone: Joint,
  pilotBone: Joint,
  ch: number,
  detailed: boolean,
  lod: 0 | 1 | 2,
  texTier: 0 | 1 | 2,
) {
  const geo = getGeoPool(lod);
  const mat = getStyledToonMaterial(charDetailKind(ch), texTier, 0.24);
  const bHead = new PartBaker();
  const bTorso = new PartBaker();
  const part = (
    baker: PartBaker,
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    outline = 0.02,
    shineVal = 0.22,
  ) => baker.add(g, c, x, y, z, rx, ry, rz, sx, sy, sz, outline, detailed, shineVal);

  if (ch === 8) {
    // ROBOT — 4K titanium mecha head, recessed visor, glowing dual cyan LED eyes, side ear-sensors, twin-thruster jetpack!
    part(bHead, geo.box, 0xc2d5f5, 0, 0.30, -0.04, 0, 0, 0, 0.78, 0.70, 0.74, 0.022, 0.55);
    part(bHead, geo.box, 0x566b94, 0, 0.65, -0.04, 0, 0, 0, 0.34, 0.10, 0.72, 0.012, 0.6); // crest ridge
    part(bHead, geo.box, 0x141d36, 0, 0.30, -0.40, 0, 0, 0, 0.64, 0.32, 0.09, 0.01, 0.4);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0x00f5f2, side * 0.15, 0.31, -0.45, 0, 0, 0, 0.15, 0.16, 0.07, 0, 1.35);
      part(bHead, geo.sph, 0xffffff, side * 0.17, 0.34, -0.48, 0, 0, 0, 0.05, 0.05, 0.03, 0, 1.45);
      part(bHead, geo.cyl, 0x4b5c80, side * 0.43, 0.30, -0.04, 0, 0, PI / 2, 0.24, 0.14, 0.24, 0.014, 0.6);
      part(bHead, geo.torus(0.085, 0.022), 0x00f5f2, side * 0.50, 0.30, -0.04, 0, PI / 2, 0, 1, 1, 1, 0, 1.3);
      part(bTorso, geo.sph, 0x6278a3, side * 0.40, 0.46, -0.08, 0, 0, 0, 0.36, 0.32, 0.40, 0.018, 0.55);
      part(bTorso, geo.box, 0xffcb54, side * 0.44, 0.46, -0.08, 0, 0, 0, 0.14, 0.07, 0.34, 0, 0.9);
    }
    part(bHead, geo.cyl, 0x4b5c80, 0, 0.80, -0.04, 0, 0, 0, 0.065, 0.34, 0.065, 0.01, 0.65);
    part(bHead, geo.sph, 0xf6372b, 0, 1.00, -0.04, 0, 0, 0, 0.19, 0.19, 0.19, 0.014, 1.3);
    // Chest reactor + detailed twin-thruster rear jetpack (looks awesome from chase view!)
    part(bTorso, geo.box, 0x00f5f2, 0, 0.34, -0.37, 0, 0, 0, 0.28, 0.24, 0.08, 0.012, 1.35);
    part(bTorso, geo.box, 0x495a7d, 0, 0.34, 0.30, 0, 0, 0, 0.50, 0.50, 0.24, 0.018, 0.55);
    part(bTorso, geo.box, 0xffcb54, 0, 0.46, 0.42, 0, 0, 0, 0.34, 0.10, 0.06, 0, 0.9);
    for (const side of [-1, 1]) {
      part(bTorso, geo.cyl, 0x2c3a59, side * 0.16, 0.26, 0.36, 0, 0, 0, 0.18, 0.42, 0.18, 0.012, 0.6);
      part(bTorso, geo.sph, 0x00f5f2, side * 0.16, 0.05, 0.36, 0, 0, 0, 0.13, 0.10, 0.13, 0, 1.35);
    }
  } else if (ch === 9) {
    // NINJA — 4K shinobi cowl, expressive eyes, crimson hachimaki + riveted metal headband plate, flowing tails & crossed katanas
    part(bHead, geo.sph, 0x20233a, 0, 0.30, -0.04, 0, 0, 0, 0.84, 0.78, 0.80, 0.022, 0.2);
    part(bHead, geo.sph, 0xffd6ad, 0, 0.30, -0.24, 0, 0, 0, 0.68, 0.23, 0.48, 0, 0.12);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0x16203b, side * 0.14, 0.31, -0.46, 0, 0, 0, 0.12, 0.15, 0.06, 0, 0.9);
      part(bHead, geo.sph, 0xffffff, side * 0.15, 0.34, -0.49, 0, 0, 0, 0.048, 0.048, 0.03, 0, 1.35);
    }
    part(bHead, geo.torus(0.40, 0.075), 0xf6372b, 0, 0.46, -0.04, PI / 2, 0, 0, 1, 1, 1, 0.014, 0.3);
    part(bHead, geo.box, 0xd8e2f5, 0, 0.46, -0.45, 0, 0, 0, 0.34, 0.15, 0.065, 0.01, 0.85);
    part(bHead, geo.box, 0x16203b, 0, 0.46, -0.485, 0, 0, 0.22, 0.16, 0.035, 0.02, 0, 0.5); // clan crest slash
    for (const side of [-1, 1]) {
      part(bHead, geo.box, 0xf6372b, side * 0.14, 0.36, 0.48, 0.55, 0, side * 0.24, 0.13, 0.60, 0.055, 0.012, 0.3);
      part(bTorso, geo.cyl, 0x1a2645, side * 0.14, 0.44, 0.33, 0, 0, side * -0.52, 0.085, 1.10, 0.085, 0.012, 0.6);
      part(bTorso, geo.cyl, 0xffcb54, side * 0.38, 0.82, 0.33, 0, 0, side * -0.52, 0.18, 0.065, 0.18, 0, 0.95);
      part(bTorso, geo.cyl, 0xf6372b, side * 0.45, 0.94, 0.33, 0, 0, side * -0.52, 0.075, 0.22, 0.075, 0.008, 0.3);
    }
    part(bTorso, geo.box, 0xf6372b, 0, 0.34, -0.35, 0, 0, 0.45, 0.48, 0.09, 0.06, 0, 0.3);
  } else if (ch === 10) {
    // ASTRONOT — 4K mirror-gold visor helmet with dual shine streaks, red neck ring, dual-tank PLSS backpack with cyan status LEDs
    part(bHead, geo.sph, 0xf5f9ff, 0, 0.31, -0.04, 0, 0, 0, 0.90, 0.86, 0.88, 0.022, 0.45);
    part(bHead, geo.sph, 0xffba24, 0, 0.30, -0.28, 0, 0, 0, 0.70, 0.52, 0.46, 0.014, 1.0);
    part(bHead, geo.sph, 0xfff9db, -0.15, 0.41, -0.49, 0, 0, 0.35, 0.20, 0.09, 0.05, 0, 1.35);
    part(bHead, geo.torus(0.41, 0.075), 0xeb2d24, 0, -0.01, -0.04, PI / 2, 0, 0, 1, 1, 1, 0.014, 0.5);
    for (const side of [-1, 1]) {
      part(bHead, geo.cyl, 0x3eb8ff, side * 0.46, 0.30, -0.04, 0, 0, PI / 2, 0.20, 0.13, 0.20, 0.012, 0.65);
    }
    part(bHead, geo.cyl, 0xd8e2f5, 0.48, 0.56, -0.04, 0, 0, 0, 0.04, 0.34, 0.04, 0.008, 0.7);
    part(bTorso, geo.box, 0xf5f9ff, 0, 0.36, 0.32, 0, 0, 0, 0.58, 0.62, 0.26, 0.02, 0.45);
    part(bTorso, geo.box, 0xeb2d24, 0, 0.52, 0.45, 0, 0, 0, 0.44, 0.10, 0.05, 0, 0.5);
    for (const side of [-1, 1]) {
      part(bTorso, geo.cyl, 0x3eb8ff, side * 0.17, 0.42, 0.38, 0, 0, 0, 0.19, 0.48, 0.19, 0.012, 0.65);
      part(bTorso, geo.sph, 0x00f5f2, side * 0.17, 0.20, 0.46, 0, 0, 0, 0.08, 0.08, 0.05, 0, 1.35);
    }
    part(bTorso, geo.box, 0xeb2d24, 0, 0.36, -0.37, 0, 0, 0, 0.36, 0.22, 0.07, 0.01, 0.5);
    part(bTorso, geo.sph, 0x00f5f2, 0.09, 0.38, -0.41, 0, 0, 0, 0.08, 0.08, 0.04, 0, 1.35);
  } else if (ch === 11) {
    // BAJAK LAUT — 4K captain bicorne with gold trim & skull medallion, eyepatch, neat beard, gold epaulettes & emerald parrot
    part(bHead, geo.sph, 0xffd6ad, 0, 0.26, -0.04, 0, 0, 0, 0.74, 0.72, 0.74, 0.022, 0.15);
    part(bHead, geo.sph, 0x16203b, -0.14, 0.28, -0.39, 0, 0, 0, 0.13, 0.15, 0.07, 0, 0.9);
    part(bHead, geo.sph, 0xffffff, -0.15, 0.31, -0.42, 0, 0, 0, 0.048, 0.048, 0.03, 0, 1.3);
    part(bHead, geo.sph, 0x16203b, 0.15, 0.28, -0.38, 0, 0, 0, 0.22, 0.19, 0.10, 0.01, 0.4);
    part(bHead, geo.sph, 0x4a2612, 0, 0.05, -0.27, 0, 0, 0, 0.48, 0.24, 0.35, 0.014, 0.12);
    part(bHead, geo.torus(0.095, 0.026), 0xffcb54, -0.38, 0.20, -0.04, 0, PI / 2, 0, 1, 1, 1, 0, 0.95);
    part(bHead, geo.cyl, 0x16203b, 0, 0.56, -0.04, 0.08, 0, 0, 1.10, 0.15, 0.98, 0.02, 0.3);
    part(bHead, geo.sph, 0x16203b, 0, 0.69, -0.04, 0, 0, 0, 0.76, 0.46, 0.68, 0.02, 0.3);
    part(bHead, geo.sph, 0xffcb54, 0, 0.60, -0.04, 0.08, 0, 0, 1.00, 0.08, 0.88, 0, 0.95);
    part(bHead, geo.sph, 0xffffff, 0, 0.70, -0.37, 0, 0, 0, 0.24, 0.24, 0.10, 0.01, 0.5);
    // Gold captain epaulettes + emerald-scarlet parrot on right shoulder
    for (const side of [-1, 1])
      part(bTorso, geo.box, 0xffcb54, side * 0.40, 0.50, -0.06, 0, 0, side * 0.2, 0.26, 0.09, 0.36, 0.01, 0.95);
    part(bTorso, geo.sph, 0x26cc56, 0.46, 0.62, -0.04, 0, 0, 0, 0.28, 0.38, 0.28, 0.016, 0.25);
    part(bTorso, geo.sph, 0xf42c28, 0.56, 0.58, 0.02, 0, 0, -0.2, 0.14, 0.24, 0.22, 0.01, 0.25);
    part(bTorso, geo.cone, 0xff9b27, 0.46, 0.70, -0.23, -PI / 2, 0, 0, 0.12, 0.24, 0.12, 0.01, 0.5);
    part(bTorso, geo.sph, 0x16203b, 0.40, 0.72, -0.15, 0, 0, 0, 0.06, 0.06, 0.05, 0, 0.9);
  } else if (ch === 12) {
    // PENYIHIR — 4K royal arcane purple hat with gold buckle band & glowing tip star, silver beard, glowing cyan crystal staff
    part(bHead, geo.sph, 0xffd6ad, 0, 0.26, -0.04, 0, 0, 0, 0.72, 0.70, 0.72, 0.022, 0.15);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0x16203b, side * 0.14, 0.30, -0.38, 0, 0, 0, 0.12, 0.15, 0.06, 0, 0.9);
      part(bHead, geo.sph, 0x54f0ff, side * 0.15, 0.33, -0.41, 0, 0, 0, 0.055, 0.055, 0.03, 0, 1.35);
    }
    part(bHead, geo.sph, 0xf2f5ff, 0, 0.05, -0.28, 0, 0, 0, 0.46, 0.30, 0.32, 0.014, 0.15);
    part(bHead, geo.cyl, 0x561ec4, 0, 0.54, -0.04, 0.08, 0, 0, 1.22, 0.11, 1.22, 0.02, 0.3);
    part(bHead, geo.cyl, 0xffcb54, 0, 0.63, -0.04, 0.08, 0, 0, 0.70, 0.11, 0.70, 0, 0.95);
    part(bHead, geo.cone, 0x561ec4, 0.06, 1.08, 0.04, 0.22, 0, -0.18, 0.74, 1.06, 0.74, 0.022, 0.3);
    part(bHead, geo.sph, 0xffe04a, 0.21, 1.56, 0.16, 0, 0, 0, 0.20, 0.20, 0.20, 0.012, 1.3);
    // Carved oak wizard staff + glowing cyan arcane crystal & floating gold halo
    part(bTorso, geo.cyl, 0x824d22, 0.56, 0.42, -0.06, 0.18, 0, -0.22, 0.085, 1.18, 0.085, 0.012, 0.2);
    part(bTorso, geo.diamond, 0x38f2ff, 0.70, 1.02, -0.16, 0.3, 0.4, 0, 0.30, 0.36, 0.30, 0.014, 1.4);
    part(bTorso, geo.torus(0.22, 0.028), 0xffcb54, 0.70, 1.02, -0.16, 0.6, 0, 0.4, 1, 1, 1, 0, 1.1);
  } else if (ch === 13) {
    // SAMURAI — 4K crimson lacquered kabuto, gleaming gold crescent horns, menpo half-mask, layered sode shoulder plates & katana
    part(bHead, geo.sph, 0xffd6ad, 0, 0.26, -0.04, 0, 0, 0, 0.70, 0.68, 0.70, 0.02, 0.15);
    for (const side of [-1, 1]) {
      part(bHead, geo.sph, 0x16203b, side * 0.14, 0.32, -0.37, 0, 0, 0, 0.12, 0.14, 0.06, 0, 0.9);
      part(bHead, geo.sph, 0xffffff, side * 0.15, 0.35, -0.40, 0, 0, 0, 0.048, 0.048, 0.03, 0, 1.3);
    }
    part(bHead, geo.sph, 0x202438, 0, 0.14, -0.27, 0, 0, 0, 0.58, 0.28, 0.35, 0.016, 0.4);
    part(bHead, geo.box, 0xffcb54, 0, 0.14, -0.44, 0, 0, 0, 0.28, 0.065, 0.045, 0, 0.95);
    part(bHead, geo.sph, 0xb81c32, 0, 0.45, -0.02, 0, 0, 0, 0.88, 0.58, 0.86, 0.024, 0.55);
    part(bHead, geo.cyl, 0x6e1022, 0, 0.26, 0.08, 0.12, 0, 0, 0.98, 0.30, 0.88, 0.018, 0.45);
    part(bHead, geo.torus(0.46, 0.035), 0xffcb54, 0, 0.20, 0.08, PI / 2 + 0.12, 0, 0, 1, 1, 1, 0, 0.95);
    part(bHead, geo.sph, 0xffcb54, 0, 0.69, -0.35, 0, 0, 0, 0.26, 0.26, 0.11, 0.014, 1.0);
    for (const side of [-1, 1]) {
      part(bHead, geo.box, 0xffcb54, side * 0.31, 0.76, -0.33, -0.25, 0, side * -0.58, 0.14, 0.62, 0.085, 0.015, 1.0);
      part(bTorso, geo.box, 0xb81c32, side * 0.45, 0.48, -0.06, 0, 0, side * 0.24, 0.34, 0.36, 0.46, 0.018, 0.5);
      part(bTorso, geo.box, 0xffcb54, side * 0.46, 0.36, -0.06, 0, 0, side * 0.24, 0.36, 0.08, 0.48, 0, 0.95);
      part(bTorso, geo.box, 0xffcb54, side * 0.44, 0.54, -0.06, 0, 0, side * 0.24, 0.35, 0.07, 0.47, 0, 0.95);
    }
    part(bTorso, geo.cyl, 0x16203b, -0.43, 0.14, 0.14, 1.32, 0, 0.25, 0.085, 0.96, 0.085, 0.012, 0.55);
    part(bTorso, geo.cyl, 0xffcb54, -0.35, 0.24, -0.30, 1.32, 0, 0.25, 0.16, 0.06, 0.16, 0, 0.95);
  }

  bHead.finish(helmetBone, mat);
  bTorso.finish(pilotBone, mat);
}

export function makeRider(
  bird: T.Group,
  index: number,
  hero: boolean,
  player = index === 0,
  skin: Skin = { char: -1, veh: -1 },
  tier = 2,
): T.Group {
  const model = new T.Group();
  model.name = riderNames[index] + (hero ? " title" : " racer");
  let [coat, shade, helmetColor, white, tip] = teams[index % teams.length];
  let accent = [gold, 0x86ffe2, 0xffd669, 0xf05423, 0xcbfd71, 0xffecdf][index % 6];
  if (skin.char >= 0) {
    const c = charSkins[skin.char % charSkins.length];
    coat = c.coat;
    shade = c.shade;
    helmetColor = c.helmet;
    accent = c.accent;
  }
  let vehAccent = accent;
  if (skin.veh >= 0) {
    const v = vehSkins[skin.veh % vehSkins.length];
    white = v.body;
    tip = v.tip;
    vehAccent = v.accent;
  }

  const detailed = player || hero;
  // Tier-driven LOD: ULTRA/4K (tier >= 2) uses ultra-smooth 4K geometry & 1024px textures for hero & player,
  // while weak phones / HEMAT (tier 0) and distant rivals stay super lightweight!
  const lod: 0 | 1 | 2 = detailed ? (tier >= 2 ? 2 : tier === 1 ? 1 : 0) : (tier >= 3 ? 1 : 0);
  const texTier: 0 | 1 | 2 = tier >= 2 ? 2 : tier === 1 ? 1 : 0;
  const geo = getGeoPool(lod);
  const hiSmooth = lod >= 2 || hero;
  const polished = detailed ? geo.smooth : geo.ellipse;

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

  const hideCrane = skin.veh >= 8;
  const customChar = skin.char >= 8;
  // Verified saddle seat height per vehicle (ZERO rider/vehicle clipping)
  const seatY =
    ({
      8: 0.24,
      9: 0.22,
      10: -0.10,
      11: -0.22,
      12: 0.12,
      13: -0.24,
      14: 0.44,
      15: 0.46,
      16: 0.34,
      17: 0.26,
    } as Record<number, number>)[skin.veh] ?? 0;
  const helmetPart = helmet;

  function part(
    parent: Joint,
    gSrc: T.BufferGeometry,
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
    if (
      hideCrane &&
      (parent === tail ||
        parent === neck ||
        parent === gaze ||
        /^(Wing|Leg|Knee|Foot)/.test(parent.name))
    )
      return;
    if (
      customChar &&
      (parent === helmet || parent === eyes || parent.name === "Ornament")
    )
      return;
    if (!detailed && gSrc === geo.ellipse && Math.max(w, h, l) < 0.49) gSrc = geo.small;
    q.setFromEuler(new T.Euler(...rotation));
    m.compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, l));
    normal.getNormalMatrix(m);
    const pos = gSrc.getAttribute("position"),
      norm = gSrc.getAttribute("normal"),
      uvAttr = gSrc.getAttribute("uv");
    const isTorus = !!gSrc.userData.isTorus;
    const baseId = bones.indexOf(parent),
      other = blend ? bones.indexOf(blend[0]) : baseId;
    for (let shell = 0; shell <= (outline && detailed ? 1 : 0); shell++) {
      color.set(shell ? shadow : col);
      const start = vertices.length / 3;
      for (let j = 0; j < pos.count; j++) {
        p.fromBufferAttribute(pos, j);
        n.fromBufferAttribute(norm, j);
        if (shell) {
          if (isTorus) {
            unit.copy(n).normalize().applyMatrix3(normal).normalize();
          } else {
            unit.copy(p).normalize();
            if (gSrc === geo.spike) unit.multiplyScalar(1.42);
            unit.applyQuaternion(q);
          }
          p.applyMatrix4(m).addScaledVector(unit, outline);
          n.applyMatrix3(normal).normalize().negate();
        } else {
          p.applyMatrix4(m);
          n.applyMatrix3(normal).normalize();
        }
        const alpha = blend ? blend[1](p) : 0;
        vertices.push(p.x, p.y, p.z);
        if (uvAttr) uvs.push(uvAttr.getX(j) * 1.4, uvAttr.getY(j) * 1.4);
        else uvs.push(p.x * 0.9 + 0.5, (p.y + p.z) * 0.9 + 0.5);
        normals.push(n.x, n.y, n.z);
        colors.push(color.r, color.g, color.b);
        const isEye = parent === eyes;
        shine.push(
          shell
            ? 0
            : isEye
              ? 1.25
              : col === gold || col === lemon
                ? 1.0
                : parent === helmet || parent === gaze
                  ? 0.56
                  : 0.14,
        );
        ids.push(baseId, other, 0, 0);
        weights.push(1 - alpha, alpha, 0, 0);
      }
      const idx = gSrc.index;
      const at = (k: number) => start + (idx ? idx.getX(k) : k);
      for (let i = 0; i < (idx?.count ?? pos.count); i += 3)
        triangles.push(at(i), at(i + (shell ? 2 : 1)), at(i + (shell ? 1 : 2)));
    }
  }

  // Crane body & saddle (upgraded to ultra-smooth 4K geometry on tier >= 2!)
  part(
    hideCrane ? tail : root,
    hiSmooth ? geo.smooth : source("Body"),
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
    hiSmooth ? geo.smooth : source("Neck"),
    white,
    0,
    1.36,
    -0.73,
    0.34,
    1.04,
    0.39,
    [-0.23, 0, 0],
    0.015,
  );
  part(
    neck,
    hiSmooth ? geo.smooth : source("Head"),
    tip,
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
    hiSmooth ? geo.smooth : source("Crest"),
    skin.veh > 0 ? vehAccent : coat,
    0,
    2.038,
    -0.93,
    0.36,
    0.158,
    0.45,
    [0.05, 0, 0],
    0.009,
  );
  part(
    neck,
    geo.spike,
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
    geo.ellipse,
    0xf37826,
    0,
    1.74,
    -1.28,
    0.157,
    0.062,
    0.358,
    [-0.06, 0, 0],
  );
  part(neck, geo.ellipse, tip, 0, 1.7, -0.82, 0.398, 0.4, 0.42);
  part(
    neck,
    geo.ellipse,
    skin.veh > 0 ? vehAccent : coat,
    0,
    1.526,
    -0.769,
    0.39,
    0.135,
    0.43,
    [-0.23, 0, 0],
    0.008,
  );
  part(
    neck,
    geo.ellipse,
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
    geo.ellipse,
    lemon,
    0,
    1.841,
    -1.385,
    0.062,
    0.025,
    0.365,
    [-0.137, 0, 0],
  );
  part(tail, geo.ellipse, tip, 0, 1.03, 0.82, 0.39, 0.2, 0.77, [0.11, 0, 0], 0.012);

  // Saddle + rider jacket with crisp back crest (mon)
  part(hideCrane ? tail : root, geo.ellipse, ink, 0, 1.35, 0.17, 0.89, 0.34, 0.82, [0, 0, 0], 0.017);
  part(hideCrane ? tail : root, geo.ellipse, gold, 0, 1.27, 0.23, 0.875, 0.12, 0.765);
  part(
    pilot,
    hiSmooth ? geo.smooth : source("Jacket"),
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
  part(pilot, geo.ellipse, shade, 0, 1.468, 0.14, 0.735, 0.273, 0.609);
  part(pilot, geo.ellipse, accent, 0, 1.482, 0.143, 0.745, 0.085, 0.64);
  part(pilot, geo.coin, ink, 0, 1.672, 0.419, 0.334, 0.334, 0.068);
  part(pilot, geo.trim, accent, 0, 1.672, 0.457, 0.3, 0.3, 0.28);

  if (index === 0) {
    part(pilot, geo.coin, lemon, 0, 1.672, 0.463, 0.204, 0.204, 0.025);
    part(pilot, geo.coin, red, 0, 1.672, 0.48, 0.144, 0.144, 0.01);
    part(pilot, geo.ellipse, ivory, -0.025, 1.704, 0.489, 0.048, 0.03, 0.013);
  } else if (index === 1) {
    for (let k = 0; k < 2; k++)
      for (const a of [-1, 1])
        part(
          pilot,
          geo.box,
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
    part(pilot, geo.moon, lemon, 0, 1.704, 0.465, 0.235, 0.235, 0.2, [0, 0, -0.37]);
    part(pilot, geo.diamond, ivory, 0.027, 1.721, 0.467, 0.07, 0.07, 0.035);
  } else if (index === 3) {
    for (let k = 0; k < 4; k++)
      part(pilot, geo.box, lemon, 0, 1.672, 0.464, 0.036, 0.217, 0.015, [0, 0, (k * PI) / 4]);
    part(pilot, geo.coin, accent, 0, 1.672, 0.481, 0.095, 0.095, 0.026);
  } else if (index === 4) {
    for (let j = 0; j < 3; j++) {
      const a = (j * PI * 2) / 3;
      part(
        pilot,
        geo.ellipse,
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
        geo.ellipse,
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
    part(pilot, geo.coin, gold, 0, 1.672, 0.481, 0.071, 0.071, 0.014);
  }

  part(pilot, geo.ellipse, shade, 0, 1.9, 0.103, 0.75, 0.22, 0.694, [0, 0, 0], 0.012);
  part(pilot, geo.ellipse, coat, 0, 1.947, 0.11, 0.766, 0.146, 0.72);
  part(
    helmetPart,
    hiSmooth ? geo.smooth : source("Helmet"),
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
    hiSmooth ? geo.smooth : source("Brim"),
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
  // Skin-accented helmet brim ring (so Neon, Sakura, Forest, Galaxy, Snow, Obsidian skins pop distinctly!)
  const brimAccent = skin.char > 0 && skin.char < 8 ? accent : gold;
  part(
    helmetPart,
    geo.ellipse,
    brimAccent,
    0,
    2.309,
    0.032,
    0.986,
    0.075,
    0.978,
    [0.065, 0, 0],
  );
  // Extra center racing stripe along top of helmet for non-default skins 1..7
  if (skin.char > 0 && skin.char < 8 && detailed) {
    part(helmetPart, geo.ellipse, accent, 0, 2.575, 0.06, 0.14, 0.09, 0.72, [0.06, 0, 0], 0.006);
  }
  if (index !== 3) {
    part(
      helmetPart,
      geo.ellipse,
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
    part(helmetPart, geo.ellipse, brimAccent, 0, 2.64, 0.092, 0.197, 0.09, 0.18);
    part(helmetPart, geo.coin, brimAccent, 0, 2.428, -0.296, 0.172, 0.181, 0.074);
    part(helmetPart, geo.coin, coat, 0, 2.428, -0.339, 0.105, 0.112, 0.026);
  }
  if (index === 3) {
    part(helmetPart, geo.hat, 0xffc539, 0, 2.506, 0.055, 1.35, 0.394, 1.35, [0.05, 0, 0], 0.013);
    part(helmetPart, geo.brim, 0xa32816, 0, 2.342, 0.055, 1.36, 0.74, 1.36, [0.05, 0, 0]);
    part(helmetPart, geo.hat, shade, 0, 2.638, 0.062, 0.557, 0.182, 0.557, [0.05, 0, 0]);
  }
  if (index === 5) {
    for (let j = 0; j < 5; j++) {
      const a = j * PI * 0.4;
      part(
        helmetPart,
        geo.ellipse,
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
    part(helmetPart, geo.ellipse, gold, 0, 2.44, -0.389, 0.117, 0.117, 0.038);
  }
  if (index === 2)
    part(helmetPart, geo.moon, lemon, 0, 2.522, -0.312, 0.44, 0.47, 0.29);
  if (index === 0) {
    part(helmetPart, geo.moon, brimAccent, 0, 2.564, -0.286, 0.625, 0.577, 0.445, [0, 0, 0], 0.006);
    part(helmetPart, geo.diamond, lemon, 0, 2.544, -0.324, 0.08, 0.134, 0.025);
  }

  for (const a of [-1, 1]) {
    const crest = joint("Ornament", helmet, a * 0.276, 2.43, 0.031);
    crests.push(crest);
    part(neck, geo.ellipse, white, a * 0.221, 1.806, -0.9, 0.091, 0.102, 0.236, [0.2, 0.15 * a, 0]);
    part(gaze, polished, ivory, a * 0.222, 1.86, -1.04, 0.113, 0.175, 0.157, [0, a * 0.33, 0]);
    part(gaze, geo.ellipse, shadow, a * 0.244, 1.86, -1.065, 0.09, 0.135, 0.113);
    part(gaze, geo.small, gold, a * 0.275, 1.835, -1.078, 0.024, 0.044, 0.058);
    part(gaze, geo.small, ivory, a * 0.277, 1.886, -1.084, 0.034, 0.044, 0.044);
    part(neck, geo.ellipse, tip, a * 0.141, 1.884, -0.678, 0.073, 0.078, 0.304, [0.39, a * 0.22, 0]);
    part(neck, geo.ellipse, skin.veh > 0 ? vehAccent : coat, a * 0.132, 1.925, -0.675, 0.066, 0.059, 0.21, [0.43, a * 0.16, 0]);
    part(tail, geo.ellipse, tip, a * 0.18, 1.005, 0.813, 0.256, 0.126, 0.69, [0.14, a * 0.27, 0], 0.012);
    part(pilot, geo.box, lemon, a * 0.161, 1.7, 0.404, 0.139, 0.043, 0.039, [0, a * 0.46, a * 0.37]);
    const eyeCol = skin.char === 1 ? 0x00f5ff : skin.char === 5 ? 0x54f0ff : lemon;
    part(eyes, polished, eyeCol, a * 0.126, 2.166, -0.409, 0.119, 0.162, 0.065, [0, -a * 0.31, -a * 0.23]);
    if (detailed) {
      part(eyes, geo.small, ivory, a * 0.12, 2.204, -0.435, 0.076, 0.062, 0.031);
      part(helmetPart, geo.ellipse, coat, a * 0.212, 2.08, -0.354, 0.08, 0.026, 0.043, [0, -a * 0.35, -a * 0.13]);
      part(helmetPart, geo.ellipse, 0x51628a, a * 0.199, 2.239, -0.363, 0.125, 0.021, 0.029, [0, -a * 0.57, -a * 0.29]);
    }
    part(helmetPart, geo.ellipse, shade, a * 0.389, 2.157, 0.092, 0.097, 0.308, 0.32);
    part(helmetPart, geo.ellipse, brimAccent, a * 0.427, 2.152, 0.092, 0.086, 0.165, 0.172);
    part(helmetPart, geo.ellipse, ink, a * 0.453, 2.152, 0.092, 0.058, 0.094, 0.094);
    if (index === 0) {
      part(crest, geo.spike, brimAccent, a * 0.359, 2.495, 0.069, 0.17, 0.535, 0.175, [0.22, 0, -a * 0.78], 0.017);
      part(crest, geo.ellipse, shade, a * 0.276, 2.399, 0.069, 0.199, 0.097, 0.194, [0.22, 0, -a * 0.78]);
    } else if (index === 1) {
      for (let j = 0; j < 3; j++)
        part(
          crest,
          geo.vane,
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
      part(crest, geo.vane, helmetColor, a * 0.284, 2.558, 0.03, 0.364, 0.552, 0.267, [0.15, 0, -a * 0.313], 0.016);
      for (const mode of [-1, 1])
        part(crest, geo.vane, coat, a * 0.305, 2.563, 0.031 + 0.071 * mode, 0.185, 0.338, 0.11, [0.15, 0, -a * 0.313]);
    } else if (index === 3) {
      part(crest, geo.rod, shade, a * 0.396, 2.164, 0.184, 0.078, 0.39, 0.078, [0.09, 0, a * 0.13]);
      part(crest, geo.small, gold, a * 0.416, 1.999, 0.177, 0.125, 0.151, 0.126);
    } else if (index === 4) {
      for (const j of [0, 1, 2]) {
        part(
          crest,
          geo.rod,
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
      part(crest, geo.spike, gold, a * 0.541, 2.696, 0.065, 0.096, 0.33, 0.109, [0.05, 0, -a * 0.86], 0.008);
      part(crest, geo.ellipse, accent, a * 0.59, 2.664, 0.052, 0.109, 0.286, 0.103, [0.32, 0, -a * 1.27]);
      part(crest, geo.ellipse, coat, a * 0.375, 2.75, 0.066, 0.123, 0.234, 0.1, [0.02, 0, a * 0.68]);
    } else {
      part(crest, geo.ellipse, ivory, a * 0.285, 2.672, 0.065, 0.223, 0.638, 0.15, [0.42, 0, -a * 0.35], 0.014);
      for (const j of [-1, 1])
        part(crest, geo.ellipse, coat, a * 0.286, 2.692, 0.065 + j * 0.053, 0.121, 0.459, 0.067, [0.42, 0, -a * 0.35]);
    }

    if (detailed) {
      for (let j = 0; j < 2; j++) {
        part(helmetPart, geo.ellipse, j === 1 ? shade : helmetColor, a * 0.15, 2.127 - 0.082 * j, 0.307, 0.426, 0.184, 0.303, [0.02, a * 0.394, a * 0.06]);
        part(helmetPart, geo.ellipse, j === 1 ? brimAccent : coat, a * 0.15, 2.103 - 0.082 * j, 0.31, 0.439, 0.088, 0.313, [0.02, a * 0.394, a * 0.06]);
      }
      part(helmetPart, geo.small, brimAccent, a * 0.231, 2.223, 0.399, 0.055, 0.055, 0.039);
      if (index !== 3) {
        part(helmetPart, geo.ellipse, shade, a * 0.168, 2.41, 0.349, 0.052, 0.304, 0.053, [0.55, a * 0.16, a * 0.2]);
        part(helmetPart, geo.ellipse, coat, a * 0.168, 2.41, 0.371, 0.033, 0.24, 0.046, [0.55, a * 0.16, a * 0.2]);
      }
      part(pilot, geo.ellipse, shade, a * 0.356, 1.774, 0.032, 0.277, 0.317, 0.444, [0, 0, -a * 0.27]);
      part(pilot, geo.ellipse, coat, a * 0.364, 1.799, 0.026, 0.273, 0.257, 0.45, [0, 0, -a * 0.27]);
      part(pilot, geo.ellipse, brimAccent, a * 0.365, 1.741, 0.027, 0.297, 0.072, 0.46, [0, 0, -a * 0.27]);
    }
    part(pilot, geo.ellipse, coat, a * 0.345, 1.702, 0.042, 0.246, 0.29, 0.403, [-0.15, 0, -a * 0.24], 0.013);
    part(pilot, geo.ellipse, shade, a * 0.373, 1.626, -0.122, 0.236, 0.234, 0.409, [-0.4, 0, 0], 0.012);
    part(pilot, geo.ellipse, brimAccent, a * 0.369, 1.576, -0.258, 0.231, 0.22, 0.125, [-0.37, 0, 0]);
    part(pilot, geo.ellipse, ink, a * 0.347, 1.535, -0.364, 0.216, 0.213, 0.246, [-0.2, 0, 0], 0.009);
    part(pilot, hiSmooth ? geo.smooth : source("Boot"), ink, a * 0.392, 1.303, 0.091, 0.229, 0.519, 0.422, [-0.46, 0, 0], 0.012);
    part(pilot, geo.ellipse, brimAccent, a * 0.425, 1.278, 0.086, 0.209, 0.128, 0.368, [-0.46, 0, 0]);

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
    for (let k = 0; k < 11; k++) {
      const u = k / 10,
        main = k < 7;
      const x = 0.467 + 1.79 * u;
      const y = 1.04 + 0.067 * sin(u * PI) - u * u * 0.204;
      const z = 0.209 + 0.297 * u * u;
      const col = main ? (k % 2 || skin.veh > 0 || index ? white : pearl) : tip;
      part(
        wing,
        detailed ? source("Feather") : geo.small,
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
          geo.ellipse,
          k === 7 ? (skin.veh > 0 ? vehAccent : coat) : accent,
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
          geo.small,
          k >= 7 ? (k === 7 ? (skin.veh > 0 ? vehAccent : coat) : tip) : white,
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
    part(leg, geo.rod, ink, a * 0.166, 0.611, 0.3, 0.087, 0.401, 0.089, [0, 0, 0], 0.006);
    part(knee, geo.small, ink, a * 0.168, 0.437, 0.3, 0.106, 0.114, 0.11);
    part(knee, geo.rod, ink, a * 0.173, 0.251, 0.3, 0.059, 0.37, 0.065, [0, 0, 0], 0.005);
    part(knee, geo.rod, gold, a * 0.17, 0.368, 0.3, 0.082, 0.084, 0.085);
    part(ankle, geo.small, ink, a * 0.176, 0.074, 0.3, 0.09, 0.1, 0.118);
    for (const j of [-1, 0, 1]) {
      part(ankle, geo.rod, ink, a * 0.176 + j * 0.048, 0.045, 0.18, 0.036, 0.279, 0.036, [-1.77, 0, -j * 0.387]);
    }
    sides.push({ sign: a, wing, wrist, leg, knee, ankle });
  }

  // Flowing racing scarf
  const length = hero ? 2.43 : 1.53,
    segments = hero ? (lod >= 2 ? 16 : 12) : 7,
    knot = hero ? -0.17 : 0.17;
  for (let i = 0; i <= segments; i++) {
    const prev = i ? scarf[i - 1] : pilot,
      z = 0.324 + (length * i) / segments;
    scarf.push(joint("Scarf", prev, knot, 1.94, z));
  }
  part(pilot, geo.ellipse, coat, knot, 1.94, 0.343, 0.215, 0.187, 0.18, [0, 0, 0], 0.011);
  for (let i = 0; i < segments; i++) {
    const colSeg = i === segments - 2 ? accent : coat;
    for (let edge = 0; edge < 4; edge++) {
      const nv =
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
        normals.push(...nv);
        ids.push(bones.indexOf(scarf[a]), 0, 0, 0);
        weights.push(1, 0, 0, 0);
        const dye = new T.Color(
          edge % 2 === 1 ? (i === segments - 2 ? lemon : shade) : colSeg,
        );
        colors.push(dye.r, dye.g, dye.b);
        shine.push(0.08);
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

  // Pick crisp procedural surface texture for crane/pilot mesh based on skin & tier
  const baseKind: DetailKind = hideCrane
    ? charDetailKind(skin.char >= 0 ? skin.char : 0)
    : skin.veh === 4
      ? "magic"
      : "feather";
  const jacket = getStyledToonMaterial(baseKind, texTier, hideCrane ? 0.22 : 0.26);
  const mesh = new T.SkinnedMesh(g, jacket);
  mesh.name = "ReyCrane";
  mesh.add(root);
  mesh.bind(new T.Skeleton(bones));
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, 0), 4.4);
  model.add(mesh);

  let vehicleAnim: Rig["vehicleAnim"];
  if (hideCrane) {
    vehicleAnim = addVehicle(model, skin.veh, detailed, lod, texTier);
  }
  if (customChar) {
    addCharacter(helmet, pilot, skin.char, detailed, lod, texTier);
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
    veh: skin.veh,
    customChar,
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
  const grounded = isGroundedVehicle(rig.veh);
  const fly = hero ? (grounded ? 0 : 1) : smoothstep(air, 0, 1.35);
  const fast = hero ? 0.68 : clamp(speed / 213, 0, 1);
  const damp = 1 - Math.exp(-dt * 12);
  rig.lean += (steer - rig.lean) * damp;
  rig.speed += (fast - rig.speed) * damp;
  rig.boost += ((turbo > 0 ? 1 : 0) - rig.boost) * damp;
  rig.crouch += (clamp(drift * 3.2, 0, 1) - rig.crouch) * damp;
  const { lean, boost, crouch } = rig;
  const run = rig.speed;
  rig.phase +=
    dt *
    (hero
      ? grounded
        ? 3.2
        : 2.45
      : 3.8 + run * 5.9 + boost * 2.7 - fly * (grounded ? 2.2 : 4.8));
  const phase = rig.phase,
    beat = sin(phase),
    breath = sin(t * 3 + rig.index);
  const dazed = slow > 0 ? sin(t * 22) * 0.16 : 0;
  const flutter = beat * (0.021 + 0.025 * run) * (1 - fly * 0.56);
  const vehOut = rig.vehicleAnim?.(t, run, phase, hero ? 0 : air, lean);
  if (rig.veh >= 8) {
    root.position.y = 1.05 + (vehOut?.dy ?? 0) - crouch * 0.05;
    root.rotation.set(
      (vehOut?.rx ?? 0) + 0.04 * boost,
      dazed * 0.43,
      (vehOut?.rz ?? 0) - lean * 0.04 + dazed,
    );
    pilot.position.y = 0.28 + rig.seatY - 0.02 * run;
  } else {
    root.position.y = 1.05 - flutter + breath * 0.017 - crouch * 0.05;
    root.rotation.set(
      cos(phase) * 0.034 + 0.058 * boost,
      dazed * 0.43,
      -lean * 0.04 + dazed,
    );
    pilot.position.y = 0.28 + rig.seatY - 0.03 * run + 0.03 * cos(phase - 0.9);
  }
  pilot.rotation.set(
    -0.073 - run * 0.151 - boost * 0.12 - crouch * 0.13 + flutter * 0.74,
    -lean * 0.236,
    -lean * (0.235 + crouch * 0.19) + dazed,
  );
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
    if (!rig.customChar)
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
