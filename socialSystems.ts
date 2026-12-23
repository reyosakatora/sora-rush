// Sistem lengkap Social Island: Distrik & Teleport, Cuaca & Siang/Malam, 4 Mini Game, dan 4 Island Event.
import { addCoins } from "./progression";
import { cue } from "./audio";

export type SocialDistrictId =
  | "plaza"
  | "pantai"
  | "pasar"
  | "taman"
  | "pohon"
  | "stage";

export type SocialDistrict = {
  id: SocialDistrictId;
  key: string; // Keyboard shortcut '1'..'6'
  name: string;
  shortName: string;
  color: string;
  x: number;
  z: number;
  // Titik mendarat teleport (menghadap langsung ke landmark distrik!)
  tx: number;
  tz: number;
  ty: number;
  yaw: number;
  // Posisi Teleport Pad fisik di distrik
  padX: number;
  padZ: number;
};

export const SOCIAL_DISTRICTS: readonly SocialDistrict[] = [
  {
    id: "plaza",
    key: "1",
    name: "PLAZA TENGAH",
    shortName: "PLAZA",
    color: "#ffcb54",
    x: 0,
    z: 0,
    tx: 0,
    tz: 12,
    ty: 0,
    yaw: 0,
    padX: 0,
    padZ: 5.8,
  },
  {
    id: "pantai",
    key: "2",
    name: "PANTAI KOI",
    shortName: "PANTAI",
    color: "#21e6e3",
    x: -38,
    z: 34,
    tx: -29.5,
    tz: 26.5,
    ty: 0,
    yaw: 2.32,
    padX: -27,
    padZ: 23.5,
  },
  {
    id: "pasar",
    key: "3",
    name: "PASAR SAKURA",
    shortName: "PASAR",
    color: "#ff7bac",
    x: 45,
    z: 2,
    tx: 32,
    tz: 2,
    ty: 0,
    yaw: -Math.PI * 0.5,
    padX: 30,
    padZ: 6,
  },
  {
    id: "taman",
    key: "4",
    name: "TAMAN BUNGA",
    shortName: "TAMAN",
    color: "#46dc82",
    x: -38,
    z: -32,
    tx: -28.5,
    tz: -24.5,
    ty: 0,
    yaw: 0.78,
    padX: -25,
    padZ: -19,
  },
  {
    id: "pohon",
    key: "5",
    name: "RUMAH POHON",
    shortName: "POHON",
    color: "#ff9b27",
    x: 38,
    z: -36,
    tx: 26.5,
    tz: -24.5,
    ty: 0,
    yaw: -0.78,
    padX: 25.5,
    padZ: -27,
  },
  {
    id: "stage",
    key: "6",
    name: "PANGGUNG EMOT",
    shortName: "PANGGUNG",
    color: "#f6372b",
    x: 0,
    z: -21,
    tx: 0,
    tz: -12,
    ty: 0,
    yaw: 0,
    padX: -7.5,
    padZ: -16,
  },
];

// ---------- 1. CUACA & SIKLUS SIANG / SENJA / MALAM ----------
export type TimeMode = "auto" | "siang" | "senja" | "malam";
export type WeatherMode = "cerah" | "hujan";

const ENV_KEY = "soraSocialEnv";

export const socialEnv = {
  timeMode: "auto" as TimeMode,
  weather: "cerah" as WeatherMode,
  // phase 0..1: 0.0-0.42 siang, 0.42-0.62 senja, 0.62-0.92 malam, 0.92-1.0 fajar->siang
  autoPhase: 0.14,
  phase: 0.14,
  dayWeight: 1,
  duskWeight: 0,
  nightWeight: 0,
  rainLevel: 0,
};

try {
  const raw = localStorage.getItem(ENV_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as { timeMode?: TimeMode; weather?: WeatherMode };
    if (parsed.timeMode && ["auto", "siang", "senja", "malam"].includes(parsed.timeMode)) {
      socialEnv.timeMode = parsed.timeMode;
    }
    if (parsed.weather && ["cerah", "hujan"].includes(parsed.weather)) {
      socialEnv.weather = parsed.weather;
    }
  }
} catch {}

function saveEnv() {
  try {
    localStorage.setItem(
      ENV_KEY,
      JSON.stringify({ timeMode: socialEnv.timeMode, weather: socialEnv.weather }),
    );
  } catch {}
}

