// Tes protokol room SoraRooms & Rank Global (SQLite mock + fallback) tanpa Cloudflare.
// Menguji: 8 pemain (+ tolak ke-9), map ke-5 Fuji Malam (course 4), mode Tim 2v2/4v4 + ganti tim,
// Turnamen 3 ronde + poin + juara, Boss Naga co-op HP + defeat, Rank Global GET/POST persisten,
// serta semua protokol lama (create/join/ready/start/state/ping/ver/sync/resume/emote15/rematch).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "worker.js"), "utf8").replaceAll("__FILES__", "{}");
const mod = await import("data:text/javascript," + encodeURIComponent(src));

// 1. Tes dasar + kompatibilitas penuh protokol lama + map Fuji Malam (course 4)
const rooms = new mod.SoraRooms({}, {});
const mk = () => {
  const c = { id: Math.random().toString(36).slice(2, 10), room: null, inbox: [] };
  c.send = (o) => c.inbox.push(o);
  return c;
};
const host = mk(), guest = mk();
rooms.onMessage(host, { t: "create", name: "REY", pilot: 1, course: 4 });
const welcome = host.inbox.find((m) => m.t === "welcome");
if (!welcome?.code || welcome.code.length !== 5) throw new Error("create gagal");
if (welcome.course !== 4 || welcome.maxPlayers !== 8)
  throw new Error("course Fuji Malam (4) atau maxPlayers 8 salah");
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
rooms.onMessage(host, { t: "ping" });
const pong = host.inbox.find((m) => m.t === "pong");
if (!pong || pong.ids.length !== 2 || !(pong.ver > 0)) throw new Error("pong ids/ver salah");
rooms.onMessage(host, { t: "sync" });
if (!host.inbox.filter((m) => m.t === "lobby").at(-1)?.players?.length) throw new Error("sync gagal");
const guest2 = mk();
rooms.onMessage(guest2, { t: "join", code: welcome.code, name: "TEMAN", resumeId: guest.id, skin: 13, veh: 14 });
const w2 = guest2.inbox.find((m) => m.t === "welcome");
if (!w2 || w2.id !== guest.id || w2.players.length !== 2) throw new Error("resume gagal");
rooms.leaveRoom(guest);
rooms.onMessage(host, { t: "sync" });
if (host.inbox.filter((m) => m.t === "lobby").at(-1).players.length !== 2)
  throw new Error("socket lama ngusir pemain resume");
rooms.onMessage(guest2, { t: "emote", e: 15 });
if (!host.inbox.find((m) => m.t === "emote" && m.e === 15)) throw new Error("emote 15 gagal");
rooms.onMessage(host, { t: "rematch" });
rooms.onMessage(guest2, { t: "rematch" });
const starts = host.inbox.filter((m) => m.t === "start");
if (starts.length < 2 || typeof starts.at(-1).delay !== "number") throw new Error("rematch start gagal");

// 2. Tes Room 8 Pemain + Penolakan ke-9 + Mode Turnamen 3 Ronde + Juara
const tHost = mk();
rooms.onMessage(tHost, { t: "create", name: "P1", pilot: 0, course: 0, mode: "tourney" });
const tw = tHost.inbox.find((m) => m.t === "welcome");
const tPlayers = [tHost];
for (let i = 2; i <= 8; i++) {
  const c = mk();
  rooms.onMessage(c, { t: "join", code: tw.code, name: "P" + i, pilot: i % 6 });
  if (!c.inbox.find((m) => m.t === "welcome")) throw new Error("pemain ke-" + i + " gagal masuk");
  tPlayers.push(c);
}
const p9 = mk();
rooms.onMessage(p9, { t: "join", code: tw.code, name: "P9" });
const err9 = p9.inbox.find((m) => m.t === "error");
if (!err9 || !err9.msg.includes("8")) throw new Error("pemain ke-9 harus ditolak (Room penuh 8)");
// Semua guest siap -> mulai Turnamen Ronde 1 -> 2 -> 3
for (let i = 1; i < tPlayers.length; i++) rooms.onMessage(tPlayers[i], { t: "ready", ready: true });
rooms.onMessage(tHost, { t: "start" });
const st1 = tHost.inbox.filter((m) => m.t === "start").at(-1);
if (!st1 || st1.mode !== "tourney" || st1.tourney.round !== 1 || st1.tourney.totalRounds !== 3)
  throw new Error("tourney start ronde 1 salah");
