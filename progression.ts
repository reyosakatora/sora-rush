// Ekonomi koin persisten + sistem buka skin Garasi + hadiah harian (streak 7 hari).
// Semua data tersimpan lokal di localStorage tanpa dependensi eksternal.

const COINS_KEY = "soraCoins";
const UNLOCK_KEY = "soraUnlocked";
const DAILY_KEY = "soraDaily";

// Harga koin wajar untuk 14 skin karakter & 18 skin kendaraan.
// 0 = GRATIS (starter). Karakter 0,1,2,3,8 dan Kendaraan 0,1,2,3,14,15 gratis
// agar pemain baru langsung bisa coba variasi + Dino/Ayam/Robot, sementara 21 skin lain
// dibuka dengan koin hasil balap & hadiah harian.
export const CHAR_PRICES: readonly number[] = [
  0,   // 0 KLASIK
  0,   // 1 NEON
  0,   // 2 EMAS
  0,   // 3 SAKURA
  60,  // 4 HUTAN
  90,  // 5 GALAKSI
  110, // 6 SALJU
  140, // 7 HITAM
  0,   // 8 ROBOT
  180, // 9 NINJA
  220, // 10 ASTRONOT
  260, // 11 BAJAK LAUT
  320, // 12 PENYIHIR
  400, // 13 SAMURAI
];

export const VEH_PRICES: readonly number[] = [
  0,   // 0 BANGAU PUTIH
  0,   // 1 NEON PINK
  0,   // 2 EMAS
  0,   // 3 MINT
  70,  // 4 GALAKSI
  90,  // 5 ES BIRU
  110, // 6 API
  140, // 7 BAYANGAN
  450, // 8 NAGA API
  350, // 9 ROKET
  190, // 10 BALON UDARA
  160, // 11 PESAWAT KERTAS
  220, // 12 KURA TERBANG
  260, // 13 MOBIL TERBANG
  0,   // 14 DINO
  0,   // 15 AYAM
  400, // 16 UNICORN
  300, // 17 KOI
];

export const DAILY_REWARDS: readonly number[] = [
  50,  // Hari 1
  75,  // Hari 2
  100, // Hari 3
  130, // Hari 4
  175, // Hari 5
  225, // Hari 6
  400, // Hari 7 (Bonus Minggu)
];

const STARTER_COINS = 50;

type UnlockStore = { char: number[]; veh: number[] };
type DailyStore = { streak: number; lastClaim: string };

const listeners = new Set<() => void>();
function notify() {
  for (const fn of listeners) fn();
}
export function onProgressChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let coins = STARTER_COINS;
const unlockedChars = new Set<number>();
const unlockedVehs = new Set<number>();
let daily: DailyStore = { streak: 0, lastClaim: "" };

function load() {
  CHAR_PRICES.forEach((p, i) => {
    if (p === 0) unlockedChars.add(i);
  });
  VEH_PRICES.forEach((p, i) => {
    if (p === 0) unlockedVehs.add(i);
  });
  try {
    const rawCoins = localStorage.getItem(COINS_KEY);
    if (rawCoins !== null) {
      const n = Number(rawCoins);
      if (Number.isFinite(n) && n >= 0) coins = Math.floor(n);
    } else {
      localStorage.setItem(COINS_KEY, String(coins));
    }
    const rawUn = localStorage.getItem(UNLOCK_KEY);
    if (rawUn) {
      const parsed = JSON.parse(rawUn) as Partial<UnlockStore>;
      if (Array.isArray(parsed.char))
        for (const i of parsed.char)
          if (Number.isInteger(i) && i >= 0 && i < CHAR_PRICES.length)
            unlockedChars.add(i);
      if (Array.isArray(parsed.veh))
        for (const i of parsed.veh)
          if (Number.isInteger(i) && i >= 0 && i < VEH_PRICES.length)
            unlockedVehs.add(i);
    }
    const rawDaily = localStorage.getItem(DAILY_KEY);
    if (rawDaily) {
      const d = JSON.parse(rawDaily) as Partial<DailyStore>;
      daily = {
        streak: Math.max(0, Math.min(7, Number(d.streak) | 0)),
        lastClaim: typeof d.lastClaim === "string" ? d.lastClaim : "",
      };
    }
  } catch {}
}
load();

function saveCoins() {
  try {
    localStorage.setItem(COINS_KEY, String(coins));
  } catch {}
}
function saveUnlocked() {
  try {
    const payload: UnlockStore = {
      char: [...unlockedChars].sort((a, b) => a - b),
      veh: [...unlockedVehs].sort((a, b) => a - b),
    };
    localStorage.setItem(UNLOCK_KEY, JSON.stringify(payload));
  } catch {}
}
function saveDaily() {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(daily));
  } catch {}
}

