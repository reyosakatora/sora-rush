import * as T from "three";
import { player, wrap, racers } from "./race";
import { track as data, course } from "./courses";

type Pos = (s: number, x?: number, y?: number) => T.Vector3;
type Put = (o: T.Object3D, s: number, x?: number, y?: number) => T.Object3D;
const { sin, cos, PI } = Math;
export function effects(scene: T.Scene, point: Pos, put: Put) {
  const spark = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    480,
  );
  const ring = new T.InstancedMesh(
    new T.RingGeometry(0.92, 1, 44),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
    38,
  );
  const o = new T.Object3D(),
    col = new T.Color();
  for (const m of [spark, ring]) {
    scene.add(m);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  function add(
    m: T.InstancedMesh,
    x: number,
    y: number,
    z: number,
    color: number,
  ) {
    o.scale.set(x, y, z);
    o.updateMatrix();
    m.setColorAt(m.count, col.setHex(color));
    m.setMatrixAt(m.count++, o.matrix);
  }
  function circle(
    s: number,
    x: number,
    h: number,
    r: number,
    color: number,
    tilt = PI / 2,
  ) {
    put(o, s, x, h);
    o.rotateX(tilt);
    add(ring, r, r, r, color);
  }
  // Bright strokes, pooled particles and wake rings share two draws.
  return (t: number, a: typeof player, reduced = false) => {
    spark.count = ring.count = 0;
    const p = wrap(a.d),
      wet = p >= data.water[0] && p < data.water[1] && !a.jump;
    for (const b of racers) {
      if (b.d - a.d < -3 || b.d - a.d > 86) continue;
      const high = b.d === a.d;
      const water =
        wrap(b.d) >= data.water[0] && wrap(b.d) < data.water[1] && !b.jump;
      const drift = b.drift > 0,
        charged = b.drift >= 0.45;
      const count = reduced ? (high ? 27 : 6) : high ? 50 : 16;
      if ((water || b.turbo || drift) && b.v > 9)
        for (let i = 0; i < count; i++) {
          const u = (i * 0.618 + t * 3.47) % 1,
            side = i % 2 ? 1 : -1;
          const boost = b.turbo > 0,
            span = boost ? 5.3 : 3.7;
          const x =
            b.x +
            side * (0.35 + u * (0.65 + sin(i * 78) * 0.42)) -
            0.1 * u * b.dx;
          const y = 0.15 + b.air + (1 - u) * u * (1.9 + cos(i * 112)) * 1.6;
          const color = boost
            ? i % 4
              ? 0xff9700
              : 0xffffbe
            : drift
              ? charged
                ? 0x30eafa
                : 0xffac20
              : i % 3
                ? 0xfffefa
                : 0x98f6ff;
          put(o, b.d - 0.6 - u * span, x, y);
          o.rotateX((0.45 - u) * 0.98);
          const sz = (0.037 + sin(i * 17) * 0.017) * (1 - u * 0.58);
          add(spark, sz, sz, boost ? 0.44 : 0.15, color);
        }
      if (b.turbo || b.slip > 0.8) {
        for (let i = 0; i < 4; i++) {
          const x = b.x + (i % 2 ? 1 : -1) * (0.51 + (i < 2 ? 0.13 : 0));
          put(o, b.d - 1.6, x, b.air + 0.58 + 0.17 * sin(t * 16 + i));
          o.rotateY((i % 2 ? 1 : -1) * 0.08 - b.steer * 0.13);
          add(
            spark,
            0.064,
            0.043,
            1.56 + sin(i + t * 21) * 0.51,
            b.turbo ? (i % 3 ? 0xff6d21 : 0xffed56) : 0xfff9cd,
          );
        }
      }
      if (b.shield > 0)
        for (let i = 0; i < 2; i++)
          circle(
            b.d,
            b.x,
            b.air + 1.23,
            1.56 + 0.04 * sin(t * 6),
            0x6bfaff,
            1.35 + 0.46 * sin(i * 3 + t * 4),
          );
      if (b.slow > 0)
        for (let i = 0; i < 3; i++)
          circle(
            b.d,
            b.x,
            b.air + 0.4 + i * 0.88 + 0.32 * sin(t * 14 + i),
            i === 2 ? 1.03 : 1.75,
            0xd1a1ff,
            1.4 + 0.22 * cos(t * 7 + i),
          );
      if (b.vortex > 0) {
        const u = 1 - b.vortex;
        for (let i = 0; i < 2; i++)
          circle(b.d, b.x, 0.25 + u * (1 + i), 0.6 + u * (9 + i * 3), 0xf3ddff);
      }
    }
    if (wet && a.v > 10) {
      for (let j = 0; j < 5; j++) {
        const u = (t * 2.7 + j * 0.2) % 1;
        circle(
          a.d - u * 5,
          a.x - u * a.dx * 0.1,
          0.057,
          0.34 + u * 1.77,
          0x92f2f4,
        );
      }
    }
    const impact = Math.max(a.pickup, a.impact, a.land);
    if (impact > 0.01) {
      const f = 1 - impact;
      for (let i = 0; i < 28; i++) {
        let angle = i * 2.399;
        put(
          o,
          a.d - 0.6 + cos(i * 56) * 2 * f,
          a.x + sin(angle) * (1 + f * 2.3),
          0.4 + f * (2.5 + cos(angle) * 2),
        );
        o.rotateZ(-angle + t * 3);
        add(
          spark,
          0.074 * impact,
          0.23 * impact,
          0.06,
          a.impact ? 0xff6842 : i % 3 ? 0xffd439 : 0xffffeb,
        );
      }
      if (a.land) circle(a.d, a.x, 0.12, f * 3 + 0.4, 0xfffdcd);
    }
    for (const pos of data.gifts) {
      if (wrap(pos - a.d) > 85) continue;
      for (let i = -2; i <= 2; i++) {
        const x = i * 2.95;
        circle(pos, x, 0.1, 0.79 + 0.07 * sin(t * 5 + i), 0xffcf56);
        for (let j = 0; j < 5; j++) {
          let h = (j * 0.2 + t * 0.62) % 1;
          put(
            o,
            pos + Math.sin(j + t * 4) * 0.68,
            x + 0.7 * cos(j + t * 4),
            h * 2.2,
          );
          o.rotateZ(0.7 * t);
          add(spark, 0.051, 0.097, 0.038, j % 2 ? 0xffffe4 : 0xffd963);
        }
      }
    }
    // Light flecks drift with the breeze in the open, and embers in the tunnel.
    for (let i = 0; i < (reduced ? 25 : 82); i++) {
      const k = (i * 0.618033 + t * 0.035) % 1;
      const offset = (i * 17.53 - (a.d % 80) + 80) % 80;
      const s = a.d + offset;
      const isDark = wrap(s) >= data.tunnel[0] && wrap(s) < data.tunnel[1];
      const x = sin(i * 712.7 + t * 0.62) * 10;
      o.position.copy(point(s, x, 0.25 + k * 9));
      o.rotation.set(3 * i + t, i * 0.9 + t * 2, t + i);
      add(
        spark,
        0.046,
        0.023,
        0.104,
        isDark ? 0xff8e42 : i % 2 ? 0xff7299 : 0xffc7cf,
      );
    }
    for (const m of [spark, ring]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
}