// Simulasi 3 ronde: P2 selalu #1 (10p), P1 selalu #2 (8p), lainnya menyusul
for (let round = 1; round <= 3; round++) {
  rooms.onMessage(tPlayers[1], { t: "finish", place: 1, time: 60 + round });
  rooms.onMessage(tPlayers[0], { t: "finish", place: 2, time: 62 + round });
  for (let i = 2; i < 8; i++)
    rooms.onMessage(tPlayers[i], { t: "finish", place: i + 1, time: 65 + i });
  if (round < 3) {
    rooms.onMessage(tHost, { t: "nextRound" });
    const nextSt = tHost.inbox.filter((m) => m.t === "start").at(-1);
    if (nextSt.tourney.round !== round + 1) throw new Error("nextRound gagal ke " + (round + 1));
  }
}
const tEnd = tHost.inbox.find((m) => m.t === "tourneyEnd");
if (!tEnd || tEnd.tourney.champion?.name !== "P2" || tEnd.tourney.champion?.points !== 30)
  throw new Error("tourneyEnd juara salah: " + JSON.stringify(tEnd?.tourney?.champion));

// 3. Tes Mode Tim 4v4 + Ganti Tim + Relay team di `use`
const mHost = mk(), mGuest = mk();
rooms.onMessage(mHost, { t: "create", name: "RED1", pilot: 0, course: 4, mode: "team4" });
const mw = mHost.inbox.find((m) => m.t === "welcome");
rooms.onMessage(mGuest, { t: "join", code: mw.code, name: "BLU1", pilot: 1 });
const lobTeam1 = mHost.inbox.filter((m) => m.t === "lobby").at(-1);
if (lobTeam1.players[0].team !== 0 || lobTeam1.players[1].team !== 1)
  throw new Error("auto-balance tim gagal");
rooms.onMessage(mGuest, { t: "team", team: 0 });
const lobTeam2 = mHost.inbox.filter((m) => m.t === "lobby").at(-1);
if (lobTeam2.players[1].team !== 0) throw new Error("ganti tim gagal");
rooms.onMessage(mGuest, { t: "ready", ready: true });
rooms.onMessage(mHost, { t: "start" });
rooms.onMessage(mGuest, { t: "use", item: "ROKET", d: 100 });
const useMsg = mHost.inbox.find((m) => m.t === "use");
if (!useMsg || useMsg.team !== 0) throw new Error("team di pesan use tidak diteruskan");

// 4. Tes Mode Boss Naga Co-op (shared HP & defeat)
const bHost = mk(), bGuest = mk();
rooms.onMessage(bHost, { t: "create", name: "HERO1", pilot: 0, course: 4, mode: "boss" });
const bw = bHost.inbox.find((m) => m.t === "welcome");
rooms.onMessage(bGuest, { t: "join", code: bw.code, name: "HERO2", pilot: 2 });
rooms.onMessage(bGuest, { t: "ready", ready: true });
rooms.onMessage(bHost, { t: "start" });
const bStart = bHost.inbox.filter((m) => m.t === "start").at(-1);
if (!bStart?.boss || bStart.boss.maxHp !== 700)
  throw new Error("boss maxHp 2 pemain harus 700, dapat " + bStart?.boss?.maxHp);
for (let i = 0; i < 4; i++) rooms.onMessage(bHost, { t: "bossHit", dmg: 100 });
for (let i = 0; i < 3; i++) rooms.onMessage(bGuest, { t: "bossHit", dmg: 100 });
const bLast = bHost.inbox.filter((m) => m.t === "bossState").at(-1);
if (!bLast || bLast.hp !== 0 || !bLast.defeated)
  throw new Error("boss defeat sync gagal: " + JSON.stringify(bLast));