export function cycleTimeMode(): TimeMode {
  const order: TimeMode[] = ["auto", "siang", "senja", "malam"];
  const idx = order.indexOf(socialEnv.timeMode);
  socialEnv.timeMode = order[(idx + 1) % order.length];
  saveEnv();
  stepSocialEnv(0.016);
  return socialEnv.timeMode;
}

export function setTimeMode(m: TimeMode) {
  socialEnv.timeMode = m;
  saveEnv();
  stepSocialEnv(0.016);
}

export function toggleWeatherMode(): WeatherMode {
  socialEnv.weather = socialEnv.weather === "cerah" ? "hujan" : "cerah";
  saveEnv();
  stepSocialEnv(0.016);
  return socialEnv.weather;
}

export function setWeatherMode(w: WeatherMode) {
  socialEnv.weather = w;
  saveEnv();
  stepSocialEnv(0.016);
}

export function stepSocialEnv(dt: number) {
  // Siklus otomatis penuh tiap 180 detik (3 menit) supaya perubahan terasa pelan & alami
  socialEnv.autoPhase = (socialEnv.autoPhase + dt / 180) % 1;
  const targetPhase =
    socialEnv.timeMode === "siang"
      ? 0.16
      : socialEnv.timeMode === "senja"
        ? 0.52
        : socialEnv.timeMode === "malam"
          ? 0.78
          : socialEnv.autoPhase;

  if (socialEnv.timeMode === "auto") {
    socialEnv.phase = socialEnv.autoPhase;
  } else {
    // Transisi mulus menuju mode manual
    let diff = targetPhase - socialEnv.phase;
    if (diff > 0.5) diff -= 1;
    if (diff < -0.5) diff += 1;
    socialEnv.phase = (socialEnv.phase + diff * Math.min(1, dt * 6.5) + 1) % 1;
    if (Math.abs(diff) < 0.008) socialEnv.phase = targetPhase;
  }

  const p = socialEnv.phase;
  let day = 0,
    dusk = 0,
    night = 0;
  if (p < 0.36) {
    day = 1;
  } else if (p < 0.52) {
    const u = (p - 0.36) / 0.16;
    day = 1 - u;
    dusk = u;
  } else if (p < 0.66) {
    const u = (p - 0.52) / 0.14;
    dusk = 1 - u;
    night = u;
  } else if (p < 0.88) {
    night = 1;
  } else {
    const u = (p - 0.88) / 0.12;
    night = 1 - u;
    day = u;
  }
  socialEnv.dayWeight = day;
  socialEnv.duskWeight = dusk;
  socialEnv.nightWeight = night;

  const targetRain = socialEnv.weather === "hujan" ? 1 : 0;
  socialEnv.rainLevel += (targetRain - socialEnv.rainLevel) * Math.min(1, dt * 4.5);
}

export function timeModeLabel(): string {
  if (socialEnv.timeMode === "auto") {
    return socialEnv.nightWeight > 0.5
      ? "AUTO•MALAM"
      : socialEnv.duskWeight > 0.45
        ? "AUTO•SENJA"
        : "AUTO•SIANG";
  }
  return socialEnv.timeMode.toUpperCase();
}

// ---------- 2. TRAMPOLIN & 4 MINI GAME SOCIAL ISLAND ----------
export type MiniGameId = "" | "koin" | "pancing" | "ring" | "sprint";

export type TrampolinePad = { x: number; z: number; r: number; power: number };
export const SOCIAL_TRAMPOLINES: readonly TrampolinePad[] = [
  { x: -46, z: -23, r: 2.8, power: 15.6 }, // Trampolin Taman Bunga
  { x: -24, z: 37, r: 2.8, power: 15.6 },  // Trampolin Pantai Koi
  { x: 14, z: -28, r: 2.6, power: 14.8 },  // Trampolin Bukit Utara (arah Rumah Pohon)
];

export type CoinHuntItem = { x: number; y: number; z: number; collected: boolean };
export type JumpRingItem = { x: number; y: number; z: number; passed: boolean };
export type SprintGate = { x: number; z: number; name: string };