export function getCoins() {
  return coins;
}
export function addCoins(amount: number) {
  const n = Math.max(0, Math.floor(amount));
  if (!n) return coins;
  coins += n;
  saveCoins();
  notify();
  return coins;
}
export function spendCoins(amount: number): boolean {
  const n = Math.max(0, Math.floor(amount));
  if (!n) return true;
  if (coins < n) return false;
  coins -= n;
  saveCoins();
  notify();
  return true;
}
export function getUnlockedSkins(): { char: number[]; veh: number[] } {
  return {
    char: [...unlockedChars].sort((a, b) => a - b),
    veh: [...unlockedVehs].sort((a, b) => a - b),
  };
}
export function grantSkinFromTrade(kind: "char" | "veh", idx: number) {
  if (kind === "char" && idx >= 0 && idx < CHAR_PRICES.length) {
    unlockedChars.add(idx);
    saveUnlocked();
    notify();
  } else if (kind === "veh" && idx >= 0 && idx < VEH_PRICES.length) {
    unlockedVehs.add(idx);
    saveUnlocked();
    notify();
  }
}
export function revokeSkinFromTrade(kind: "char" | "veh", idx: number) {
  if (kind === "char" && charPrice(idx) > 0) {
    unlockedChars.delete(idx);
    saveUnlocked();
    notify();
  } else if (kind === "veh" && vehPrice(idx) > 0) {
    unlockedVehs.delete(idx);
    saveUnlocked();
    notify();
  }
}
export function charPrice(i: number) {
  return CHAR_PRICES[i] ?? 0;
}
export function vehPrice(i: number) {
  return VEH_PRICES[i] ?? 0;
}
export function isCharUnlocked(i: number) {
  return unlockedChars.has(i) || charPrice(i) === 0;
}
export function isVehUnlocked(i: number) {
  return unlockedVehs.has(i) || vehPrice(i) === 0;
}
export function unlockChar(i: number): { ok: boolean; need?: number } {
  if (isCharUnlocked(i)) return { ok: true };
  const price = charPrice(i);
  if (coins < price) return { ok: false, need: price - coins };
  coins -= price;
  unlockedChars.add(i);
  saveCoins();
  saveUnlocked();
  notify();
  return { ok: true };
}
export function unlockVeh(i: number): { ok: boolean; need?: number } {
  if (isVehUnlocked(i)) return { ok: true };
  const price = vehPrice(i);
  if (coins < price) return { ok: false, need: price - coins };
  coins -= price;
  unlockedVehs.add(i);
  saveCoins();
  saveUnlocked();
  notify();
  return { ok: true };
}

// --- Daily Reward (7-day streak, claim once per local calendar day) ---
function localDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function yesterdayKey(now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return localDayKey(d);
}

export type DailyStatus = {
  canClaim: boolean;
  claimedToday: boolean;
  streak: number;       // 0..7 completed in current cycle
  nextDayIndex: number; // 0..6 index into DAILY_REWARDS
  todayReward: number;
  lastClaim: string;
};

export function getDailyStatus(now = new Date()): DailyStatus {
  const today = localDayKey(now);
  const yest = yesterdayKey(now);
  if (daily.lastClaim === today) {
    const s = Math.max(1, Math.min(7, daily.streak || 1));
    return {
      canClaim: false,
      claimedToday: true,
      streak: s,
      nextDayIndex: s % 7,
      todayReward: DAILY_REWARDS[s - 1],
      lastClaim: daily.lastClaim,
    };
  }
  // Consecutive day continues streak (wrapping after day 7); gap resets to day 1.
  const continued = daily.lastClaim === yest && daily.streak > 0;
  const completed = continued ? (daily.streak >= 7 ? 0 : daily.streak) : 0;
  return {
    canClaim: true,
    claimedToday: false,
    streak: completed,
    nextDayIndex: completed,
    todayReward: DAILY_REWARDS[completed],
    lastClaim: daily.lastClaim,
  };
}

export function claimDailyReward(now = new Date()): {
  ok: boolean;
  day: number;
  reward: number;
  totalCoins: number;
} {
  const st = getDailyStatus(now);
  if (!st.canClaim) {
    return { ok: false, day: st.streak, reward: 0, totalCoins: coins };
  }
  const day = st.nextDayIndex + 1;
  const reward = DAILY_REWARDS[st.nextDayIndex];
  daily = { streak: day, lastClaim: localDayKey(now) };
  saveDaily();
  addCoins(reward);
  return { ok: true, day, reward, totalCoins: coins };
}

export function finishCoinBonus(opts: {
  place: number;
  racers: number;
  trackCoins: number;
  mode: string;
  bossDefeated?: boolean;
  teamWon?: boolean;
  tourneyChampion?: boolean;
}) {
  const placeTable = [50, 35, 25, 18, 15, 12, 10, 8];
  const base = placeTable[Math.max(0, Math.min(placeTable.length - 1, opts.place - 1))] ?? 10;
  let total = opts.trackCoins * 2 + base;
  if (opts.mode === "boss" && opts.bossDefeated) total += 150;
  if ((opts.mode === "team2" || opts.mode === "team4") && opts.teamWon) total += 40;
  if (opts.tourneyChampion) total += 120;
  return total;
}