// 5. Tes Global Leaderboard REST API (GET & POST + akumulasi poin & bestTime + filter course)
const post1 = await rooms.fetch(
  new Request("https://osakatora.cv/sora-rush/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: "u1", name: "REY", time: 92.45, points: 100, course: 4, mode: "race", won: true,
    }),
  }),
);
const r1 = await post1.json();
if (!r1.ok || r1.rank !== 1 || r1.entry.points !== 100) throw new Error("leaderboard post 1 gagal");
const post2 = await rooms.fetch(
  new Request("https://osakatora.cv/sora-rush/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: "u2", name: "AOI", time: 88.12, points: 160, course: 4, mode: "boss", won: true,
    }),
  }),
);
const r2 = await post2.json();
if (!r2.ok || r2.rank !== 1 || r2.top[0].name !== "AOI") throw new Error("leaderboard ranking poin gagal");
// Kirim lagi u1 dengan waktu lebih cepat & tambah poin -> harus akumulasi & salip #1
await rooms.fetch(
  new Request("https://osakatora.cv/sora-rush/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: "u1", name: "REY", time: 85.0, points: 120, course: 4, mode: "tourney", won: true,
    }),
  }),
);
const getTop = await (
  await rooms.fetch(new Request("https://osakatora.cv/sora-rush/api/leaderboard?sort=points&course=4"))
).json();
if (!getTop.ok || getTop.top[0].name !== "REY" || getTop.top[0].points !== 220 || getTop.top[0].bestTime !== 85)
  throw new Error("leaderboard akumulasi/filter gagal: " + JSON.stringify(getTop.top[0]));

// 6. Tes SQLite adapter DO (mock state.storage.sql)
const sqlRows = new Map();
const mockSql = {
  exec(q, ...args) {
    if (q.includes("CREATE TABLE")) return { toArray: () => [] };
    if (q.includes("INSERT INTO leaderboard")) {
      const [id, name, points, bestTime, races, wins, course, mode, updatedAt] = args;
      sqlRows.set(id, { id, name, points, bestTime, races, wins, course, mode, updatedAt });
      return { toArray: () => [] };
    }
    if (q.includes("WHERE id = ?")) {
      const row = sqlRows.get(args[0]);
      return { toArray: () => (row ? [row] : []) };
    }
    if (q.includes("WHERE course = ?")) {
      return { toArray: () => [...sqlRows.values()].filter((r) => r.course === args[0]) };
    }
    return { toArray: () => [...sqlRows.values()] };
  },
};
const sqlRooms = new mod.SoraRooms({ storage: { sql: mockSql } }, {});
const sp = await (
  await sqlRooms.fetch(
    new Request("https://osakatora.cv/sora-rush/api/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "sql1", name: "KAZE", time: 79.5, points: 180, course: 4, mode: "boss", won: true }),
    }),
  )
).json();
if (!sp.ok || sqlRows.size !== 1 || sqlRows.get("sql1").points !== 180)
  throw new Error("SQLite DO persistence gagal");

// 7. Tes Protokol Mode SOCIAL ISLAND (create, join 2 client, start tanpa countdown, state sync, emote, chat, late join, resume)
const sHost = mk(), sGuest1 = mk(), sLate = mk();
rooms.onMessage(sHost, { t: "create", name: "ISLAND1", pilot: 0, course: 0, mode: "social", skin: 2, veh: 14 });
const sw = sHost.inbox.find((m) => m.t === "welcome");
if (!sw || sw.mode !== "social") throw new Error("create mode social gagal");
rooms.onMessage(sGuest1, { t: "join", code: sw.code, name: "ISLAND2", pilot: 3, skin: 4, veh: 16 });
if (!sGuest1.inbox.find((m) => m.t === "welcome" && m.mode === "social"))
  throw new Error("guest1 gagal masuk room social");
// Host langsung mulai Social Island tanpa harus tunggu guest siap & tanpa countdown balap (delay === 0)
rooms.onMessage(sHost, { t: "start" });
const sStartHost = sHost.inbox.find((m) => m.t === "start");
const sStartG1 = sGuest1.inbox.find((m) => m.t === "start");
if (!sStartHost || !sStartG1 || sStartHost.mode !== "social" || sStartHost.delay !== 0)
  throw new Error("start social harus delay 0 & mode social: " + JSON.stringify(sStartHost));