const KOIN_SPOTS: [number, number, number][] = [
  [0, 1.0, -6],        // Plaza utara
  [-13, 1.0, 8],       // Jalan Area Foto
  [-31, 1.0, 32],      // Pantai Koi pasir
  [-44, 1.3, 40],      // Pantai Koi dermaga
  [38, 1.0, 2],        // Pasar Sakura lorong
  [48, 1.0, -5],       // Pasar Sakura utara
  [46, 1.0, 10],       // Pasar Sakura selatan
  [-32, 1.0, -28],     // Taman Bunga pintu
  [-42, 1.0, -37],     // Taman Bunga labirin
  [33, 2.2, -26.5],    // Rumah Pohon ramp naik
  [43, 4.8, -36],      // Rumah Pohon Lantai 1
  [38, 8.4, -31],      // Rumah Pohon Balkon Lantai 2
];

const RING_SPOTS: [number, number, number][] = [
  [-46, 5.2, -23],     // Atas trampolin Taman
  [-41, 6.2, -26],     // Lompat ke arah air mancur
  [-24, 5.2, 37],      // Atas trampolin Pantai
  [-29, 6.0, 34],      // Arah pasir pantai
  [14, 5.0, -28],      // Atas trampolin Bukit Utara
  [0, 3.2, -21],       // Atas Panggung Emot
  [35, 5.5, -42],      // Sekitar Rumah Pohon L1
  [36, 9.2, -31],      // Atas Balkon Rumah Pohon
];

export const SPRINT_GATES: readonly SprintGate[] = [
  { x: 0, z: 4, name: "PLAZA" },
  { x: -31, z: 30, name: "PANTAI KOI" },
  { x: -30, z: -25, name: "TAMAN BUNGA" },
  { x: 0, z: -18, name: "PANGGUNG" },
  { x: 26, z: -26, name: "RUMAH POHON" },
  { x: 38, z: 2, name: "PASAR SAKURA" },
  { x: 0, z: 10, name: "FINIS PLAZA" },
];

const SPRINT_BEST_KEY = "soraIslandSprintBest";
let sprintBest = 0;
try {
  const sb = Number(localStorage.getItem(SPRINT_BEST_KEY));
  if (Number.isFinite(sb) && sb > 0) sprintBest = sb;
} catch {}

export type MiniGameState = {
  active: MiniGameId;
  score: number;
  goal: number;
  timer: number;
  coinsEarned: number;
  banner: string;
  // Koin Hunt
  huntCoins: CoinHuntItem[];
  respawnTimer: number;
  // Pancing Koi
  fishPhase: number;       // 0..1 cursor
  fishDir: number;
  fishTargetStart: number; // sweet spot start
  fishTargetWidth: number;
  fishSplash: number;      // splash FX timer
  fishCaught: number;
  fishLastCatch: string;
  // Lompat Ring
  rings: JumpRingItem[];
  // Sprint Keliling
  sprintIdx: number;
  sprintBest: number;
};

export const miniGame: MiniGameState = {
  active: "",
  score: 0,
  goal: 0,
  timer: 0,
  coinsEarned: 0,
  banner: "",
  huntCoins: KOIN_SPOTS.map(([x, y, z]) => ({ x, y, z, collected: false })),
  respawnTimer: 0,
  fishPhase: 0.2,
  fishDir: 1,
  fishTargetStart: 0.36,
  fishTargetWidth: 0.28,
  fishSplash: 0,
  fishCaught: 0,
  fishLastCatch: "",
  rings: RING_SPOTS.map(([x, y, z]) => ({ x, y, z, passed: false })),
  sprintIdx: 0,
  sprintBest,
};

type NotifyFn = (msg: string) => void;
type TeleportFn = (x: number, y: number, z: number, yaw: number) => void;

let notifyHook: NotifyFn = () => {};
let teleportHook: TeleportFn = () => {};
export function setSocialSystemHooks(hooks: {
  notify: NotifyFn;
  teleport: TeleportFn;
}) {
  notifyHook = hooks.notify;
  teleportHook = hooks.teleport;
}

