// Brutal, stylized Japanese-poster 3D effects for all 5 maps & all game modes.
// Strictly optimized: 6 pooled InstancedMesh draw calls total, zero per-frame allocations,
// partial GPU buffer uploads (addUpdateRange), distance culling, and auto/tier density scaling.
import * as T from "three";
import { player, wrap, racers, state, gameMode, isTeamMode } from "./race";
import { track as data, course } from "./courses";
import { boss } from "./boss";
import { getFxTextures } from "./fxTextures";

type Pos = (s: number, x?: number, y?: number) => T.Vector3;
type Put = (o: T.Object3D, s: number, x?: number, y?: number) => T.Object3D;
const { sin, cos, PI } = Math;

const NEON_GATES = [12, 260, 520, 940, 1460];
const CONFETTI_COLS = [0xf6372b, 0xffcb54, 0x21e6e3, 0xff7bac, 0x49dd98, 0xfff6da];
const SAKURA_COLS = [0xfff2f6, 0xffb3c8, 0xff76a0, 0xff4f84, 0xffd5e1];
const AUTUMN_COLS = [0xff4b2b, 0xff8524, 0xffc63b, 0xffe680, 0xd93025];

export function effects(scene: T.Scene, point: Pos, put: Put) {
  const tex = getFxTextures();
  const quad = new T.PlaneGeometry(1, 1);

  // 1) Additive soft glow orbs (fireflies, lanterns, turbo cores, neon bokeh, dragon fire)
  const glowMesh = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      map: tex.glow,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    960,
  );
  // 2) Additive tapered streaks (neon rain, turbo jets, wind ribbons, meteors, aurora, electric arcs)
  const streakMesh = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      map: tex.streak,
      transparent: true,
      opacity: 0.84,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    760,
  );
  // 3) Real notched petals / autumn leaves / finish confetti
  const petalMesh = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      map: tex.petal,
      transparent: true,
      alphaTest: 0.04,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    740,
  );
  // 4) Soft billowy smoke / spray / snow / mist puffs
  const puffMesh = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      map: tex.puff,
      transparent: true,
      opacity: 0.68,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    560,
  );
  // 5) Additive crisp 4-point poster stars / crystal glints / sparks / fireworks
  const starMesh = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      map: tex.star,
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    560,
  );
  // 6) Smooth luminous rings (turbo shockwaves, team aura, shield, magnet, water ripples, boss rings)
  const ringMesh = new T.InstancedMesh(
    new T.RingGeometry(0.84, 1, 36),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    150,
  );

  const allMeshes = [glowMesh, streakMesh, petalMesh, puffMesh, starMesh, ringMesh];
  for (const m of allMeshes) {
    scene.add(m);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }

  // Pre-allocated scratch objects (zero per-frame heap allocations!)
  const o = new T.Object3D();
  const col = new T.Color();
  const vA = new T.Vector3();
  const vB = new T.Vector3();
  const vDir = new T.Vector3();
  const vAxisX = new T.Vector3(1, 0, 0);
  const fallbackQ = new T.Quaternion();

  function push(m: T.InstancedMesh, sx: number, sy: number, sz: number, hex: number) {
    if (m.count >= m.instanceMatrix.count) return;
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    m.setColorAt(m.count, col.setHex(hex));
    m.setMatrixAt(m.count++, o.matrix);
  }

  function pushBillboard(
    m: T.InstancedMesh,
    camQ: T.Quaternion,
    pos: T.Vector3,
    sx: number,
    sy: number,
    hex: number,
    roll = 0,
  ) {
    if (m.count >= m.instanceMatrix.count) return;
    o.position.copy(pos);
    o.quaternion.copy(camQ);
    if (roll !== 0) o.rotateZ(roll);
    o.scale.set(sx, sy, 1);
    o.updateMatrix();
    m.setColorAt(m.count, col.setHex(hex));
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
    push(ringMesh, r, r, r, color);
  }

  function beam(p1: T.Vector3, p2: T.Vector3, thickness: number, color: number) {
    vDir.subVectors(p2, p1);
    const len = vDir.length();
    if (len < 0.05) return;
    o.position.copy(p1).addScaledVector(vDir, 0.5);
    vDir.divideScalar(len);
    o.quaternion.setFromUnitVectors(vAxisX, vDir);
    push(streakMesh, len, thickness, 1, color);
  }

  // tier: 0 = HEMAT, 1 = HD, 2 = ULTRA, 3 = 4K-BRUTAL
  return (t: number, a: typeof player, tier = 1, camQuat?: T.Quaternion): number => {
    for (const m of allMeshes) m.count = 0;
    const camQ = camQuat ?? fallbackQ;
    const reduced = tier === 0;
    const ultra = tier >= 2;
    const brutal = tier >= 3;
    const scale = reduced ? 0.36 : tier === 1 ? 0.78 : ultra ? (brutal ? 1.38 : 1.12) : 0.78;
    const cullDist = reduced ? 66 : ultra ? 122 : 94;
    const p = wrap(a.d);
    const wet = p >= data.water[0] && p < data.water[1] && !a.jump;
    const teamMode = isTeamMode();

    // ---------- 1. Per-racer gameplay & mode effects ----------
    for (const b of racers) {
      if (b.d - a.d < -8 || b.d - a.d > cullDist) continue;
      const high = b.i === a.i;
      const water =
        wrap(b.d) >= data.water[0] && wrap(b.d) < data.water[1] && !b.jump;
      const drift = b.drift > 0;
      const charged = b.drift >= 0.45;
      const boost = b.turbo > 0;

      // Team aura ring + luminous teammate beacon + pulsing energy tether
      if (teamMode) {
        const teamCol = b.team === 1 ? 0x2b84e8 : 0xf6372b;
        const teamGlow = b.team === 1 ? 0x5ce1ff : 0xff7b63;
        circle(b.d, b.x, b.air + 0.14, 1.48 + 0.1 * sin(t * 7 + b.i), teamCol);
        if (!high && b.team === a.team) {
          vA.copy(point(b.d, b.x, b.air + 3.15 + 0.18 * sin(t * 6 + b.i)));
          pushBillboard(glowMesh, camQ, vA, 1.25, 1.25, teamCol);
          pushBillboard(starMesh, camQ, vA, 0.82, 0.82, teamGlow, t * 2.5);
          const gap = Math.abs(b.d - a.d);
          if (gap < 48 && !reduced) {
            vA.copy(point(a.d, a.x, a.air + 0.95));
            vB.copy(point(b.d, b.x, b.air + 0.95));
            beam(vA, vB, 0.34 + 0.1 * sin(t * 10), teamGlow);
            // Traveling energy orb along teammate tether
            const mu = (t * 1.8 + b.i * 0.3) % 1;
            vA.lerp(vB, mu);
            pushBillboard(glowMesh, camQ, vA, 0.75, 0.75, 0xffffff);
          }
        }
      }

      // Turbo / Drift / Water Spray (ZERO harsh squares/diamonds — silky streaks, puffs, stars & glows!)
      if ((water || boost || drift) && b.v > 9) {
        const sparkCnt = Math.round((high ? 34 : 11) * scale);
        for (let i = 0; i < sparkCnt; i++) {
          const u = (i * 0.61803 + t * 3.6) % 1;
          const side = i % 2 ? 1 : -1;
          const span = boost ? 6.8 : drift ? 4.8 : 4.2;
          const x =
            b.x +
            side * (0.38 + u * (0.85 + sin(i * 78) * 0.45)) -
            0.12 * u * b.dx;
          const y = 0.2 + b.air + (1 - u) * u * (2.1 + cos(i * 112)) * 1.6;
          vA.copy(point(b.d - 0.55 - u * span, x, y));
          const fade = 1 - u * 0.62;
          if (boost) {
            const colHex =
              course === 0 && i % 4 === 0
                ? 0xff7da4
                : course === 2 && i % 3 === 0
                  ? side < 0
                    ? 0x00e5ff
                    : 0xff2fd6
                  : course === 3 && i % 4 === 0
                    ? 0x8fe8ff
                    : i % 3 === 0
                      ? 0xfff5b8
                      : 0xff8c1a;
            if (i % 2 === 0) {
              pushBillboard(glowMesh, camQ, vA, 0.68 * fade, 0.68 * fade, colHex);
            } else {
              pushBillboard(starMesh, camQ, vA, 0.52 * fade, 0.52 * fade, colHex, t * 5 + i);
            }
          } else if (drift) {
            const dCol = charged
              ? i % 3 === 0
                ? 0xffffff
                : 0x22f2ff
              : i % 3 === 0
                ? 0xfff2a6
                : 0xff9d1a;
            pushBillboard(
              i % 2 === 0 ? starMesh : glowMesh,
              camQ,
              vA,
              (charged ? 0.66 : 0.54) * fade,
              (charged ? 0.66 : 0.54) * fade,
              dCol,
              t * 6 + i,
            );
          } else {
            // Water spray droplets + shimmering mist
            const wCol = course === 2 ? (i % 2 ? 0x4ef0ff : 0xff4ce0) : i % 3 ? 0xe8ffff : 0x7ef2ff;
            pushBillboard(
              i % 3 === 0 ? starMesh : puffMesh,
              camQ,
              vA,
              (i % 3 === 0 ? 0.48 : 0.72) * fade,
              (i % 3 === 0 ? 0.48 : 0.72) * fade,
              wCol,
              t * 2 + i,
            );
          }
        }

        // Billowing soft drift smoke / water plumes / map-themed wake petals
        const puffCnt = Math.round((high ? 16 : 5) * scale);
        for (let i = 0; i < puffCnt; i++) {
          const u = (i / Math.max(1, puffCnt) + t * 2.9) % 1;
          const side = i % 2 ? 1 : -1;
          const px = b.x + side * (0.55 + u * 1.15);
          const py = b.air + 0.34 + u * 1.25;
          vA.copy(point(b.d - 0.85 - u * (boost ? 6.2 : 4.2), px, py));
          if (course === 0 && (drift || boost)) {
            o.position.copy(vA);
            o.rotation.set(t * 3.5 + i, t * 2.4 + i, t * 4.1 + i);
            const psz = (0.44 + (i % 3) * 0.1) * (1 - u * 0.3);
            push(petalMesh, psz, psz * 0.78, 1, SAKURA_COLS[i % SAKURA_COLS.length]);
          } else if (course === 1 && (drift || boost)) {
            o.position.copy(vA);
            o.rotation.set(t * 3.2 + i, t * 2.1 + i, t * 3.8 + i);
            const psz = 0.42 * (1 - u * 0.3);
            push(petalMesh, psz, psz * 0.78, 1, AUTUMN_COLS[i % AUTUMN_COLS.length]);
          }
          const smokeSz = (0.62 + u * 1.15) * (water ? 1.15 : 1);
          const smokeCol = water
            ? course === 2
              ? 0x7ff6ff
              : 0xf0ffff
            : course === 3
              ? 0xe8f7ff
              : charged
                ? 0x8ef8ff
                : boost
                  ? 0xffd78a
                  : 0xfff0d4;
          pushBillboard(puffMesh, camQ, vA, smokeSz, smokeSz, smokeCol, i * 1.3 + t * 1.5);
        }
      }

      // Turbo / Slipstream layered luminous jet beams + exhaust glow + shockwave rings
      if (boost || b.slip > 0.78) {
        for (let i = 0; i < (high ? 4 : 2); i++) {
          const side = i % 2 ? 1 : -1;
          const x = b.x + side * (0.48 + (i < 2 ? 0.2 : 0));
          const y = b.air + 0.62 + 0.14 * sin(t * 16 + i);
          vA.copy(point(b.d - 0.65, x, y));
          vB.copy(point(b.d - (boost ? 4.4 : 2.9) - sin(i + t * 20) * 0.6, x - b.steer * 0.35, y));
          const jCol = boost
            ? course === 2
              ? side < 0
                ? 0x00e5ff
                : 0xff2fd6
              : i % 2
                ? 0xff781f
                : 0xffe866
            : 0xfff8cf;
          beam(vA, vB, boost ? 0.56 : 0.34, jCol);
          if (i < 2) {
            pushBillboard(glowMesh, camQ, vA, boost ? 1.25 : 0.7, boost ? 1.25 : 0.7, boost ? 0xffd24d : 0xfff8d6);
          }
        }
        if (boost && high && !reduced) {
          for (let r = 0; r < 2; r++) {
            const ru = (t * 4.2 + r * 0.5) % 1;
            circle(
              b.d - 0.7 - ru * 3.8,
              b.x,
              b.air + 0.85,
              0.92 + ru * 1.45,
              course === 2 ? (r ? 0xff2fd6 : 0x00e5ff) : r ? 0xff9a2e : 0xffe46b,
              0.15,
            );
          }
        }
      }

      // Neon Night: slick dual plasma ribbon light-trails behind every vehicle
      if (course === 2 && b.v > 32) {
        const segs = reduced ? 2 : high ? 5 : 3;
        const speedNorm = Math.min(1, b.v / 195);
        for (let s = 0; s < segs; s++) {
          const lag0 = 0.65 + s * 1.35;
          const lag1 = lag0 + 1.55 + speedNorm * 0.65;
          const fade = 1 - s * 0.17;
          for (const side of [-1, 1]) {
            const tx = b.x + side * (0.54 + s * 0.04) - b.dx * 0.03 * s;
            const ty = b.air + 0.36 + 0.04 * sin(t * 14 + s + side);
            vA.copy(point(b.d - lag0, tx, ty));
            vB.copy(point(b.d - lag1, tx, ty));
            const trailCol = boost
              ? s === 0
                ? 0xffe052
                : side < 0
                  ? 0x00e5ff
                  : 0xff2fd6
              : side < 0
                ? 0x00e5ff
                : 0xff2fd6;
            beam(vA, vB, (0.34 + speedNorm * 0.16) * fade, trailCol);
            if (s === 0) {
              pushBillboard(glowMesh, camQ, vA, 0.72, 0.72, trailCol);
            }
          }
        }
      }

      // Snow Peak: swirling frosty wake plumes behind player
      if (course === 3 && !reduced && high && b.v > 20) {
        for (let i = 0; i < 6; i++) {
          const u = (t * 2.4 + i * 0.166) % 1;
          vA.copy(point(b.d + 0.2 - u * 3.8, b.x + sin(t * 5 + i) * 0.7, b.air + 0.55 + u * 1.1));
          pushBillboard(puffMesh, camQ, vA, 0.55 + u * 1.0, 0.55 + u * 1.0, 0xeaf8ff, u * 3 + i);
        }
      }

      // Shield bubble rings + crystalline glints + deflect shockwave
      if (b.shield > 0) {
        for (let i = 0; i < 2; i++) {
          circle(
            b.d,
            b.x,
            b.air + 1.25,
            1.65 + 0.08 * sin(t * 6 + i),
            0x6bfaff,
            1.35 + 0.46 * sin(i * 3 + t * 4),
          );
        }
        vA.copy(point(b.d, b.x + sin(t * 5) * 1.1, b.air + 1.4 + cos(t * 4) * 0.5));
        pushBillboard(starMesh, camQ, vA, 0.65, 0.65, 0xd4ffff, t * 3);
      }
      if (b.shieldDeflect > 0.02) {
        const f = 1 - b.shieldDeflect;
        circle(b.d, b.x, b.air + 1.2, 1.4 + f * 3.8, 0x9cfaff, 0.35);
        circle(b.d, b.x, b.air + 1.2, 1.1 + f * 2.8, 0xffffff, PI / 2);
      }

      // Magnet pulsing golden rings + orbiting gold sparks
      if (b.magnet > 0) {
        const ringCnt = reduced ? 1 : 2;
        for (let i = 0; i < ringCnt; i++) {
          const mu = (t * 2.2 + i * 0.5) % 1;
          circle(
            b.d,
            b.x,
            b.air + 0.72 + mu * 0.75,
            3.2 - mu * 1.9,
            i === 0 ? 0xffcb47 : 0xfff2a6,
            PI / 2,
          );
        }
        for (let i = 0; i < (reduced ? 2 : 5); i++) {
          const ang = t * 5 + i * 1.256;
          vA.copy(point(b.d + cos(ang) * 1.5, b.x + sin(ang) * 1.5, b.air + 1.1 + sin(t * 6 + i) * 0.35));
          pushBillboard(starMesh, camQ, vA, 0.45, 0.45, 0xffe46b, t * 4);
        }
      }

      // Slow / Vortex rings
      if (b.slow > 0) {
        for (let i = 0; i < 3; i++)
          circle(
            b.d,
            b.x,
            b.air + 0.4 + i * 0.88 + 0.32 * sin(t * 14 + i),
            i === 2 ? 1.08 : 1.85,
            0xd1a1ff,
            1.4 + 0.22 * cos(t * 7 + i),
          );
      }
      if (b.vortex > 0) {
        const u = 1 - b.vortex;
        for (let i = 0; i < 2; i++)
          circle(b.d, b.x, 0.25 + u * (1 + i), 0.7 + u * (10 + i * 3.5), 0xf3ddff);
      }

      // Rocket blazing trail + multi-layer explosion burst
      if (b.rocket > 0 && state === "race") {
        const flown = (0.85 - b.rocket) / 0.85;
        const isBoss = gameMode === "boss" && boss.active;
        const rd = isBoss
          ? b.d + (boss.d - b.d) * Math.min(1, flown * 1.15)
          : b.d + 3 + flown * 46;
        const rx = isBoss
          ? b.x + (boss.x - b.x) * Math.min(1, flown * 1.15)
          : b.x;
        const ry = isBoss ? 1.35 + flown * 2.9 : 1.35;
        const trailCnt = Math.round(12 * scale);
        for (let i = 0; i < trailCnt; i++) {
          const lag = i * 0.72;
          vA.copy(point(rd - 0.9 - lag, rx + sin(t * 25 + i * 3) * 0.24, ry + cos(t * 22 + i * 2) * 0.2));
          const tf = 1 - i / (trailCnt + 2);
          pushBillboard(glowMesh, camQ, vA, 0.95 * tf, 0.95 * tf, i < 3 ? 0xfff5a6 : 0xff5a1f);
          if (i % 2 === 1) {
            pushBillboard(puffMesh, camQ, vA, 0.78 * (1 + i * 0.08), 0.78 * (1 + i * 0.08), 0xffe4c4, i);
          }
        }
        if (flown > 0.7) {
          const bf = (flown - 0.7) / 0.3;
          circle(rd, rx, ry, 0.9 + bf * 4.5, 0xff8a24, 0.4);
          vB.copy(point(rd, rx, ry));
          pushBillboard(glowMesh, camQ, vB, 3.8 * (1 - bf * 0.5), 3.8 * (1 - bf * 0.5), 0xffe46b);
          const exCnt = Math.round(20 * scale);
          for (let i = 0; i < exCnt; i++) {
            const ang = i * 2.399;
            vA.copy(point(rd + cos(ang) * bf * 2.8, rx + sin(ang) * bf * 3.1, ry + sin(i * 3.1) * bf * 2.8));
            pushBillboard(
              i % 2 ? starMesh : glowMesh,
              camQ,
              vA,
              0.9 * (1 - bf * 0.55),
              0.9 * (1 - bf * 0.55),
              i % 3 === 0 ? 0xffffff : i % 2 ? 0xff4824 : 0xffe46b,
              t * 6 + i,
            );
          }
        }
      }
    }

    // Water wakes under player
    if (wet && a.v > 10) {
      for (let j = 0; j < 6; j++) {
        const u = (t * 2.8 + j * 0.166) % 1;
        circle(
          a.d - u * 5.8,
          a.x - u * a.dx * 0.1,
          0.06,
          0.38 + u * 2.1,
          course === 4 ? 0xfff0b8 : course === 2 ? 0x54f2ff : 0xa6f7fa,
        );
      }
    }

    // Player impact / pickup / landing bursts
    const impact = Math.max(a.pickup, a.impact, a.land);
    if (impact > 0.01) {
      const f = 1 - impact;
      const burstCnt = Math.round(28 * scale);
      for (let i = 0; i < burstCnt; i++) {
        const angle = i * 2.399;
        vA.copy(
          point(
            a.d - 0.5 + cos(i * 56) * 2.6 * f,
            a.x + sin(angle) * (1.1 + f * 3.2),
            0.45 + f * (2.9 + cos(angle) * 2.2),
          ),
        );
        const colHex = a.impact
          ? i % 3 === 0
            ? 0xfff5d6
            : 0xff3b2b
          : a.land && course === 0
            ? 0xff7da4
            : a.land && course === 3
              ? 0xb8ecff
              : i % 3
                ? 0xffd439
                : 0xffffeb;
        pushBillboard(
          i % 2 === 0 ? starMesh : glowMesh,
          camQ,
          vA,
          0.72 * impact,
          0.72 * impact,
          colHex,
          -angle + t * 4,
        );
      }
      if (a.land > 0.02) {
        const lf = 1 - a.land;
        circle(a.d, a.x, 0.12, lf * 4.0 + 0.5, course === 3 ? 0xbfe8ff : 0xfffdcd);
        circle(a.d, a.x, 0.22, lf * 2.4 + 0.25, course === 0 ? 0xff7da4 : 0xffcb54);
      }
      if (a.pickup > 0.02) {
        const pf = 1 - a.pickup;
        circle(a.d, a.x, 0.55 + pf * 1.5, 0.75 + pf * 2.6, 0xffd439);
      }
      if (a.impact > 0.02) {
        const hf = 1 - a.impact;
        circle(a.d, a.x, a.air + 0.9, 0.8 + hf * 3.4, 0xff3b2b, 0.5);
      }
    }

    // ---------- 2. Boss Naga (Ryujin) BRUTAL Effects ----------
    if (gameMode === "boss" && boss.active) {
      const bd = boss.d;
      const bx = boss.x;
      const by = 4.2 + sin(t * 2.6) * 0.65;

      // Ambient fiery dragon aura (always menacing; massive volcanic inferno in Phase 2 Rage!)
      const auraCnt = Math.round((boss.phase >= 2 ? 32 : 14) * scale);
      if (!boss.defeated) {
        vB.copy(point(bd, bx, by));
        pushBillboard(glowMesh, camQ, vB, boss.phase >= 2 ? 7.5 : 4.8, boss.phase >= 2 ? 7.5 : 4.8, boss.phase >= 2 ? 0xff441a : 0xff9224);
        if (boss.phase >= 2) {
          circle(bd, bx, by, 4.0 + 0.45 * sin(t * 10), 0xff381c, 0.35);
          circle(bd, bx, by, 5.1 + 0.55 * cos(t * 8), 0xffb824, PI / 2);
        }
        for (let i = 0; i < auraCnt; i++) {
          const ang = i * 2.399 + t * (boss.phase >= 2 ? 3.8 : 2.1);
          const rad = 2.4 + (i % 4) * 1.1;
          vA.copy(point(bd + cos(ang) * rad, bx + sin(ang) * rad, by + sin(t * 6 + i) * 2.1));
          pushBillboard(
            i % 2 ? glowMesh : starMesh,
            camQ,
            vA,
            boss.phase >= 2 ? 1.1 : 0.72,
            boss.phase >= 2 ? 1.1 : 0.72,
            i % 3 === 0 ? 0xfff29e : i % 2 ? 0xff5a1f : 0xffaa24,
            t * 5 + i,
          );
        }
      }

      // Roaring Dragon Fire Breath (multi-layer fire clouds + bright plasma jets + embers)
      if (boss.attack.kind === "fire" && !boss.defeated) {
        const atk = boss.attack;
        if (atk.warning > 0) {
          const chCnt = Math.round(20 * scale);
          for (let i = 0; i < chCnt; i++) {
            const ang = i * 2.1 + t * 9;
            const r = 0.6 + (1 - atk.warning) * 2.2;
            vA.copy(point(bd - 2.6, bx + cos(ang) * r, by - 0.5 + sin(ang) * r * 0.75));
            pushBillboard(glowMesh, camQ, vA, 1.15, 1.15, i % 2 ? 0xff621a : 0xffe875);
          }
        } else {
          circle(atk.fireD, atk.lane, 1.35, 2.2 + 0.35 * sin(t * 22), 0xff5a1f, 0.25);
          vB.copy(point(atk.fireD, atk.lane, 1.4));
          pushBillboard(glowMesh, camQ, vB, 5.2, 5.2, 0xff7b1a);
          const streamCnt = Math.round(44 * scale);
          for (let i = 0; i < streamCnt; i++) {
            const u = (i / Math.max(1, streamCnt) + t * 3.8) % 1;
            const fd = atk.fireD + (bd - 2.5 - atk.fireD) * u;
            const fx = atk.lane + (bx - atk.lane) * u + sin(t * 20 + i * 4.1) * (1.1 + u * 0.7);
            const fy = 1.3 + (by - 1.5) * u + cos(t * 17 + i * 2.7) * 0.75;
            vA.copy(point(fd, fx, fy));
            const fsz = (1.5 - u * 0.55) * (i % 3 === 0 ? 1.25 : 0.95);
            pushBillboard(
              i % 3 === 0 ? puffMesh : glowMesh,
              camQ,
              vA,
              fsz,
              fsz,
              i % 3 === 0 ? 0xe5321e : i % 2 ? 0xff8a1f : 0xfff08a,
              t * 6 + i,
            );
          }
        }
      }

      // Tail Sweep shockwave arcs
      if (boss.attack.kind === "tail" && boss.attack.warning <= 0 && !boss.defeated) {
        const atk = boss.attack;
        for (let i = 0; i < 4; i++) {
          circle(bd - 2 - i * 3, atk.side * 3.2, 1.4, 2.5 + i * 0.8, 0xffb824, 0.35);
        }
      }

      // Hit spark explosion on dragon
      if (boss.hitFlash > 0.05) {
        const hf = 1 - boss.hitFlash;
        circle(bd - 1.2, bx, by, 1.8 + hf * 5.8, 0xffe46b, 0.2);
        const hCnt = Math.round(34 * scale);
        for (let i = 0; i < hCnt; i++) {
          const ang = i * 2.399;
          vA.copy(point(bd - 1 + cos(ang * 2) * hf * 4.5, bx + cos(ang) * (1.4 + hf * 5.2), by + sin(ang) * (1.4 + hf * 4.4)));
          pushBillboard(
            i % 2 ? starMesh : glowMesh,
            camQ,
            vA,
            1.4 * boss.hitFlash,
            1.4 * boss.hitFlash,
            i % 3 === 0 ? 0xffffff : i % 2 ? 0xffe052 : 0xff4824,
            t * 8 + i,
          );
        }
      }

      // Boss defeat mega fireworks
      if (boss.defeated && boss.defeatTimer > 0) {
        const df = 1 - boss.defeatTimer / 1.45;
        circle(bd, bx, by + df * 4.5, 2.5 + df * 11, 0xffcb54, 0.4);
        const dCnt = Math.round(52 * scale);
        for (let i = 0; i < dCnt; i++) {
          const ang = i * 2.399;
          const elev = sin(i * 1.7) * 6 * df;
          vA.copy(point(bd + cos(ang) * df * 10.5, bx + sin(ang) * df * 10.5, by + 2 + elev));
          const cHex = CONFETTI_COLS[i % CONFETTI_COLS.length];
          pushBillboard(glowMesh, camQ, vA, 1.5 * (1 - df * 0.4), 1.5 * (1 - df * 0.4), cHex);
          pushBillboard(starMesh, camQ, vA, 0.9 * (1 - df * 0.4), 0.9 * (1 - df * 0.4), 0xffffff, t * 4 + i);
        }
      }
    }

    // ---------- 3. Gift box luminous sparkles ----------
    for (const pos of data.gifts) {
      if (wrap(pos - a.d) > (reduced ? 62 : 90)) continue;
      for (let i = -2; i <= 2; i++) {
        const x = i * 2.95;
        circle(
          pos,
          x,
          0.11,
          0.84 + 0.09 * sin(t * 5 + i),
          course === 2 ? (i % 2 ? 0x00e5ff : 0xffe052) : 0xffcf56,
        );
        const gSpark = reduced ? 1 : ultra ? 4 : 3;
        for (let j = 0; j < gSpark; j++) {
          const h = (j / gSpark + t * 0.65) % 1;
          vA.copy(point(pos + sin(j + t * 4) * 0.72, x + 0.72 * cos(j + t * 4), 0.2 + h * 2.4));
          pushBillboard(
            starMesh,
            camQ,
            vA,
            0.44 * (1 - h * 0.35),
            0.44 * (1 - h * 0.35),
            course === 2 ? (j % 2 ? 0x7ef7ff : 0xff4ce0) : j % 2 ? 0xffffe4 : 0xffd963,
            t * 2 + j,
          );
        }
      }
    }

    // ---------- 4. BRUTAL Map-Specific 3D Identity Effects (ALL 5 MAPS!) ----------
    const ambientCount = Math.round(290 * scale);
    const spanD = reduced ? 72 : 98;
    for (let i = 0; i < ambientCount; i++) {
      const k = (i * 0.618033 + t * (course === 3 ? 0.19 : course === 2 ? 0.56 : 0.08)) % 1;
      const offset = ((i * 17.53 - (a.d % spanD)) + spanD) % spanD;
      const s = a.d + offset - 4;
      const isDark = wrap(s) >= data.tunnel[0] && wrap(s) < data.tunnel[1];

      if (isDark) {
        const x = sin(i * 712.7 + t * 0.75) * 8.4;
        vA.copy(point(s, x, 0.6 + k * 7.2));
        const tCol =
          course === 2
            ? i % 3 === 0
              ? 0xffe052
              : i % 2
                ? 0x00e5ff
                : 0xff2fd6
            : 0xff9b42;
        pushBillboard(i % 2 ? glowMesh : starMesh, camQ, vA, 0.58, 0.58, tCol, t * 2 + i);
        continue;
      }

      if (course === 0) {
        // MAP 0 — SAKURA SKYWAY: brutal swirling multi-depth notched sakura petals + sunlit pollen motes
        const depthBand = i % 3; // 0 = near road, 1 = mid, 2 = sweeping wide canopy
        const gust = sin(t * 1.15 + i * 0.27) * (3.8 + depthBand * 1.6);
        const x = sin(i * 712.7 + t * 0.92) * (9 + depthBand * 4.5) + gust;
        const y = 11.5 - k * 11.2 + sin(t * 2.5 + i) * 0.55;
        vA.copy(point(s, x, Math.max(0.25, y)));
        if (i % 7 === 0) {
          // Warm golden-peach sunlight pollen mote
          const gsz = 0.52 + (i % 3) * 0.22;
          pushBillboard(glowMesh, camQ, vA, gsz, gsz, 0xffe29a);
        } else {
          o.position.copy(vA);
          o.rotation.set(t * 2.4 + i, t * 1.9 + i * 0.9, t * 3.1 + i);
          const sz = (0.34 + (i % 5) * 0.11) * (depthBand === 0 ? 1.18 : 0.92);
          push(petalMesh, sz, sz * 0.78, 1, SAKURA_COLS[i % SAKURA_COLS.length]);
        }
      } else if (course === 1) {
        // MAP 1 — SENJA HEIGHTS: dense warm golden firefly swarms + swirling autumn maple petals
        const x = sin(i * 412.3 + t * 0.62) * 15;
        const y = 0.5 + ((i * 0.37 + t * 0.055) % 1) * 9.8 + sin(t * 3.1 + i) * 0.5;
        vA.copy(point(s, x, y));
        if (i % 3 === 0) {
          // Swirling fiery autumn leaves / petals
          o.position.copy(vA);
          o.rotation.set(t * 2.2 + i, t * 1.7 + i, t * 2.8 + i);
          const lsz = 0.38 + (i % 4) * 0.1;
          push(petalMesh, lsz, lsz * 0.78, 1, AUTUMN_COLS[i % AUTUMN_COLS.length]);
        } else {
          // Glowing golden-amber fireflies (soft additive halo + crisp star core)
          const pulse = 0.55 + 0.45 * sin(t * 5.2 + i * 1.9);
          const gsz = (0.72 + (i % 4) * 0.28) * pulse;
          pushBillboard(glowMesh, camQ, vA, gsz, gsz, i % 3 === 1 ? 0xffb833 : 0xffe885);
          if (i % 2 === 0) {
            pushBillboard(starMesh, camQ, vA, gsz * 0.56, gsz * 0.56, 0xfffbe0, t * 1.2 + i);
          }
        }
      } else if (course === 2) {
        // MAP 2 — NEON NIGHT: brutal slanted multi-depth neon rain sheets + neon bokeh orbs
        const fall = 1 - ((i * 0.413 + t * (1.45 + (i % 4) * 0.18)) % 1);
        const x = sin(i * 521.9) * 16 - (1 - fall) * 2.8;
        const y = 0.3 + fall * 13.8;
        const rCol =
          i % 6 === 0
            ? 0xff2fd6
            : i % 11 === 0
              ? 0xffe052
              : i % 2
                ? 0x00e5ff
                : 0xbefaff;
        if (i % 9 === 0) {
          // Luminous floating neon city mist orb
          vA.copy(point(s, x * 1.1, 1.2 + ((i * 0.29 + t * 0.07) % 1) * 8.5));
          pushBillboard(glowMesh, camQ, vA, 1.15, 1.15, rCol);
        } else {
          // Tapered diagonal neon rain lance (thick & unmistakable!)
          vA.copy(point(s, x, y));
          const len = 1.85 + (i % 4) * 0.75;
          const thick = 0.14 + (i % 3) * 0.05;
          pushBillboard(streakMesh, camQ, vA, len, thick, rCol, PI / 2 - 0.24);
        }
      } else if (course === 3) {
        // MAP 3 — SNOW PEAK: brutal alpine blizzard (fluffy snowflakes + sparkling 6-point ice crystals)
        const fall = 1 - ((i * 0.371 + t * (0.44 + (i % 4) * 0.08)) % 1);
        const wind = sin(t * 1.55) * 3.8 + (1 - fall) * 5.2;
        const x = (((i * 4.31) % 30) - 15) + wind;
        const y = 0.22 + fall * 13.2;
        vA.copy(point(s, x, y));
        const sz = 0.32 + (i % 5) * 0.11;
        if (i % 3 === 0) {
          // Sparkling ice crystal star
          pushBillboard(starMesh, camQ, vA, sz * 1.28, sz * 1.28, i % 6 === 0 ? 0x8ef0ff : 0xffffff, t * 2.4 + i);
        } else {
          // Fluffy soft snow puff
          pushBillboard(puffMesh, camQ, vA, sz * 1.15, sz * 1.15, i % 4 === 0 ? 0xc2ecff : 0xffffff, t + i);
        }
      } else {
        // MAP 4 — FUJI MALAM: glowing warm festival sky-lanterns + glittering starlight & jade spirit motes
        const rise = (i * 0.293 + t * (0.042 + (i % 3) * 0.01)) % 1;
        const side = i % 2 ? 1 : -1;
        const x = side * (8.5 + (i % 8) * 2.8) + sin(t * 0.75 + i) * 1.8;
        const y = 0.9 + rise * 19;
        vA.copy(point(s, x, y));
        if (i % 3 === 0) {
          // Warm glowing festival sky lantern (outer amber halo + bright inner flame)
          const pulse = 0.88 + 0.16 * sin(t * 4.5 + i);
          const lsz = (1.55 + (i % 3) * 0.42) * pulse;
          pushBillboard(glowMesh, camQ, vA, lsz, lsz, i % 6 === 0 ? 0xff8c2b : 0xffcb54);
          pushBillboard(glowMesh, camQ, vA, lsz * 0.45, lsz * 0.58, 0xfff8d6);
        } else if (i % 5 === 0) {
          // Jade-mint aurora spirit spark
          pushBillboard(glowMesh, camQ, vA, 0.88, 0.88, 0x52f2c8);
        } else {
          // Crisp twinkling star / golden dust
          const tw = 0.55 + 0.45 * sin(t * 4.8 + i * 2.3);
          pushBillboard(starMesh, camQ, vA, 0.58 * tw, 0.58 * tw, i % 2 ? 0xfff7cf : 0x9ee0ff, t + i);
        }
      }
    }

    // ---------- 5. Signature Extra 3D Set-Piece Accents per Map ----------
    if (!reduced) {
      if (course === 0) {
        // Sakura Skyway: sweeping curved wind-gust ribbons across the track + shimmering lake sparkles
        const windCnt = ultra ? 18 : 11;
        for (let i = 0; i < windCnt; i++) {
          const u = (t * 0.48 + i * 0.143) % 1;
          const s = a.d + 6 + i * 6.5;
          if (wrap(s) >= data.tunnel[0] && wrap(s) < data.tunnel[1]) continue;
          const wx = -14 + u * 28;
          const wy = 1.6 + (i % 4) * 1.85 + sin(t * 2.6 + i) * 0.65;
          vA.copy(point(s, wx, wy));
          pushBillboard(streakMesh, camQ, vA, 5.6 + (i % 3) * 2.0, 0.3, i % 2 ? 0xa3858e : 0xa86078, 0.14);
        }
        if (p > data.water[0] - 90 && p < data.water[1] + 15) {
          for (let i = 0; i < 28; i++) {
            const ws =
              data.water[0] +
              ((Math.floor(Math.max(0, p - data.water[0]) / 10) * 10 + i * 5.2) %
                (data.water[1] - data.water[0]));
            const glint = Math.max(0, sin(t * 6.5 + i * 2.7));
            if (glint < 0.35) continue;
            vA.copy(point(ws, sin(i * 93.1) * 6.2, 0.22));
            pushBillboard(starMesh, camQ, vA, 0.72 * glint, 0.72 * glint, 0xffffff, t * 2 + i);
            pushBillboard(glowMesh, camQ, vA, 1.0 * glint, 1.0 * glint, 0x9ef8ff);
          }
        }
      } else if (course === 1) {
        // Senja Heights: soft angled volumetric golden sunbeams high off the sides (NO harsh road slabs!),
        // glowing warm halos on every bridge lantern, and soft golden valley mist billowing below the edges
        const rayCnt = ultra ? 8 : 5;
        for (let i = 0; i < rayCnt; i++) {
          const s = a.d + 20 + i * 13;
          if (wrap(s) >= data.tunnel[0] && wrap(s) < data.tunnel[1]) continue;
          // Ethereal soft feathered golden light shaft high in the sky (additive-balanced warm gold)
          vA.copy(point(s, (i % 2 ? 1 : -1) * 17.5, 11.5));
          pushBillboard(streakMesh, camQ, vA, 19, 2.8, i % 2 ? 0x523716 : 0x452b10, -0.58);
          // Billowing warm golden valley mist floating below the bridge
          vB.copy(point(s - 3, (i % 2 ? -1 : 1) * (13.5 + sin(t * 0.7 + i) * 2.4), -1.8 + sin(t + i) * 0.5));
          pushBillboard(puffMesh, camQ, vB, 9.5, 5.2, 0xffc088, sin(t * 0.3 + i) * 0.2);
        }
        // Warm glowing lantern halos on nearby bridge posts
        const firstPost = Math.ceil(a.d / 16) * 16;
        for (let k = 0; k < (ultra ? 7 : 5); k++) {
          const ps = firstPost + k * 16;
          if (wrap(ps) >= data.tunnel[0] && wrap(ps) < data.tunnel[1]) continue;
          const pulse = 0.85 + 0.18 * sin(t * 5 + k);
          for (const side of [-1, 1]) {
            vA.copy(point(ps, side * 8.15, 2.0));
            pushBillboard(glowMesh, camQ, vA, 2.4 * pulse, 2.4 * pulse, 0xffb342);
            pushBillboard(starMesh, camQ, vA, 0.9 * pulse, 0.9 * pulse, 0xfff5c0, t + k);
          }
        }
      } else if (course === 2) {
        // Neon Night: wet asphalt rain splash rings + bouncing cyan/magenta sparks + crackling Torii arcs
        const splashCnt = ultra ? 22 : 12;
        for (let i = 0; i < splashCnt; i++) {
          const u = (t * 2.6 + i * 0.193) % 1;
          const ss = a.d + 4 + ((i * 7.7) % 62);
          if (wrap(ss) >= data.tunnel[0] && wrap(ss) < data.tunnel[1]) continue;
          const sx = sin(i * 67.3 + Math.floor(t * 2.6 + i * 0.193) * 19.1) * 6.8;
          const sCol = i % 3 === 0 ? 0xff2fd6 : 0x00e5ff;
          if (i < 12) circle(ss, sx, 0.08, 0.16 + u * 0.85, sCol);
          vA.copy(point(ss, sx, 0.15 + sin(u * PI) * 0.65));
          pushBillboard(starMesh, camQ, vA, 0.42 * (1 - u * 0.5), 0.42 * (1 - u * 0.5), sCol, t * 4);
        }
        // Electric sparks & glow on Neon Torii gates
        for (const gs of NEON_GATES) {
          const ahead = wrap(gs - a.d);
          if (ahead > 92 && ahead < data.length - 8) continue;
          for (let i = 0; i < (ultra ? 16 : 10); i++) {
            const side = i % 2 ? 1 : -1;
            if (sin(t * 24 + i * 7.3 + gs) < -0.1) continue;
            vA.copy(
              point(
                gs + sin(t * 31 + i) * 0.45,
                side * (6.7 + sin(t * 19 + i) * 0.75),
                2.0 + ((i * 0.73 + t * 2.6) % 5.3),
              ),
            );
            const eCol = i % 3 === 0 ? 0xffe052 : i % 2 ? 0x00e5ff : 0xff2fd6;
            pushBillboard(starMesh, camQ, vA, 0.78, 0.78, eCol, t * 12 + i);
            pushBillboard(glowMesh, camQ, vA, 1.3, 1.3, eCol);
          }
        }
        // Glowing halos on roadside neon billboards
        for (let s = 120; s < data.length - 80; s += 160) {
          const ahead = wrap(s - a.d);
          if (ahead > 95) continue;
          if (sin(t * 22 + s * 0.17) * cos(t * 7.3 + s) < -0.35) continue;
          const side = (s / 160) % 2 === 0 ? 1 : -1;
          vA.copy(point(s, side * 15.2, 6.8));
          pushBillboard(glowMesh, camQ, vA, 5.2, 6.4, side > 0 ? 0x00e5ff : 0xff2fd6);
        }
      } else if (course === 3) {
        // Snow Peak: sweeping snow-drift wind ribbons + sparkling prism crystal glints along track
        const driftCnt = ultra ? 16 : 9;
        for (let i = 0; i < driftCnt; i++) {
          const u = (t * 0.65 + i * 0.157) % 1;
          const s = a.d + 5 + i * 6.8;
          if (wrap(s) >= data.tunnel[0] && wrap(s) < data.tunnel[1]) continue;
          vA.copy(point(s, -16 + u * 32, 0.8 + (i % 4) * 1.4));
          pushBillboard(streakMesh, camQ, vA, 7.5 + (i % 3) * 2.2, 0.46, i % 2 ? 0xffffff : 0xade8ff, 0.22);
        }
        for (let i = 0; i < (ultra ? 26 : 16); i++) {
          const s = a.d + 6 + ((i * 9.7) % 78);
          const x = ((i * 5.3) % 16) - 8;
          const glint = Math.max(0, sin(t * 5.5 + i * 2.3));
          if (glint < 0.35) continue;
          vA.copy(point(s, x, 0.25 + (i % 4) * 0.95));
          pushBillboard(starMesh, camQ, vA, 0.78 * glint, 0.78 * glint, i % 2 ? 0xffffff : 0x8fe8ff, t * 2.5 + i);
          pushBillboard(glowMesh, camQ, vA, 1.05 * glint, 1.05 * glint, 0x8fe8ff);
        }
      } else if (course === 4) {
        // Fuji Malam: sweeping jade-mint aurora curtains + frequent shooting stars + moon lake glints
        const aurCnt = ultra ? 14 : 8;
        for (let i = 0; i < aurCnt; i++) {
          const s = a.d + 30 + i * 10;
          if (wrap(s) >= data.tunnel[0] && wrap(s) < data.tunnel[1]) continue;
          const sway = sin(t * 0.75 + i * 0.8) * 7.5;
          vA.copy(point(s, sway + (i - aurCnt * 0.5) * 4.8, 20 + sin(t * 0.55 + i) * 3.2));
          pushBillboard(
            streakMesh,
            camQ,
            vA,
            24,
            4.8,
            i % 3 === 0 ? 0x168062 : i % 2 ? 0x1d7d7a : 0x266c75,
            0.16 * sin(t * 0.4 + i),
          );
        }
        // Multiple dramatic shooting stars streaking across the starry sky
        for (let m = 0; m < 2; m++) {
          const mCycle = (t * 0.38 + m * 0.53) % 1;
          if (mCycle < 0.42) {
            const u = mCycle / 0.42;
            const ms = a.d + 54 + m * 22;
            const mx = (m ? 20 - u * 38 : -20 + u * 38);
            const my = 24 - u * 9;
            vA.copy(point(ms, mx, my));
            pushBillboard(streakMesh, camQ, vA, 9.5, 0.48, 0xfff8d6, m ? 0.32 : -0.32);
            pushBillboard(glowMesh, camQ, vA, 1.8, 1.8, 0xffe89e);
            pushBillboard(starMesh, camQ, vA, 1.35, 1.35, 0xffffff, t * 4);
          }
        }
        // Shimmering moonlight reflections on Fuji lake
        if (p > data.water[0] - 90 && p < data.water[1] + 15) {
          for (let i = 0; i < 22; i++) {
            const ws =
              data.water[0] +
              ((Math.floor(Math.max(0, p - data.water[0]) / 10) * 10 + i * 6.5) %
                (data.water[1] - data.water[0]));
            const glint = 0.45 + 0.55 * sin(t * 4.5 + i * 1.8);
            vA.copy(point(ws, sin(i * 17.3 + t) * 2.8, 0.18));
            pushBillboard(glowMesh, camQ, vA, 2.2 * glint, 0.65, 0xfff3be);
            pushBillboard(starMesh, camQ, vA, 0.65 * glint, 0.65 * glint, 0xffffff, t + i);
          }
        }
      }
    }

    // ---------- 6. Finish / Champion Celebration Confetti Storm & Multi-Shell 3D Fireworks ----------
    if (state === "finish") {
      const confCnt = Math.round(110 * scale);
      for (let i = 0; i < confCnt; i++) {
        const drop = (i * 0.193 + t * 0.45) % 1;
        const cx = a.x + sin(i * 41.3 + t * 1.6) * 10.5;
        const cy = 10.5 - drop * 10.1;
        put(o, a.d + 4 + cos(i * 19.7) * 8, cx, Math.max(0.2, cy));
        o.rotation.set(t * 4.2 + i, t * 3.1 + i * 2, t * 5.2 + i);
        push(petalMesh, 0.46, 0.3, 1, CONFETTI_COLS[i % CONFETTI_COLS.length]);
      }
      // Twin aerial fireworks exploding above finish line
      for (let fw = 0; fw < 2; fw++) {
        const fwPhase = (t * 0.85 + fw * 0.47) % 1;
        const fwIdx = Math.floor(t * 0.85 + fw * 0.47) + fw * 3;
        const fx = ((fwIdx % 3) - 1) * 7.2;
        const fy = 7.2 + (fwIdx % 2) * 2.8;
        const fwCol = CONFETTI_COLS[fwIdx % CONFETTI_COLS.length];
        circle(a.d + 16 + fw * 6, fx, fy, 0.5 + fwPhase * 5.5, fwCol, 0.15);
        const burst = Math.round(24 * scale);
        for (let i = 0; i < burst; i++) {
          const ang = (i / Math.max(1, burst)) * PI * 2;
          const r = fwPhase * 5.6;
          vA.copy(point(a.d + 16 + fw * 6 + sin(i * 3.1) * r * 0.3, fx + cos(ang) * r, fy + sin(ang) * r - fwPhase * fwPhase * 2.0));
          const fade = 1 - fwPhase * 0.65;
          pushBillboard(glowMesh, camQ, vA, 1.05 * fade, 1.05 * fade, i % 2 ? fwCol : 0xfff8d6);
          pushBillboard(starMesh, camQ, vA, 0.65 * fade, 0.65 * fade, 0xffffff, t * 4 + i);
        }
      }
    }

    let activeCount = 0;
    for (const m of allMeshes) {
      activeCount += m.count;
      if (m.count > 0) {
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, m.count * 16);
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) {
          m.instanceColor.clearUpdateRanges();
          m.instanceColor.addUpdateRange(0, m.count * 3);
          m.instanceColor.needsUpdate = true;
        }
      }
    }
    return activeCount;
  };
}
