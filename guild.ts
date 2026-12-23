// Sistem Guild persisten (REST /api/guild Cloudflare DO SQLite + cache lokal) + sync badge mabar.
import { getPlayerId, getPlayerName } from "./leaderboard";

export type GuildMember = { id: string; name: string };
export type GuildInfo = {
  code: string;
  name: string;
  color: string;
  ownerId: string;
  members: GuildMember[];
  createdAt?: number;
};
export type GuildTag = { code: string; name: string; color: string };

export const GUILD_COLORS = [
  { hex: "#f6372b", label: "MERAH" },
  { hex: "#ffcb54", label: "EMAS" },
  { hex: "#21e6e3", label: "CYAN" },
  { hex: "#46dc82", label: "HIJAU" },
  { hex: "#ff7bac", label: "SAKURA" },
  { hex: "#9b6bff", label: "UNGU" },
] as const;

const GUILD_KEY = "soraGuild";

let myGuild: GuildInfo | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}
export function onGuildChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function apiBase() {
  let base = location.pathname.replace(/[^/]*$/, "");
  if (location.pathname.endsWith("/sora-rush")) base = location.pathname + "/";
  return `${location.origin}${base}api/guild`;
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(GUILD_KEY);
    if (!raw) return;
    const g = JSON.parse(raw) as GuildInfo;
    if (g && g.code && g.name) myGuild = g;
  } catch {}
}
loadLocal();

function saveLocal() {
  try {
    if (myGuild) localStorage.setItem(GUILD_KEY, JSON.stringify(myGuild));
    else localStorage.removeItem(GUILD_KEY);
  } catch {}
}

export function getMyGuild(): GuildInfo | null {
  return myGuild;
}
export function getMyGuildTag(): GuildTag | null {
  return myGuild
    ? { code: myGuild.code, name: myGuild.name, color: myGuild.color }
    : null;
}

export async function createGuild(
  name: string,
  color: string,
): Promise<{ ok: boolean; guild?: GuildInfo; msg?: string; online?: boolean }> {
  const clean = name.replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 16).toUpperCase();
  if (clean.length < 2) return { ok: false, msg: "Nama guild minimal 2 huruf" };
  const playerId = getPlayerId();
  const playerName = getPlayerName();
  try {
    const res = await fetch(apiBase(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        playerId,
        playerName,
        name: clean,
        color,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return { ok: false, msg: data?.msg || "Gagal membuat guild" };
    }
    myGuild = data.guild;
    saveLocal();
    notify();
    return { ok: true, guild: myGuild!, online: true };
  } catch {
    // Fallback offline lokal
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let code = "G";
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    myGuild = {
      code,
      name: clean,
      color,
      ownerId: playerId,
      members: [{ id: playerId, name: playerName }],
      createdAt: Date.now(),
    };
    saveLocal();
    notify();
    return { ok: true, guild: myGuild, online: false };
  }
}

export async function joinGuild(
  codeInput: string,
): Promise<{ ok: boolean; guild?: GuildInfo; msg?: string }> {
  const code = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 4) return { ok: false, msg: "Isi kode guild dengan benar" };
  const playerId = getPlayerId();
  const playerName = getPlayerName();
  try {
    const res = await fetch(apiBase(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", playerId, playerName, code }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return { ok: false, msg: data?.msg || "Kode guild tidak ditemukan" };
    }
    myGuild = data.guild;
    saveLocal();
    notify();
    return { ok: true, guild: myGuild! };
  } catch {
    return { ok: false, msg: "Server guild tidak terjangkau" };
  }
}

export async function leaveGuild(): Promise<void> {
  const old = myGuild;
  myGuild = null;
  saveLocal();
  notify();
  if (!old) return;
  try {
    await fetch(apiBase(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "leave",
        playerId: getPlayerId(),
        code: old.code,
      }),
    });
  } catch {}
}

export async function fetchGuildList(): Promise<GuildInfo[]> {
  try {
    const res = await fetch(apiBase(), { cache: "no-store" });
    if (!res.ok) return myGuild ? [myGuild] : [];
    const data = await res.json();
    if (data?.ok && Array.isArray(data.guilds)) {
      // Refresh local guild membership if present on server
      if (myGuild) {
        const hit = data.guilds.find((g: GuildInfo) => g.code === myGuild!.code);
        if (hit) {
          myGuild = hit;
          saveLocal();
        }
      }
      return data.guilds;
    }
  } catch {}
  return myGuild ? [myGuild] : [];
}