export function startMiniGame(id: MiniGameId) {
  miniGame.active = id;
  miniGame.score = 0;
  miniGame.coinsEarned = 0;
  miniGame.banner = "";
  miniGame.fishSplash = 0;
  if (id === "koin") {
    miniGame.goal = KOIN_SPOTS.length;
    miniGame.timer = 0;
    miniGame.respawnTimer = 0;
    miniGame.huntCoins.forEach((c) => (c.collected = false));
    miniGame.banner = "KOIN HUNT: Kumpulkan 12 koin di seluruh distrik!";
    notifyHook("KOIN HUNT DIMULAI! +5 koin/buah, bonus +60 selesai!");
  } else if (id === "pancing") {
    miniGame.goal = 5;
    miniGame.timer = 0;
    miniGame.fishCaught = 0;
    miniGame.fishPhase = 0.15;
    miniGame.fishDir = 1;
    miniGame.fishTargetStart = 0.36;
    miniGame.fishTargetWidth = 0.28;
    miniGame.fishLastCatch = "Tekan TARIK saat jarum di zona EMAS!";
    // Pindahkan pemain rapi ke dermaga Pantai Koi menghadap air laut
    teleportHook(-42, 0.42, 38.5, 0.85);
    miniGame.banner = "PANCING KOI: Tunggu jarum pas di zona emas lalu TARIK!";
    notifyHook("PANCING KOI di Dermaga Pantai Koi!");
  } else if (id === "ring") {
    miniGame.goal = RING_SPOTS.length;
    miniGame.timer = 50;
    miniGame.rings.forEach((r) => (r.passed = false));
    // Antar ke dekat trampolin Taman Bunga agar langsung bisa lompat ring!
    teleportHook(-43, 0, -20, 0.9);
    miniGame.banner = "LOMPAT RING: Injak trampolin & lewati ring melayang!";
    notifyHook("LOMPAT RING! Injak trampolin di Taman / Pantai!");
  } else if (id === "sprint") {
    miniGame.goal = SPRINT_GATES.length;
    miniGame.timer = 0;
    miniGame.sprintIdx = 1; // Mulai dari Gerbang Plaza langsung menuju Pantai Koi!
    teleportHook(0, 0, 6, 0.65);
    miniGame.banner = "SPRINT KELILING: Kejar gerbang checkpoint berurutan!";
    notifyHook("SPRINT KELILING DIMULAI! Menuju PANTAI KOI!");
  }
  cue("start");
}

export function stopMiniGame(silent = false) {
  if (!miniGame.active) return;
  const old = miniGame.active;
  miniGame.active = "";
  miniGame.banner = "";
  if (!silent) notifyHook(`Mini game ${old.toUpperCase()} selesai.`);
}

export function pullFishingRod(): {
  hit: boolean;
  grade: string;
  reward: number;
} {
  if (miniGame.active !== "pancing") return { hit: false, grade: "", reward: 0 };
  const p = miniGame.fishPhase;
  const lo = miniGame.fishTargetStart;
  const hi = lo + miniGame.fishTargetWidth;
  const mid = lo + miniGame.fishTargetWidth * 0.5;
  miniGame.fishSplash = 1.25;
  if (p >= lo && p <= hi) {
    const distCenter = Math.abs(p - mid) / (miniGame.fishTargetWidth * 0.5);
    let grade = "KOI MERAH";
    let reward = 15;
    if (distCenter < 0.3) {
      grade = "KOI NAGA EMAS ★";
      reward = 45;
    } else if (distCenter < 0.65) {
      grade = "KOI EMAS";
      reward = 28;
    }
    miniGame.fishCaught++;
    miniGame.score = miniGame.fishCaught;
    miniGame.coinsEarned += reward;
    addCoins(reward);
    cue("coin");
    miniGame.fishLastCatch = `DAPAT ${grade}! +${reward} KOIN`;
    notifyHook(`PANCING KOI: ${grade} (+${reward} KOIN)!`);
    // Pindahkan sweet-spot secara acak untuk lemparan berikutnya
    miniGame.fishTargetStart = 0.16 + Math.random() * 0.54;
    miniGame.fishTargetWidth = Math.max(0.18, 0.28 - miniGame.fishCaught * 0.015);
    if (miniGame.fishCaught >= miniGame.goal) {
      const bonus = 40;
      addCoins(bonus);
      miniGame.coinsEarned += bonus;
      cue("buy");
      notifyHook(`TARGET PANCING TERCAPAI! Bonus +${bonus} KOIN!`);
      miniGame.fishCaught = 0;
      miniGame.score = 0;
    }
    return { hit: true, grade, reward };
  }
  cue("bump");
  miniGame.fishLastCatch = "Lepas! Coba lagi saat di zona emas.";
  return { hit: false, grade: "LEPAS", reward: 0 };
}

