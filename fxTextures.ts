// Shared procedural soft-alpha particle & decal textures (generated once, zero per-frame allocations).
// Stylized Japanese flat-poster aesthetic: crisp shapes with soft feathered falloff, never harsh squares.
import * as T from "three";

export type FxTextures = {
  petal: T.CanvasTexture;
  glow: T.CanvasTexture;
  streak: T.CanvasTexture;
  puff: T.CanvasTexture;
  star: T.CanvasTexture;
  confetti: T.CanvasTexture;
  contactShadow: T.CanvasTexture;
};

let cached: FxTextures | null = null;

function makeTex(
  size: number,
  draw: (c: CanvasRenderingContext2D, s: number) => void,
  srgb = true,
) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d")!;
  draw(ctx, size);
  const tex = new T.CanvasTexture(cv);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  return tex;
}

export function getFxTextures(): FxTextures {
  if (cached) return cached;

  // 1. Real notched sakura petal silhouette with delicate central vein & warm cream highlight
  const petal = makeTex(256, (c, s) => {
    const m = s / 2;
    c.translate(m, m);
    c.beginPath();
    c.moveTo(0, s * 0.44);
    c.bezierCurveTo(-s * 0.36, s * 0.24, -s * 0.42, -s * 0.24, -s * 0.14, -s * 0.42);
    c.quadraticCurveTo(-s * 0.04, -s * 0.46, 0, -s * 0.26);
    c.quadraticCurveTo(s * 0.04, -s * 0.46, s * 0.14, -s * 0.42);
    c.bezierCurveTo(s * 0.42, -s * 0.24, s * 0.36, s * 0.24, 0, s * 0.44);
    c.closePath();
    const g = c.createLinearGradient(0, -s * 0.42, 0, s * 0.44);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.62, "rgba(255,244,248,0.96)");
    g.addColorStop(1, "rgba(255,212,226,0.9)");
    c.fillStyle = g;
    c.fill();
    // Subtle dark-tinted edge rim for poster crispness against bright skies
    c.strokeStyle = "rgba(180,95,120,0.34)";
    c.lineWidth = 3;
    c.stroke();
    // Soft highlight crease
    c.strokeStyle = "rgba(255,255,255,0.65)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, s * 0.32);
    c.quadraticCurveTo(-s * 0.04, 0, 0, -s * 0.2);
    c.stroke();
  });

  // 2. Smooth radial glow orb (white hot core -> silky exponential falloff to alpha 0)
  const glow = makeTex(256, (c, s) => {
    const m = s / 2;
    const g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,0.92)");
    g.addColorStop(0.42, "rgba(255,255,255,0.44)");
    g.addColorStop(0.72, "rgba(255,255,255,0.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  });

  // 3. Tapered soft light streak / rain lance / wind ribbon / sunbeam (feathered to 0 on all 4 edges)
  const streak = makeTex(256, (c, s) => {
    const m = s / 2;
    // Soft outer halo along X axis
    const gx = c.createLinearGradient(0, m, s, m);
    gx.addColorStop(0, "rgba(255,255,255,0)");
    gx.addColorStop(0.18, "rgba(255,255,255,0.55)");
    gx.addColorStop(0.55, "rgba(255,255,255,1)");
    gx.addColorStop(0.86, "rgba(255,255,255,0.72)");
    gx.addColorStop(1, "rgba(255,255,255,0)");
    c.save();
    c.beginPath();
    c.ellipse(m, m, s * 0.48, s * 0.16, 0, 0, Math.PI * 2);
    c.fillStyle = gx;
    c.fill();
    // Vertical soft feather mask via destination-in
    c.globalCompositeOperation = "destination-in";
    const gy = c.createLinearGradient(m, m - s * 0.22, m, m + s * 0.22);
    gy.addColorStop(0, "rgba(255,255,255,0)");
    gy.addColorStop(0.28, "rgba(255,255,255,0.75)");
    gy.addColorStop(0.5, "rgba(255,255,255,1)");
    gy.addColorStop(0.72, "rgba(255,255,255,0.75)");
    gy.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gy;
    c.fillRect(0, 0, s, s);
    c.restore();
    // Bright thin core line
    const gc = c.createLinearGradient(s * 0.08, m, s * 0.94, m);
    gc.addColorStop(0, "rgba(255,255,255,0)");
    gc.addColorStop(0.45, "rgba(255,255,255,0.95)");
    gc.addColorStop(0.85, "rgba(255,255,255,0.65)");
    gc.addColorStop(1, "rgba(255,255,255,0)");
    c.beginPath();
    c.ellipse(m, m, s * 0.43, s * 0.055, 0, 0, Math.PI * 2);
    c.fillStyle = gc;
    c.fill();
  });

  // 4. Billowy cloud / smoke / mist / snow-puff (clustered soft lobes, never square)
  const puff = makeTex(256, (c, s) => {
    const lobes: [number, number, number, number][] = [
      [0.5, 0.5, 0.34, 0.72],
      [0.37, 0.46, 0.25, 0.52],
      [0.63, 0.48, 0.24, 0.5],
      [0.48, 0.36, 0.22, 0.52],
      [0.52, 0.62, 0.23, 0.44],
    ];
    for (const [lx, ly, lr, alpha] of lobes) {
      const cx = lx * s;
      const cy = ly * s;
      const rad = lr * s;
      const g = c.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`);
      g.addColorStop(0.58, `rgba(255,255,255,${(alpha * 0.55).toFixed(2)})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(cx, cy, rad, 0, Math.PI * 2);
      c.fill();
    }
  });

  // 5. Crisp 4-point poster star + radiant halo (glints, ice crystals, firework cores, sparks)
  const star = makeTex(256, (c, s) => {
    const m = s / 2;
    const bg = c.createRadialGradient(m, m, 0, m, m, m * 0.78);
    bg.addColorStop(0, "rgba(255,255,255,0.95)");
    bg.addColorStop(0.28, "rgba(255,255,255,0.42)");
    bg.addColorStop(0.65, "rgba(255,255,255,0.08)");
    bg.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = bg;
    c.fillRect(0, 0, s, s);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(m, s * 0.06);
    c.quadraticCurveTo(m + s * 0.05, m - s * 0.05, s * 0.94, m);
    c.quadraticCurveTo(m + s * 0.05, m + s * 0.05, m, s * 0.94);
    c.quadraticCurveTo(m - s * 0.05, m + s * 0.05, s * 0.06, m);
    c.quadraticCurveTo(m - s * 0.05, m - s * 0.05, m, s * 0.06);
    c.closePath();
    c.fill();
  });

  // 6. Curved celebratory confetti ribbon
  const confetti = makeTex(128, (c, s) => {
    c.translate(s / 2, s / 2);
    c.beginPath();
    c.moveTo(-s * 0.42, -s * 0.16);
    c.quadraticCurveTo(0, -s * 0.28, s * 0.42, -s * 0.12);
    c.lineTo(s * 0.36, s * 0.2);
    c.quadraticCurveTo(0, s * 0.08, -s * 0.38, s * 0.18);
    c.closePath();
    c.fillStyle = "#ffffff";
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.fillRect(-s * 0.32, -s * 0.1, s * 0.64, s * 0.07);
  });

  // 7. Soft contact shadow decal for buildings, trees, pagoda, lanterns, rocks
  const contactShadow = makeTex(
    256,
    (c, s) => {
      const m = s / 2;
      const g = c.createRadialGradient(m, m, m * 0.1, m, m, m * 0.96);
      g.addColorStop(0, "rgba(17,33,62,0.58)");
      g.addColorStop(0.52, "rgba(17,33,62,0.36)");
      g.addColorStop(0.82, "rgba(17,33,62,0.12)");
      g.addColorStop(1, "rgba(17,33,62,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    },
    false,
  );

  cached = { petal, glow, streak, puff, star, confetti, contactShadow };
  return cached;
}
