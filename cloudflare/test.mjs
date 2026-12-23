// Tes protokol room SoraRooms tanpa Cloudflare: dua client palsu.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// worker.js punya placeholder __FILES__; ganti {} buat tes logika saja.
const src = readFileSync(join(here, "worker.js"), "utf8").replaceAll("__FILES__", "{}");
const mod = await import("data:text/javascript," + encodeURIComponent(src));
const rooms = new mod.SoraRooms({}, {});

const mk = () => {
  const c = { id: Math.random().toString(36).slice(2, 10), room: null, inbox: [] };
  c.send = (o) => c.inbox.push(o);
  return c;
};
const host = mk(), guest = mk();
rooms.onMessage(host, { t: "create", name: "REY", pilot: 1, course: 0 });
const welcome = host.inbox.find((m) => m.t === "welcome");
if (!welcome?.code || welcome.code.length !== 5) throw new Error("create gagal");
rooms.onMessage(guest, { t: "join", code: welcome.code, name: "TEMAN", pilot: 2 });
if (!guest.inbox.find((m) => m.t === "welcome")) throw new Error("join gagal");
if (!host.inbox.find((m) => m.t === "lobby" && m.players.length === 2))
  throw new Error("host tidak lihat guest");
rooms.onMessage(host, { t: "start" });
if (!host.inbox.find((m) => m.t === "error")) throw new Error("start harus ditolak sebelum siap");
rooms.onMessage(guest, { t: "ready", ready: true });
rooms.onMessage(host, { t: "start" });
if (!guest.inbox.find((m) => m.t === "start")) throw new Error("guest tidak dapat start");
rooms.onMessage(guest, { t: "state", d: 120, x: 1, v: 157 });
if (!host.inbox.find((m) => m.t === "state" && m.v === 157))
  throw new Error("state guest tidak sampai host");
const late = mk();
rooms.onMessage(late, { t: "join", code: welcome.code, name: "TELAT" });
if (!late.inbox.find((m) => m.t === "error")) throw new Error("join sesudah start harus ditolak");
// ping/pong + sync resync
rooms.onMessage(host, { t: "ping" });
if (!host.inbox.find((m) => m.t === "pong" && m.ids.length === 2)) throw new Error("pong ids salah");
rooms.onMessage(host, { t: "sync" });
if (!host.inbox.filter((m) => m.t === "lobby").at(-1)?.players?.length) throw new Error("sync gagal");
// resume: guest reconnect socket baru, pemain sama, host tetap lihat 2
const guest2 = mk();
rooms.onMessage(guest2, { t: "join", code: welcome.code, name: "TEMAN", resumeId: guest.id, skin: 13, veh: 14 });
const w2 = guest2.inbox.find((m) => m.t === "welcome");
if (!w2 || w2.id !== guest.id || w2.players.length !== 2) throw new Error("resume gagal");
rooms.leaveRoom(guest); // socket lama nutup belakangan tidak boleh ngusir
if (!host.inbox.filter((m) => m.t === "lobby").at(-1)?.players?.length === 2) {}
rooms.onMessage(host, { t: "sync" });
if (host.inbox.filter((m) => m.t === "lobby").at(-1).players.length !== 2) throw new Error("socket lama ngusir pemain resume");
// emot index baru 15 sampai
rooms.onMessage(guest2, { t: "emote", e: 15 });
if (!host.inbox.find((m) => m.t === "emote" && m.e === 15)) throw new Error("emote 15 gagal");
console.log("OK room", welcome.code, "create/join/ready/start/state/ping/sync/resume/emote15 lulus");