export function stepMiniGame(
  dt: number,
  px: number,
  py: number,
  pz: number,
) {
  if (miniGame.fishSplash > 0) {
    miniGame.fishSplash = Math.max(0, miniGame.fishSplash - dt);
  }
  if (!miniGame.active) return;

  if (miniGame.active === "koin") {
    miniGame.timer += dt;
    if (miniGame.respawnTimer > 0) {
      miniGame.respawnTimer -= dt;
      if (miniGame.respawnTimer <= 0) {
        miniGame.huntCoins.forEach((c) => (c.collected = false));
        miniGame.score = 0;
        notifyHook("KOIN HUNT: Semua koin muncul kembali!");
      }
      return;
    }
    for (const c of miniGame.huntCoins) {
      if (c.collected) continue;
      if (Math.hypot(px - c.x, pz - c.z) < 2.5 && Math.abs(py + 1.0 - c.y) < 2.8) {
        c.collected = true;
        miniGame.score++;
        miniGame.coinsEarned += 5;
        addCoins(5);
        cue("coin");
        if (miniGame.score >= miniGame.goal) {
          addCoins(60);
          miniGame.coinsEarned += 60;
          cue("buy");
          notifyHook("KOIN HUNT SELESAI! BONUS +60 KOIN! Respawn 4 dtk…");
          miniGame.respawnTimer = 4.0;
        } else {
          notifyHook(`KOIN HUNT ${miniGame.score}/${miniGame.goal} (+5 KOIN)`);
        }
      }
    }
  } else if (miniGame.active === "pancing") {
    miniGame.timer += dt;
    const spd = 1.05 + Math.min(0.65, miniGame.fishCaught * 0.12);
    miniGame.fishPhase += miniGame.fishDir * spd * dt;
    if (miniGame.fishPhase >= 1) {
      miniGame.fishPhase = 1;
      miniGame.fishDir = -1;
    } else if (miniGame.fishPhase <= 0) {
      miniGame.fishPhase = 0;
      miniGame.fishDir = 1;
    }
  } else if (miniGame.active === "ring") {
    miniGame.timer = Math.max(0, miniGame.timer - dt);
    for (const r of miniGame.rings) {
      if (r.passed) continue;
      if (Math.hypot(px - r.x, pz - r.z) < 3.4 && Math.abs(py + 1.2 - r.y) < 3.2) {
        r.passed = true;
        miniGame.score++;
        miniGame.coinsEarned += 10;
        addCoins(10);
        cue("pickup");
        notifyHook(`RING TERLEWATI ${miniGame.score}/${miniGame.goal} (+10 KOIN)!`);
        if (miniGame.score >= miniGame.goal) {
          addCoins(50);
          miniGame.coinsEarned += 50;
          cue("buy");
          notifyHook("SEMUA RING SELESAI! BONUS +50 KOIN!");
          stopMiniGame(true);
          return;
        }
      }
    }
    if (miniGame.timer <= 0) {
      notifyHook(`WAKTU LOMPAT RING HABIS! Skor: ${miniGame.score}/${miniGame.goal}`);
      stopMiniGame(true);
    }
  } else if (miniGame.active === "sprint") {
    miniGame.timer += dt;
    const gate = SPRINT_GATES[miniGame.sprintIdx];
    if (gate && Math.hypot(px - gate.x, pz - gate.z) < 4.5) {
      cue("lap");
      miniGame.sprintIdx++;
      miniGame.score = miniGame.sprintIdx - 1;
      if (miniGame.sprintIdx >= SPRINT_GATES.length) {
        const finalTime = +miniGame.timer.toFixed(2);
        let reward = finalTime < 35 ? 80 : finalTime < 50 ? 60 : 45;
        let recText = "";
        if (!miniGame.sprintBest || finalTime < miniGame.sprintBest) {
          miniGame.sprintBest = finalTime;
          try {
            localStorage.setItem(SPRINT_BEST_KEY, String(finalTime));
          } catch {}
          reward += 25;
          recText = " • REKOR BARU (+25)!";
        }
        addCoins(reward);
        miniGame.coinsEarned += reward;
        cue("buy");
        notifyHook(`SPRINT SELESAI ${finalTime.toFixed(2)} dtk! +${reward} KOIN${recText}`);
        stopMiniGame(true);
      } else {
        const nextGate = SPRINT_GATES[miniGame.sprintIdx];
        notifyHook(`CHECKPOINT! Lanjut ke ${nextGate.name}!`);
      }
    }
  }
}

