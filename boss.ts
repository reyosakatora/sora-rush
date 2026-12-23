// Boss Naga ("RYUJIN"): simulasi serangan (semburan api & sabetan ekor),
// nyawa boss, dan model 3D naga raksasa prosedural di atas lintasan.
import * as T from "three";

export type BossAttack =
  | { kind: "none" }
  | {
      kind: "fire";
      lane: number;
      warning: number;
      active: number;
      fireD: number;
      hitDone: boolean;
    }
  | {
      kind: "tail";
      side: -1 | 1;
      warning: number;
      active: number;
      hitDone: boolean;
    };

export const boss = {
  active: false,
  hp: 500,
  maxHp: 500,
  phase: 1,
  d: 36,
  x: 0,
  t: 0,
  hitFlash: 0,
  defeated: false,
  defeatTimer: 0,
  cooldown: 3.2,
  attack: { kind: "none" } as BossAttack,
  damageDealt: 0,
  rocketsHit: 0,
  warningText: "",
  authoritativeRemote: false, // true jika guest mabar terima HP dari server
};

export function resetBoss(active: boolean, maxHp = 500, remoteAuth = false) {
  boss.active = active;
  boss.maxHp = maxHp;
  boss.hp = maxHp;
  boss.phase = 1;
  boss.d = 36;
  boss.x = 0;
  boss.t = 0;
  boss.hitFlash = 0;
  boss.defeated = false;
  boss.defeatTimer = 0;
  boss.cooldown = 3.0;
  boss.attack = { kind: "none" };
  boss.damageDealt = 0;
  boss.rocketsHit = 0;
  boss.warningText = "";
  boss.authoritativeRemote = remoteAuth;
}

export function applyBossDamage(dmg: number, localCredit = true) {
  if (!boss.active || boss.defeated) return false;
  boss.hp = Math.max(0, boss.hp - Math.max(0, dmg));
  boss.hitFlash = 1;
  if (localCredit) {
    boss.damageDealt += dmg;
    boss.rocketsHit += 1;
  }
  boss.phase = boss.hp <= boss.maxHp * 0.5 ? 2 : 1;
  if (boss.hp <= 0) {
    boss.defeated = true;
    boss.defeatTimer = 1.45;
    boss.attack = { kind: "none" };
    boss.warningText = "";
    return true; // baru kalah
  }
  return false;
}

export function syncBossFromServer(hp: number, maxHp: number, defeated: boolean) {
  if (!boss.active) return;
  const prevHp = boss.hp;
  boss.maxHp = Math.max(100, maxHp);
  boss.hp = Math.max(0, Math.min(boss.maxHp, hp));
  boss.phase = boss.hp <= boss.maxHp * 0.5 ? 2 : 1;
  if (boss.hp < prevHp) boss.hitFlash = 1;
  if (defeated && !boss.defeated) {
    boss.defeated = true;
    boss.defeatTimer = 1.3;
    boss.attack = { kind: "none" };
    boss.warningText = "";
  }
}

type BossTarget = {
  d: number;
  x: number;
  dx: number;
  v: number;
  air: number;
  shield: number;
  slow: number;
  turbo: number;
  drift: number;
  driftTurn: number;
  slip: number;
  impact: number;
  immune: number;
  finished: number;
};

