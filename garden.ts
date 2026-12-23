import * as T from "three";
import { course } from "./courses";

// Paint each blossom cluster once, then instance it on the outer twigs.
// Small highlights stay stable in motion because the textures have mipmaps.
export function flowers(kind: number, overrideCourse?: number) {
  const mapCourse = overrideCourse ?? course;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 384;
  const c = cv.getContext("2d")!;
  let seed = kind + 347;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const palette =
    mapCourse === 2
      ? kind === 2
        ? [
            "#060d24",
            "#0a183b",
            "#102857",
            "#163d75",
            "#1c5d99",
            "#00c4e8",
            "#6ef3ff",
          ]
        : kind === 1
          ? [
              "#100829",
              "#22104a",
              "#3a1873",
              "#5c22a6",
              "#8d2cd4",
              "#00d4f5",
              "#7bf5ff",
            ]
          : [
              "#170629",
              "#320b54",
              "#5c1282",
              "#941bb0",
              "#cc24bd",
              "#ff2fd6",
              "#ff80eb",
            ]
      : kind === 2
        ? [
            "#102d44",
            "#144559",
            "#196266",
            "#287e74",
            "#45a283",
            "#8bc585",
            "#d0df8a",
          ]
        : mapCourse === 3 && kind === 0
          ? ["#33506e","#5e86a8","#8fc7e8","#bfe6ff","#eaf6ff","#ffffff","#fff3da"]
          : mapCourse === 4 && kind === 0
            ? ["#0f1d3d","#1a3363","#2c518c","#5c88bd","#a8c9eb","#e3f1ff","#fff3d4"]
            : mapCourse === 4 && kind === 1
              ? ["#18254d","#2b3f75","#526ca8","#8faae0","#c9ddf7","#eef6ff","#ffda85"]
              : mapCourse && kind === 0
            ? [
                "#771832",
                "#ae262c",
                "#e74812",
                "#ff7420",
                "#ff9920",
                "#ffbe38",
                "#ffeb86",
              ]
        : kind === 1
          ? [
              "#60264d",
              "#963a66",
              "#cf4874",
              "#ef6792",
              "#ff8aa2",
              "#ffbfbd",
              "#fff1d2",
            ]
          : [
              "#692950",
              "#b7436b",
              "#dc5980",
              "#ff8297",
              "#ffa5b7",
              "#ffd1ca",
              "#fff6da",
            ];
  const dot = (
    x: number,
    y: number,
    r: number,
    b: number,
    color: string,
    a = 0,
  ) => {
    c.beginPath();
    c.ellipse(x, y, r, b, a, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  };
  const clumps = Array.from({ length: 95 }, (_, i) => {
    const a = i * 2.399,
      dist = Math.sqrt(rnd()) * 134;
    return {
      x: 192 + Math.cos(a) * dist,
      y: 195 + Math.sin(a) * dist * 0.8,
      r: 20 + 27 * rnd(),
    };
  }).sort((a, b) => b.y - a.y);
  for (const p of clumps) dot(p.x, p.y, p.r + 3, p.r * 0.87 + 4, palette[0]);
  for (const { x, y, r } of clumps) {
    const tone = Math.max(
      1,
      Math.min(4, Math.floor((333 - y) / 73 + rnd() * 0.8)),
    );
    dot(x, y, r, r * 0.86, palette[tone]);
    dot(x - 4, y - r * 0.31, r * 0.95, r * 0.6, palette[tone + 1]);
    for (let j = 0; j < 16; j++) {
      let x1 = x + (rnd() - 0.5) * r * 1.63,
        y1 = y - r * 0.38 + (rnd() - 0.5) * r * 0.83;
      const size = 2 + rnd() * 6,
        fill = palette[Math.min(6, tone + 1 + (rnd() > 0.47 ? 1 : 0))];
      if (kind === 2)
        dot(x1, y1, size * 1.18, size * 0.46, fill, rnd() * 1.5 - 0.75);
      else {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.256 + j * 0.7;
          dot(
            x1 + Math.cos(a) * size * 0.62,
            y1 + Math.sin(a) * size * 0.62,
            size * 0.56,
            size * 0.4,
            fill,
            a,
          );
        }
        dot(x1, y1, 1.9, 1.9, palette[tone - 1]);
      }
    }
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function gardens(scene: T.Scene) {
  const points: T.Vector3[][] = [[], [], []];
  const palettes = [0, 1, 2].map((k) => flowers(k));
  const materials = palettes.map(
    (map) =>
      new T.MeshBasicMaterial({ map, alphaTest: 0.49, side: T.DoubleSide }),
  );
  const geo = new T.PlaneGeometry(1, 1);
  const groups: { trees: T.InstancedMesh; kind: number }[] = [];
  function canopy(tree: T.Group, kind: number) {
    tree.updateWorldMatrix(true, true);
    tree.traverse((m) => {
      if (!(m instanceof T.Mesh) || !/Bloom|Crown/.test(m.name)) return;
      const p = m.getWorldPosition(new T.Vector3());
      points[kind].push(p);
    });
  }
  function bake() {
    for (let k = 0; k < 3; k++) {
      let trees = new T.InstancedMesh(geo, materials[k], points[k].length);
      trees.frustumCulled = false;
      trees.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(trees);
      groups.push({ trees, kind: k });
    }
  }
  const o = new T.Object3D();
  const view = new T.Frustum(),
    vp = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 4.3);
  function render(cam: T.PerspectiveCamera, t: number, range: number) {
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(
      vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    for (const { trees, kind } of groups) {
      trees.count = 0;
      let i = 0;
      for (const p of points[kind]) {
        i++;
        const dist = p.distanceToSquared(cam.position);
        if (dist > range * range) continue;
        bounds.center.copy(p);
        if (!view.intersectsSphere(bounds)) continue;
        const a =
          1 - T.MathUtils.smoothstep(dist, 0.78 * range * range, range * range);
        const w = a * (5.09 + 0.45 * Math.cos(i * 13.4));
        o.position.copy(p);
        o.position.y += 0.21 + 0.068 * Math.sin(i + t * 1.55);
        o.quaternion.copy(cam.quaternion);
        o.translateZ(a * 1.17);
        o.rotateZ(0.18 * Math.sin(t * 0.56 + i));
        o.scale.set(w, w * 0.94, 1);
        o.updateMatrix();
        trees.setMatrixAt(trees.count++, o.matrix);
      }
      if (trees.count) {
        trees.instanceMatrix.clearUpdateRanges();
        trees.instanceMatrix.addUpdateRange(0, trees.count * 16);
        trees.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { canopy, bake, render };
}

// A translucent, soft-edged crane silhouette, scaled with flight height.
export function shadowMap() {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 320;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#fff";
  c.filter = "blur(8px)";
  function ellipse(x: number, y: number, w: number, h: number, a = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    c.fill();
  }
  for (let sign of [-1, 1]) {
    ellipse(256 + 108 * sign, 157, 110, 29, 0.17 * sign);
    for (let j = 0; j < 7; j++)
      ellipse(256 + sign * (91 + j * 19), 164 + j * 4, 16, 33, -sign * 0.45);
  }
  ellipse(256, 154, 53, 86);
  ellipse(256, 93, 22, 57);
  ellipse(256, 226, 14, 46);
  c.filter = "blur(18px)";
  c.globalAlpha = 0.6;
  ellipse(256, 161, 96, 92);
  return new T.CanvasTexture(cv);
}

// Oval ground shadow for non-crane vehicles (Dino, Ayam, Mobil, Unicorn, Roket, dll).
export function roundShadowMap() {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#fff";
  c.filter = "blur(16px)";
  c.beginPath();
  c.ellipse(128, 128, 74, 92, 0, 0, Math.PI * 2);
  c.fill();
  return new T.CanvasTexture(cv);
}