// ---------- 3. ISLAND EVENTS (4 Event Bergilir + Manual Trigger) ----------
export type IslandEventId = "" | "hujanKoin" | "kembangApi" | "paradeNaga" | "hartaKarun";

export type FallingCoin = {
  x: number;
  y: number;
  z: number;
  vy: number;
  taken: boolean;
};

export type IslandEventState = {
  active: IslandEventId;
  title: string;
  desc: string;
  timeLeft: number;
  duration: number;
  cooldown: number; // auto-rotate countdown saat tidak ada event
  seqIndex: number;
  // Hujan Koin
  rainCoins: FallingCoin[];
  // Kembang Api
  stageBonusClaimed: boolean;
  // Parade Naga
  dragonAngle: number;
  dragonX: number;
  dragonY: number;
  dragonZ: number;
  dragonBonusCd: number;
  // Harta Karun
  chestX: number;
  chestY: number;
  chestZ: number;
  chestDistrict: string;
  chestFound: boolean;
};

const TREASURE_SPOTS: { x: number; y: number; z: number; district: string; clue: string }[] = [
  { x: -37, y: 0.4, z: 36, district: "PANTAI KOI", clue: "Cari peti emas di pasir dekat dermaga PANTAI KOI!" },
  { x: 47, y: 0.4, z: -2, district: "PASAR SAKURA", clue: "Cari peti emas di lorong warung PASAR SAKURA!" },
  { x: -38, y: 0.4, z: -27, district: "TAMAN BUNGA", clue: "Cari peti emas dekat air mancur TAMAN BUNGA!" },
  { x: 38, y: 7.4, z: -32, district: "RUMAH POHON", clue: "Cari peti emas di BALKON atas RUMAH POHON!" },
];

export const islandEvent: IslandEventState = {
  active: "",
  title: "",
  desc: "",
  timeLeft: 0,
  duration: 35,
  cooldown: 90,
  seqIndex: 0,
  rainCoins: [],
  stageBonusClaimed: false,
  dragonAngle: 0,
  dragonX: 0,
  dragonY: 16,
  dragonZ: -35,
  dragonBonusCd: 0,
  chestX: -37,
  chestY: 0.4,
  chestZ: 36,
  chestDistrict: "PANTAI KOI",
  chestFound: false,
};

const EVENT_CYCLE: IslandEventId[] = [
  "hujanKoin",
  "kembangApi",
  "paradeNaga",
  "hartaKarun",
];

export function triggerIslandEvent(id: IslandEventId) {
  if (!id) return;
  islandEvent.active = id;
  islandEvent.cooldown = 120;
  islandEvent.rainCoins = [];
  islandEvent.stageBonusClaimed = false;
  islandEvent.chestFound = false;

  if (id === "hujanKoin") {
    islandEvent.duration = 35;
    islandEvent.timeLeft = 35;
    islandEvent.title = "EVENT: HUJAN KOIN!";
    islandEvent.desc = "Koin emas turun di Plaza Tengah — ambil +8 koin tiap koin!";
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + (i % 3) * 0.2;
      const rad = 3.5 + (i % 5) * 3.1;
      islandEvent.rainCoins.push({
        x: Math.cos(a) * rad,
        y: 12 + (i % 6) * 3.8,
        z: Math.sin(a) * rad,
        vy: -4.2 - (i % 3) * 0.9,
        taken: false,
      });
    }
  } else if (id === "kembangApi") {
    islandEvent.duration = 32;
    islandEvent.timeLeft = 32;
    islandEvent.title = "EVENT: KEMBANG API FESTIVAL!";
    islandEvent.desc = "Langit menyala! Naik ke Panggung Emot untuk bonus +25 koin!";
  } else if (id === "paradeNaga") {
    islandEvent.duration = 38;
    islandEvent.timeLeft = 38;
    islandEvent.dragonAngle = 0;
    islandEvent.dragonBonusCd = 0;
    islandEvent.title = "EVENT: PARADE NAGA LANGIT!";
    islandEvent.desc = "Naga festival keliling pulau! Dekati & lompat dapat koin berkah!";
  } else if (id === "hartaKarun") {
    islandEvent.duration = 55;
    islandEvent.timeLeft = 55;
    const spot = TREASURE_SPOTS[Math.floor(Math.random() * TREASURE_SPOTS.length)];
    islandEvent.chestX = spot.x;
    islandEvent.chestY = spot.y;
    islandEvent.chestZ = spot.z;
    islandEvent.chestDistrict = spot.district;
    islandEvent.title = "EVENT: HARTA KARUN PULAU!";
    islandEvent.desc = spot.clue;
  }
  cue("tourneyWin");
  notifyHook(`${islandEvent.title} ${islandEvent.desc}`);
}