// Sinkron posisi/heading/act free-roam di island
rooms.onMessage(sHost, { t: "state", social: 1, sx: 12.5, sz: -18.2, sy: 0.65, yaw: 1.4, v: 11.2, steer: 0.3, act: 1 });
const sStateOnG1 = sGuest1.inbox.find((m) => m.t === "state" && m.social === 1);
if (!sStateOnG1 || Math.abs(sStateOnG1.sx - 12.5) > 0.01 || Math.abs(sStateOnG1.sz + 18.2) > 0.01)
  throw new Error("state sync social gagal: " + JSON.stringify(sStateOnG1));
// Emot & chat cepat tersinkron
rooms.onMessage(sGuest1, { t: "emote", e: 9 });
if (!sHost.inbox.find((m) => m.t === "emote" && m.e === 9))
  throw new Error("emote social gagal");
rooms.onMessage(sGuest1, { t: "chat", q: 1, text: "Ayo foto bareng!" });
const sChat = sHost.inbox.find((m) => m.t === "chat");
if (!sChat || sChat.text !== "Ayo foto bareng!")
  throw new Error("chat social gagal: " + JSON.stringify(sChat));
// Late join: pemain ke-3 masuk saat island sudah berjalan -> harus diizinkan & langsung dapat start + posisi pemain lain!
rooms.onMessage(sLate, { t: "join", code: sw.code, name: "SUSUL", pilot: 5, skin: 8, veh: 15 });
const sLateWel = sLate.inbox.find((m) => m.t === "welcome");
const sLateStart = sLate.inbox.find((m) => m.t === "start");
if (!sLateWel || !sLateStart || sLateStart.mode !== "social" || sLateStart.delay !== 0)
  throw new Error("late join social gagal: " + JSON.stringify(sLate.inbox));
const hostPosSnap = sLateStart.socialStates?.find((st) => st.id === sHost.id);
if (!hostPosSnap || Math.abs(hostPosSnap.sx - 12.5) > 0.01)
  throw new Error("socialStates untuk late join tidak berisi posisi host: " + JSON.stringify(sLateStart.socialStates));
// Reconnect / resume ke Social Island yang sedang berjalan
const sGuest1Re = mk();
rooms.onMessage(sGuest1Re, { t: "join", code: sw.code, name: "ISLAND2", resumeId: sGuest1.id });
if (!sGuest1Re.inbox.find((m) => m.t === "start" && m.mode === "social"))
  throw new Error("resume ke Social Island yang sedang jalan tidak langsung masuk island");

// 8. Tes Koordinat Distrik Jauh Social Island (perluasan radius ~62 + Rumah Pohon bertingkat y=7.4)
rooms.onMessage(sHost, {
  t: "state",
  social: 1,
  sx: 58.5,
  sz: -54.2,
  sy: 7.45,
  yaw: 2.1,
  v: 14.2,
  steer: -0.2,
  act: 3,
});
// Tunggu >45ms atau bypass throttle dengan klien berbeda (sLate)
rooms.onMessage(sLate, {
  t: "state",
  social: 1,
  sx: -56.4,
  sz: 48.8,
  sy: 12.6,
  yaw: -1.2,
  v: 18,
  steer: 0.5,
  act: 2,
});
const farState = sHost.inbox.find(
  (m) => m.t === "state" && m.social === 1 && Math.abs(m.sx + 56.4) < 0.01 && Math.abs(m.sz - 48.8) < 0.01 && Math.abs(m.sy - 12.6) < 0.01,
);
if (!farState)
  throw new Error("koordinat distrik jauh Social Island ter-clamp/gagal: " + JSON.stringify(sHost.inbox.filter((m) => m.t === "state")));