export function stepBoss(
  dt: number,
  player: BossTarget,
  leadD: number,
  onEvent: (kind: "roar" | "fire" | "tail" | "block" | "defeat") => void,
) {
  if (!boss.active) return;
  boss.t += dt;
  boss.hitFlash = Math.max(0, boss.hitFlash - dt * 3.4);

  if (boss.defeated) {
    boss.defeatTimer = Math.max(0, boss.defeatTimer - dt);
    boss.d += 14 * dt;
    return;
  }

  // Naga melayang di depan pemain terdepan agar selalu terlihat megah & bisa ditembak roket.
  const baseLead = Math.max(player.d, leadD);
  const desiredD = baseLead + (boss.phase === 2 ? 24 : 28) + Math.sin(boss.t * 1.4) * 3.5;
  boss.d += (desiredD - boss.d) * Math.min(1, dt * 6);
  const targetX =
    boss.attack.kind === "fire"
      ? boss.attack.lane
      : boss.attack.kind === "tail"
        ? boss.attack.side * 2.2
        : Math.sin(boss.t * (boss.phase === 2 ? 1.55 : 0.95)) * 3.8;
  boss.x += (targetX - boss.x) * Math.min(1, dt * 4.5);

  const atk = boss.attack;
  if (atk.kind === "none") {
    boss.warningText = "";
    boss.cooldown -= dt;
    if (boss.cooldown <= 0 && !player.finished) {
      // Bergantian semburan api dan sabetan ekor.
      const chooseFire = Math.random() < 0.56;
      if (chooseFire) {
        const lanes = [-3.1, 0, 3.1];
        let bestLane = 0;
        let bestDist = Infinity;
        for (const l of lanes) {
          const dd = Math.abs(player.x - l);
          if (dd < bestDist) {
            bestDist = dd;
            bestLane = l;
          }
        }
        boss.attack = {
          kind: "fire",
          lane: bestLane,
          warning: boss.phase === 2 ? 0.95 : 1.18,
          active: 0.95,
          fireD: boss.d - 3,
          hitDone: false,
        };
      } else {
        const side: -1 | 1 = player.x >= 0 ? 1 : -1;
        boss.attack = {
          kind: "tail",
          side,
          warning: boss.phase === 2 ? 1.0 : 1.25,
          active: 0.65,
          hitDone: false,
        };
      }
      onEvent("roar");
    }
    return;
  }

  if (atk.kind === "fire") {
    if (atk.warning > 0) {
      atk.warning = Math.max(0, atk.warning - dt);
      atk.fireD = boss.d - 3;
      const steerDir = atk.lane > 1 ? "GESER KIRI!" : atk.lane < -1 ? "GESER KANAN!" : "HINDARI TENGAH!";
      boss.warningText = "API NAGA • " + steerDir;
    } else if (atk.active > 0) {
      atk.active = Math.max(0, atk.active - dt);
      boss.warningText = "SEMBURAN API NAGA!";
      // Bola api meluncur cepat mundur menyapu jalur ke arah pembalap.
      atk.fireD -= (boss.phase === 2 ? 46 : 38) * dt;
      if (
        !atk.hitDone &&
        !player.finished &&
        Math.abs(atk.fireD - player.d) < 4.5 &&
        Math.abs(player.x - atk.lane) < 2.2 &&
        player.air < 1.6
      ) {
        atk.hitDone = true;
        if (player.shield > 0) {
          player.impact = Math.max(player.impact, 0.35);
          onEvent("block");
        } else if (player.immune <= 0) {
          player.v *= 0.56;
          player.turbo = player.drift = player.driftTurn = player.slip = 0;
          player.slow = Math.max(player.slow, 1.55);
          player.impact = 1;
          player.immune = 1.6;
          player.dx = (Math.sign(player.x - atk.lane) || 1) * 5.2;
          onEvent("fire");
        }
      }
    } else {
      boss.attack = { kind: "none" };
      boss.warningText = "";
      boss.cooldown = boss.phase === 2 ? 2.15 : 3.25;
    }
    return;
  }

  if (atk.kind === "tail") {
    if (atk.warning > 0) {
      atk.warning = Math.max(0, atk.warning - dt);
      boss.warningText =
        atk.side > 0 ? "EKOR NAGA KANAN • GESER KIRI!" : "EKOR NAGA KIRI • GESER KANAN!";
    } else if (atk.active > 0) {
      atk.active = Math.max(0, atk.active - dt);
      boss.warningText = "SABETAN EKOR NAGA!";
      if (
        !atk.hitDone &&
        !player.finished &&
        atk.active < 0.45 &&
        player.x * atk.side > -0.65 &&
        player.air < 1.2
      ) {
        atk.hitDone = true;
        if (player.shield > 0) {
          player.impact = Math.max(player.impact, 0.35);
          onEvent("block");
        } else if (player.immune <= 0) {
          player.v *= 0.52;
          player.turbo = player.drift = player.driftTurn = player.slip = 0;
          player.slow = Math.max(player.slow, 1.35);
          player.impact = 1;
          player.immune = 1.6;
          player.dx = -atk.side * 9.5;
          onEvent("tail");
        }
      }
    } else {
      boss.attack = { kind: "none" };
      boss.warningText = "";
      boss.cooldown = boss.phase === 2 ? 2.2 : 3.35;
    }
  }
}

// ---------- Model 3D Boss Naga Prosedural ----------
type Put = <U extends T.Object3D>(o: U, s: number, x?: number, y?: number) => U;