export function triggerNextIslandEvent() {
  const next = EVENT_CYCLE[islandEvent.seqIndex % EVENT_CYCLE.length];
  islandEvent.seqIndex++;
  triggerIslandEvent(next);
  return next;
}

export function stepIslandEvent(
  dt: number,
  px: number,
  py: number,
  pz: number,
  zone: string,
) {
  if (!islandEvent.active) {
    islandEvent.cooldown -= dt;
    if (islandEvent.cooldown <= 0) {
      triggerNextIslandEvent();
    }
    return;
  }

  islandEvent.timeLeft -= dt;
  if (islandEvent.timeLeft <= 0) {
    const prevTitle = islandEvent.title;
    islandEvent.active = "";
    islandEvent.timeLeft = 0;
    islandEvent.cooldown = 120;
    notifyHook(`${prevTitle} berakhir!`);
    return;
  }

  if (islandEvent.active === "hujanKoin") {
    let takenAll = true;
    for (const c of islandEvent.rainCoins) {
      if (c.taken) continue;
      takenAll = false;
      if (c.y > 0.85) {
        c.y = Math.max(0.85, c.y + c.vy * dt);
      }
      if (Math.hypot(px - c.x, pz - c.z) < 2.6 && Math.abs(py + 1.0 - c.y) < 3.0) {
        c.taken = true;
        addCoins(8);
        cue("coin");
        notifyHook("HUJAN KOIN +8 KOIN!");
      }
    }
    if (takenAll && islandEvent.timeLeft > 4) {
      // Respawn gelombang koin kedua!
      for (let i = 0; i < islandEvent.rainCoins.length; i++) {
        const c = islandEvent.rainCoins[i];
        c.y = 14 + (i % 5) * 3;
        c.taken = false;
      }
    }
  } else if (islandEvent.active === "kembangApi") {
    if (!islandEvent.stageBonusClaimed && zone === "stage") {
      islandEvent.stageBonusClaimed = true;
      addCoins(25);
      cue("buy");
      notifyHook("FESTIVAL PANGGUNG! Bonus +25 KOIN!");
    }
  } else if (islandEvent.active === "paradeNaga") {
    islandEvent.dragonAngle += dt * 0.42;
    const a = islandEvent.dragonAngle;
    islandEvent.dragonX = Math.cos(a) * 36;
    islandEvent.dragonZ = Math.sin(a) * 36;
    islandEvent.dragonY = 13.5 + Math.sin(a * 2.5) * 3.5;
    islandEvent.dragonBonusCd = Math.max(0, islandEvent.dragonBonusCd - dt);
    if (
      islandEvent.dragonBonusCd <= 0 &&
      Math.hypot(px - islandEvent.dragonX, pz - islandEvent.dragonZ) < 11
    ) {
      islandEvent.dragonBonusCd = 5;
      addCoins(12);
      cue("coin");
      notifyHook("BERKAH PARADE NAGA! +12 KOIN!");
    }
  } else if (islandEvent.active === "hartaKarun") {
    if (
      !islandEvent.chestFound &&
      Math.hypot(px - islandEvent.chestX, pz - islandEvent.chestZ) < 3.2 &&
      Math.abs(py - islandEvent.chestY) < 3.2
    ) {
      islandEvent.chestFound = true;
      addCoins(100);
      cue("buy");
      notifyHook(`PETI HARTA KARUN DITEMUKAN di ${islandEvent.chestDistrict}! +100 KOIN!`);
      islandEvent.timeLeft = Math.min(islandEvent.timeLeft, 3.2);
    }
  }
}
