// Rank Global client: komunikasi HTTP REST ke Cloudflare Worker Durable Object
// (dan server.mjs lokal) untuk leaderboard persisten + fallback cache lokal.

export type LeaderboardEntry = {
  id: string;
  name: string;
  points: number;
  bestTime: number;
  races: number;
  wins: number;
  course: number;
  mode: string;
  updatedAt: number;
};

export type SubmitPayload = {
  name: string;
  time: number;
  points: number;
  course: number;
  mode: string;
  place: number;
  racers: number;
  won?: boolean;
  bossDefeated?: boolean;
};

const CACHE_KEY = "soraRankCache";
const PID_KEY = "soraPlayerId";

function apiBase() {
  let base = location.pathname.replace(/[^/]*$/, "");
  if (location.pathname.endsWith("/sora-rush")) base = location.pathname + "/";
  return `${location.origin}${base}api/leaderboard`;
}

export function getPlayerId() {
  try {
    let id = localStorage.getItem(PID_KEY);
    if (!id) {
      id =
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID().slice(0, 12)
          : Math.random().toString(36).slice(2, 14));
      localStorage.setItem(PID_KEY, id);
    }
    return id;
  } catch {
    return "local-player";
  }
}

export function getPlayerName() {
  try {
    const n = (localStorage.getItem("soraName") || "").trim();
    if (n) return n.slice(0, 12).toUpperCase();
  } catch {}
  return "PEMAIN";
}

export function setPlayerName(name: string) {
  const clean = name
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .trim()
    .slice(0, 12)
    .toUpperCase();
  try {
    if (clean) localStorage.setItem("soraName", clean);
  } catch {}
  const mpInput = document.getElementById("mpName") as HTMLInputElement | null;
  if (mpInput && clean && mpInput.value !== clean) mpInput.value = clean;
  return clean || "PEMAIN";
}

export function calcRacePoints(opts: {
  place: number;
  racers: number;
  isMabar: boolean;
  mode: string;
  bossDefeated?: boolean;
  teamWon?: boolean;
  tourneyChampion?: boolean;
}) {
  const table = [100, 75, 55, 40, 30, 20, 15, 10];
  let pts = table[Math.max(0, Math.min(table.length - 1, opts.place - 1))] ?? 10;
  if (opts.isMabar) pts += 25;
  if (opts.mode === "boss" && opts.bossDefeated) pts += 60;
  if ((opts.mode === "team2" || opts.mode === "team4") && opts.teamWon) pts += 30;
  if (opts.tourneyChampion) pts += 80;
  return pts;
}

function readCache(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
function writeCache(list: LeaderboardEntry[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {}
}

function mergeLocal(payload: SubmitPayload): LeaderboardEntry[] {
  const list = readCache();
  const id = getPlayerId();
  const clean = payload.name.trim().slice(0, 12).toUpperCase() || "PEMAIN";
  const existing = list.find((e) => e.id === id);
  if (existing) {
    existing.name = clean;
    existing.points += payload.points;
    existing.races += 1;
    if (payload.won) existing.wins += 1;
    if (payload.time > 0 && (!existing.bestTime || payload.time < existing.bestTime)) {
      existing.bestTime = payload.time;
      existing.course = payload.course;
    }
    existing.mode = payload.mode;
    existing.updatedAt = Date.now();
  } else {
    list.push({
      id,
      name: clean,
      points: payload.points,
      bestTime: payload.time,
      races: 1,
      wins: payload.won ? 1 : 0,
      course: payload.course,
      mode: payload.mode,
      updatedAt: Date.now(),
    });
  }
  list.sort((a, b) => b.points - a.points || a.bestTime - b.bestTime);
  writeCache(list);
  return list;
}

export async function fetchLeaderboard(
  sort: "points" | "time" = "points",
  course: number | "all" = "all",
): Promise<{ online: boolean; entries: LeaderboardEntry[] }> {
  try {
    const q = new URLSearchParams({ sort });
    if (course !== "all") q.set("course", String(course));
    const res = await fetch(`${apiBase()}?${q.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error("http " + res.status);
    const data = await res.json();
    if (data?.ok && Array.isArray(data.top)) {
      if (course === "all" && sort === "points") writeCache(data.top);
      return { online: true, entries: data.top };
    }
  } catch {}
  let entries = readCache();
  if (course !== "all") entries = entries.filter((e) => e.course === course);
  entries.sort((a, b) =>
    sort === "time"
      ? (a.bestTime || 9999) - (b.bestTime || 9999) || b.points - a.points
      : b.points - a.points || (a.bestTime || 9999) - (b.bestTime || 9999),
  );
  return { online: false, entries };
}

export async function submitLeaderboard(
  payload: SubmitPayload,
): Promise<{ online: boolean; rank: number; entry?: LeaderboardEntry }> {
  const local = mergeLocal(payload);
  const id = getPlayerId();
  try {
    const res = await fetch(apiBase(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, id }),
    });
    if (!res.ok) throw new Error("http " + res.status);
    const data = await res.json();
    if (data?.ok) {
      if (Array.isArray(data.top)) writeCache(data.top);
      return {
        online: true,
        rank: Number(data.rank) || 1,
        entry: data.entry,
      };
    }
  } catch {}
  const idx = local.findIndex((e) => e.id === id);
  return { online: false, rank: idx >= 0 ? idx + 1 : 0, entry: local[idx] };
}