export function createBossArt(scene: T.Scene, put: Put) {
  const root = new T.Group();
  root.visible = false;
  scene.add(root);

  const scaleMat = new T.MeshToonMaterial({ color: 0xd92323 });
  const bellyMat = new T.MeshToonMaterial({ color: 0xffcb47 });
  const darkMat = new T.MeshToonMaterial({ color: 0x11213e });
  const hornMat = new T.MeshToonMaterial({ color: 0xffe47a });
  const eyeMat = new T.MeshBasicMaterial({ color: 0xfff7a0 });
  const wingMat = new T.MeshToonMaterial({ color: 0xf6372b, side: T.DoubleSide });
  const fireMat = new T.MeshBasicMaterial({ color: 0xff7b1a });
  const fireCoreMat = new T.MeshBasicMaterial({ color: 0xffe875 });

  // Kepala naga
  const headGroup = new T.Group();
  const skull = new T.Mesh(new T.BoxGeometry(2.5, 1.7, 3.0), scaleMat);
  const snout = new T.Mesh(new T.BoxGeometry(1.75, 1.05, 2.2), scaleMat);
  snout.position.set(0, 0.15, -2.1);
  const jaw = new T.Mesh(new T.BoxGeometry(1.5, 0.55, 2.0), bellyMat);
  jaw.position.set(0, -0.62, -1.85);
  headGroup.add(skull, snout, jaw);

  for (const side of [-1, 1]) {
    // Mata menyala
    const eye = new T.Mesh(new T.BoxGeometry(0.45, 0.36, 0.35), eyeMat);
    eye.position.set(side * 1.12, 0.36, -1.0);
    // Tanduk emas panjang
    const horn = new T.Mesh(new T.ConeGeometry(0.32, 2.6, 8), hornMat);
    horn.position.set(side * 0.95, 1.45, 0.9);
    horn.rotation.set(-0.65, 0, -side * 0.32);
    // Kumis naga timur
    const whisker = new T.Mesh(new T.CylinderGeometry(0.08, 0.04, 2.8, 6), hornMat);
    whisker.position.set(side * 1.45, -0.1, -2.55);
    whisker.rotation.set(0.3, 0, side * 1.18);
    // Taring
    const fang = new T.Mesh(new T.ConeGeometry(0.14, 0.5, 6), new T.MeshBasicMaterial({ color: 0xfff6da }));
    fang.position.set(side * 0.58, -0.45, -2.75);
    fang.rotation.x = Math.PI;
    headGroup.add(eye, horn, whisker, fang);
  }
  // Surai emas di belakang kepala
  for (let i = -2; i <= 2; i++) {
    const spike = new T.Mesh(new T.ConeGeometry(0.36, 1.45, 6), hornMat);
    spike.position.set(i * 0.52, 0.95 - Math.abs(i) * 0.15, 1.4);
    spike.rotation.x = -0.7;
    headGroup.add(spike);
  }
  root.add(headGroup);

  // Segmen tubuh berliku + duri punggung
  const segments: T.Group[] = [];
  const segCount = 9;
  for (let i = 0; i < segCount; i++) {
    const sg = new T.Group();
    const r = 1.42 * (1 - i * 0.085);
    const body = new T.Mesh(new T.SphereGeometry(r, 12, 10), scaleMat);
    body.scale.set(1.05, 0.92, 1.4);
    const belly = new T.Mesh(new T.SphereGeometry(r * 0.84, 10, 8), bellyMat);
    belly.position.y = -r * 0.34;
    belly.scale.set(0.9, 0.65, 1.3);
    const spine = new T.Mesh(new T.ConeGeometry(r * 0.28, r * 1.1, 6), i % 2 ? hornMat : darkMat);
    spine.position.y = r * 1.05;
    spine.rotation.x = -0.35;
    sg.add(body, belly, spine);
    if (i === segCount - 1) {
      // Ujung ekor berduri besar
      const tailBlade = new T.Mesh(new T.ConeGeometry(1.15, 3.2, 5), hornMat);
      tailBlade.rotation.x = Math.PI / 2;
      tailBlade.position.z = 1.9;
      sg.add(tailBlade);
    }
    root.add(sg);
    segments.push(sg);
  }

  // Sayap naga raksasa
  const wings: T.Group[] = [];
  for (const side of [-1, 1]) {
    const wg = new T.Group();
    const arm = new T.Mesh(new T.BoxGeometry(4.4, 0.34, 0.42), darkMat);
    arm.position.set(side * 2.2, 0, 0);
    const membrane = new T.Mesh(new T.PlaneGeometry(4.8, 3.3), wingMat);
    membrane.position.set(side * 2.5, -0.25, 1.25);
    membrane.rotation.x = -Math.PI / 2 + 0.16;
    const tip = new T.Mesh(new T.ConeGeometry(0.42, 2.2, 5), hornMat);
    tip.position.set(side * 4.7, 0.15, 0.5);
    tip.rotation.z = -side * Math.PI * 0.48;
    wg.add(arm, membrane, tip);
    wg.position.set(side * 1.15, 0.65, 2.4);
    root.add(wg);
    wings.push(wg);
  }

  // Bola api semburan naga
  const fireball = new T.Group();
  const fbOuter = new T.Mesh(new T.SphereGeometry(1.55, 14, 10), fireMat);
  const fbCore = new T.Mesh(new T.SphereGeometry(0.95, 12, 8), fireCoreMat);
  const fbTrail = new T.Mesh(new T.ConeGeometry(1.35, 4.6, 10).rotateX(-Math.PI / 2), fireMat);
  fbTrail.position.z = -2.4;
  fireball.add(fbOuter, fbCore, fbTrail);
  fireball.visible = false;
  scene.add(fireball);

  // Strip peringatan di permukaan lintasan untuk semburan api & sabetan ekor
  const warnGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const warnMat = new T.MeshBasicMaterial({
    color: 0xff3b22,
    transparent: true,
    opacity: 0.52,
    side: T.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const warnStrip = new T.Mesh(warnGeo, warnMat);
  warnStrip.visible = false;
  scene.add(warnStrip);

  return function drawBoss(t: number, playerD: number) {
    if (!boss.active) {
      root.visible = false;
      fireball.visible = false;
      warnStrip.visible = false;
      return;
    }
    root.visible = true;
    const rage = boss.phase === 2;
    if (boss.hitFlash > 0.1) {
      scaleMat.color.setHex(0xffffff);
    } else {
      scaleMat.color.setHex(rage ? 0xff381c : 0xd92323);
    }
    wingMat.color.setHex(rage ? 0xff621a : 0xf6372b);

    const defeatLift = boss.defeated ? (1.45 - boss.defeatTimer) * 7 : 0;
    const hoverY = 4.2 + Math.sin(t * 2.6) * 0.65 + defeatLift;
    put(root, boss.d, boss.x, hoverY);
    // Menghadap balik ke arah pemain atau melesat searah lintasan dengan kepala menoleh
    root.rotateY(Math.PI);
    if (boss.defeated) {
      root.rotateZ((1.45 - boss.defeatTimer) * 5.2);
      const shrink = Math.max(0.05, boss.defeatTimer / 1.45);
      root.scale.setScalar(shrink);
    } else {
      root.scale.setScalar(1);
    }

    // Animasi rahang terbuka saat sembur api
    const atk = boss.attack;
    const mouthOpen = atk.kind === "fire" ? 0.42 + Math.sin(t * 22) * 0.08 : 0.06 + Math.sin(t * 3) * 0.04;
    jaw.rotation.x = mouthOpen;
    headGroup.rotation.y = Math.sin(t * 2.1) * 0.22;

    // Animasi sayap mengepak
    const flap = Math.sin(t * (rage ? 7.8 : 5.4)) * 0.55;
    wings[0].rotation.z = flap;
    wings[1].rotation.z = -flap;

    // Segmen tubuh meliuk + ekor menyapu lebar saat sabetan ekor!
    const tailSweep =
      atk.kind === "tail" && atk.warning <= 0
        ? atk.side * Math.sin((1 - atk.active / 0.65) * Math.PI) * 5.8
        : 0;
    for (let i = 0; i < segments.length; i++) {
      const sg = segments[i];
      const wave = Math.sin(t * (rage ? 7.2 : 4.8) - i * 0.68) * (0.55 + i * 0.16);
      const sweepFactor = Math.max(0, (i - 3) / (segments.length - 4));
      sg.position.set(
        wave + tailSweep * sweepFactor,
        Math.cos(t * 3.5 - i * 0.55) * 0.42 - sweepFactor * (atk.kind === "tail" && atk.warning <= 0 ? 2.6 : 0),
        2.3 + i * 1.95,
      );
      sg.rotation.y = Math.cos(t * 4.8 - i * 0.68) * 0.22;
    }

    // Bola api & zona peringatan
    if (atk.kind === "fire" && !boss.defeated) {
      if (atk.warning > 0) {
        fireball.visible = false;
        warnStrip.visible = true;
        put(warnStrip, playerD + 14, atk.lane, 0.12);
        warnStrip.scale.set(4.1, 1, 28);
        warnMat.color.setHex(0xff5a1f);
        warnMat.opacity = 0.35 + 0.25 * Math.sin(t * 26);
      } else {
        warnStrip.visible = false;
        fireball.visible = true;
        put(fireball, atk.fireD, atk.lane, 1.35 + Math.sin(t * 18) * 0.18);
        fireball.scale.setScalar(1.0 + 0.16 * Math.sin(t * 24));
      }
    } else if (atk.kind === "tail" && !boss.defeated) {
      fireball.visible = false;
      warnStrip.visible = true;
      put(warnStrip, playerD + 12, atk.side * 3.6, 0.12);
      warnStrip.scale.set(7.6, 1, 24);
      warnMat.color.setHex(atk.warning > 0 ? 0xffb824 : 0xf62828);
      warnMat.opacity = atk.warning > 0 ? 0.32 + 0.24 * Math.sin(t * 24) : 0.62;
    } else {
      fireball.visible = false;
      warnStrip.visible = false;
    }
  };
}