// 9. Tes Voice WebRTC Signaling Relay (HANYA ke peer tujuan, BUKAN broadcast!) + indikator bicara
const vHost = mk(), vPeerA = mk(), vPeerB = mk();
rooms.onMessage(vHost, { t: "create", name: "VHOST", pilot: 0, mode: "social" });
const vw = vHost.inbox.find((m) => m.t === "welcome");
rooms.onMessage(vPeerA, { t: "join", code: vw.code, name: "VPEERA", pilot: 1 });
rooms.onMessage(vPeerB, { t: "join", code: vw.code, name: "VPEERB", pilot: 2 });
rooms.onMessage(vHost, { t: "rtc", to: vPeerA.id, kind: "offer", data: { sdp: "v=0-offer-secret" } });
const gotOfferA = vPeerA.inbox.find((m) => m.t === "rtc" && m.kind === "offer" && m.from === vHost.id);
const leakedOfferB = vPeerB.inbox.find((m) => m.t === "rtc");
if (!gotOfferA || gotOfferA.data?.sdp !== "v=0-offer-secret")
  throw new Error("rtc offer tidak sampai ke peer tujuan");
if (leakedOfferB)
  throw new Error("rtc signaling BOCOR broadcast ke peer lain!");
rooms.onMessage(vPeerA, { t: "rtc", to: vHost.id, kind: "answer", data: { sdp: "v=0-answer" } });
if (!vHost.inbox.find((m) => m.t === "rtc" && m.kind === "answer" && m.from === vPeerA.id))
  throw new Error("rtc answer tidak sampai ke host");
rooms.onMessage(vHost, { t: "voice", speaking: true });
if (!vPeerA.inbox.find((m) => m.t === "voice" && m.id === vHost.id && m.speaking === true))
  throw new Error("indikator voice speaking tidak tersebar ke room");

// 10. Tes Guild (buat -> kode keluar -> gabung kode salah ditolak -> gabung kode benar -> badge di room)
const gCreateRes = await rooms.fetch(
  new Request("https://osakatora.cv/sora-rush/api/guild", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "create",
      playerId: "gp1",
      playerName: "REY",
      name: "SAKURA KNIGHT",
      color: "#ffcb54",
    }),
  }),
);
const gCreated = await gCreateRes.json();
if (!gCreated.ok || !gCreated.guild?.code || gCreated.guild.name !== "SAKURA KNIGHT")
  throw new Error("guild create gagal: " + JSON.stringify(gCreated));
const gCode = gCreated.guild.code;
const gWrongRes = await rooms.fetch(
  new Request("https://osakatora.cv/sora-rush/api/guild", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "join", playerId: "gp2", playerName: "AOI", code: "ZZZZZ" }),
  }),
);
if (gWrongRes.status !== 404 || (await gWrongRes.json()).ok)
  throw new Error("gabung guild kode salah harus ditolak");
const gJoinRes = await rooms.fetch(
  new Request("https://osakatora.cv/sora-rush/api/guild", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "join", playerId: "gp2", playerName: "AOI", code: gCode }),
  }),
);
const gJoined = await gJoinRes.json();
if (!gJoined.ok || gJoined.guild.members.length !== 2)
  throw new Error("gabung guild kode benar gagal: " + JSON.stringify(gJoined));
// Sync badge guild di room WS
rooms.onMessage(vHost, { t: "guild", guild: { code: gCode, name: gCreated.guild.name, color: gCreated.guild.color } });
const lobWithGuild = vPeerA.inbox.filter((m) => m.t === "lobby").at(-1);
if (lobWithGuild?.players.find((p) => p.id === vHost.id)?.guild?.name !== "SAKURA KNIGHT")
  throw new Error("badge guild tidak tampil di lobby room");

// 11. Tes Trade Antar Pemain (accept -> saldo & skin berpindah + anti-dobel; reject -> tetap; koin lebih -> ditolak; leave -> batal)
const trA = mk(), trB = mk();
rooms.onMessage(trA, {
  t: "create",
  name: "TRADER_A",
  pilot: 0,
  mode: "social",
  coins: 200,
  unlockedChars: [0, 1, 2, 3, 4, 8], // 4 = HUTAN (berbayar)
  unlockedVehs: [0, 1, 2, 3, 14, 15],
});
const trW = trA.inbox.find((m) => m.t === "welcome");
rooms.onMessage(trB, {
  t: "join",
  code: trW.code,
  name: "TRADER_B",
  pilot: 1,
  coins: 120,
  unlockedChars: [0, 1, 2, 3, 8],
  unlockedVehs: [0, 1, 2, 3, 14, 15],
});
// 11a. Offer melebihi saldo harus ditolak
rooms.onMessage(trA, { t: "tradeOffer", to: trB.id, coins: 999 });
if (!trA.inbox.find((m) => m.t === "tradeError"))
  throw new Error("trade melebihi saldo koin harus ditolak");
// 11b. Offer valid -> reject -> saldo tidak berubah
rooms.onMessage(trA, { t: "tradeOffer", to: trB.id, coins: 50 });
const trInc1 = trB.inbox.find((m) => m.t === "tradeIncoming");
if (!trInc1?.trade?.id) throw new Error("tradeIncoming 1 tidak sampai");
rooms.onMessage(trB, { t: "tradeRespond", tradeId: trInc1.trade.id, accept: false });
const trRej = trA.inbox.find((m) => m.t === "tradeDone" && m.tradeId === trInc1.trade.id);
if (!trRej || trRej.accepted !== false) throw new Error("trade reject gagal");
// 11c. Offer koin + skin -> accept -> saldo & skin berpindah benar + anti-dobel accept ditolak!
rooms.onMessage(trA, {
  t: "tradeOffer",
  to: trB.id,
  coins: 80,
  skinKind: "char",
  skinId: 4,
  wantCoins: 20,
});
const trInc2 = trB.inbox.filter((m) => m.t === "tradeIncoming").at(-1);
if (!trInc2?.trade?.id) throw new Error("tradeIncoming 2 tidak sampai");
rooms.onMessage(trB, { t: "tradeRespond", tradeId: trInc2.trade.id, accept: true });
const trDone = trA.inbox.find((m) => m.t === "tradeDone" && m.tradeId === trInc2.trade.id && m.accepted === true);
if (!trDone || trDone.fromCoins !== 140 || trDone.toCoins !== 180)
  throw new Error("trade accept saldo salah: " + JSON.stringify(trDone));
// Anti-dobel: accept ulang tradeId yang sama harus ditolak!
const errBeforeDup = trB.inbox.filter((m) => m.t === "tradeError").length;
rooms.onMessage(trB, { t: "tradeRespond", tradeId: trInc2.trade.id, accept: true });
if (trB.inbox.filter((m) => m.t === "tradeError").length <= errBeforeDup)
  throw new Error("anti-dobel accept trade gagal");
// Anti-dobel skin: trA sudah kehilangan skin char 4, tidak bisa tawarkan lagi
const errBeforeSkin = trA.inbox.filter((m) => m.t === "tradeError").length;
rooms.onMessage(trA, { t: "tradeOffer", to: trB.id, coins: 0, skinKind: "char", skinId: 4 });
if (trA.inbox.filter((m) => m.t === "tradeError").length <= errBeforeSkin)
  throw new Error("skin yang sudah ditukar tidak boleh ditawarkan lagi");
// 11d. Pending trade dibatalkan otomatis saat peer keluar
rooms.onMessage(trA, { t: "tradeOffer", to: trB.id, coins: 30 });
const trInc3 = trB.inbox.filter((m) => m.t === "tradeIncoming").at(-1);
rooms.leaveRoom(trA, true);
if (!trB.inbox.find((m) => m.t === "tradeCancelled" && m.tradeId === trInc3.trade.id))
  throw new Error("pending trade tidak batal saat pengirim keluar");

console.log(
  "OK cloudflare/test.mjs LULUS: 8-player/reject-9th/Fuji-course4/tourney-3round/team4-switch/boss-coop/leaderboard-API+SQLite/SOCIAL-ISLAND(far-districts+lateJoin+resume)/VOICE-RTC-targeted/GUILD/TRADE(accept+reject+insufficient+anti-double+cancel)",
);
