// Sora Rush mabar server: static dist/ + WebSocket rooms (maks 8 pemain,
// mode balap/tim/turnamen/boss) + Rank Global API (/api/leaderboard).
// Run: node server.mjs [port]   (default 8097, env PORT wins)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT || process.argv[2] || 8097);
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "dist");
const MAX_PLAYERS = 8;
const MAX_COURSE = 4; // 0..4 (termasuk Fuji Malam)
const MODES = ["race", "team2", "team4", "tourney", "boss", "social"];
const TOURNEY_PTS = [10, 8, 6, 5, 4, 3, 2, 1];
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".glb": "model/gltf-binary",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const cleanName = (n) =>
  String(n || "").replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 12).toUpperCase() ||
  "PEMAIN";
const cleanChat = (s) =>
  String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 28);
const cleanId = (s) =>
  String(s || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) ||
  randomUUID().slice(0, 12);
const clampNum = (v, lo, hi) =>
  Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : 0;

// --- Global Leaderboard (in-memory di server lokal, struktur sama persis Cloudflare DO) ---
const leaderboard = new Map();
function lbList(sort = "points", courseFilter = null) {
  let rows = [...leaderboard.values()];
  if (courseFilter !== null) rows = rows.filter((e) => e.course === courseFilter);
  rows.sort((a, b) =>
    sort === "time"
      ? (a.bestTime || 99999) - (b.bestTime || 99999) || b.points - a.points
      : b.points - a.points || (a.bestTime || 99999) - (b.bestTime || 99999),
  );
  return rows.slice(0, 30);
}
function lbSubmit(body) {
  const id = cleanId(body.id);
  const name = cleanName(body.name);
  const pts = clampNum(body.points, 0, 500) | 0;
  const rawTime = Number(body.time);
  const time = Number.isFinite(rawTime) && rawTime >= 5 && rawTime <= 3600 ? +rawTime.toFixed(2) : 0;
  const course = clampNum(body.course, 0, MAX_COURSE) | 0;
  const mode = MODES.includes(body.mode) && body.mode !== "social" ? body.mode : "race";
  const won = body.won ? 1 : 0;
  const prev = leaderboard.get(id);
  const improvedTime = time > 0 && (!prev || !prev.bestTime || time < prev.bestTime);
  const entry = {
    id,
    name,
    points: (prev ? prev.points : 0) + pts,
    bestTime: improvedTime ? time : prev ? prev.bestTime : time,
    races: (prev ? prev.races : 0) + 1,
    wins: (prev ? prev.wins : 0) + won,
    course: improvedTime ? course : prev ? prev.course : course,
    mode,
    updatedAt: Date.now(),
  };
  leaderboard.set(id, entry);
  const top = lbList("points", null);
  const rank = top.findIndex((e) => e.id === id) + 1;
  return { ok: true, rank: rank || top.length + 1, entry, top };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (ch) => {
      raw += ch;
      if (raw.length > 32768) {
        req.destroy();
        reject(new Error("too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/healthz")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: true, rooms: rooms.size, maxPlayers: MAX_PLAYERS, maps: 5 }));
    }
    if (path.endsWith("/api/leaderboard")) {
      if (req.method === "GET") {
        const sort = url.searchParams.get("sort") === "time" ? "time" : "points";
        const cParam = url.searchParams.get("course");
        const courseFilter =
          cParam !== null && cParam !== "all" && cParam !== ""
            ? clampNum(cParam, 0, MAX_COURSE) | 0
            : null;
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        return res.end(JSON.stringify({ ok: true, top: lbList(sort, courseFilter), updatedAt: Date.now() }));
      }
      if (req.method === "POST") {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          res.writeHead(400, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ ok: false, msg: "JSON tidak valid" }));
        }
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        return res.end(JSON.stringify(lbSubmit(body)));
      }
      res.writeHead(405, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false }));
    }
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": TYPES[extname(file)] || "application/octet-stream",
      "Cache-Control": file.endsWith("index.html")
        ? "no-cache"
        : "public,max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? null : body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("404");
  }
});

// --- Minimal RFC6455 WebSocket (text frames, ping/pong, close) ---
function wsAccept(req, socket) {
  const key = req.headers["sec-websocket-key"];
  if (!key) return socket.destroy();
  const accept = createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
    .digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n" +
      "Connection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n",
  );
  socket.setNoDelay(true);
  let buf = Buffer.alloc(0);
  let frags = [];
  const send = (obj) => {
    if (socket.destroyed) return;
    const data = Buffer.from(JSON.stringify(obj));
    const head =
      data.length < 126
        ? Buffer.from([0x81, data.length])
        : data.length < 65536
          ? Buffer.from([0x81, 126, data.length >> 8, data.length & 255])
          : (() => {
              const h = Buffer.alloc(10);
              h[0] = 0x81; h[1] = 127;
              h.writeBigUInt64BE(BigInt(data.length), 2);
              return h;
            })();
    socket.write(Buffer.concat([head, data]));
  };
  const client = { id: randomUUID().slice(0, 8), send, room: null, alive: true };
  socket.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2)); off = 10;
      }
      if (len > 65536) return socket.destroy();
      const masked = buf[1] & 0x80;
      if (buf.length < off + (masked ? 4 : 0) + len) return;
      let payload = buf.subarray(off + (masked ? 4 : 0), off + (masked ? 4 : 0) + len);
      if (masked) {
        const mask = buf.subarray(off, off + 4);
        payload = Buffer.from(payload.map((b, i) => b ^ mask[i % 4]));
      }
      buf = buf.subarray(off + (masked ? 4 : 0) + len);
      if (op === 8) return socket.end();
      if (op === 9) {
        const h = Buffer.from([0x8a, payload.length]);
        socket.write(Buffer.concat([h, payload]));
        continue;
      }
      if (op === 10) { client.alive = true; continue; }
      frags.push(payload);
      if (!fin) continue;
      const text = Buffer.concat(frags).toString("utf8");
      frags = [];
      let msg;
      try { msg = JSON.parse(text); } catch { continue; }
      onMessage(client, msg);
    }
  });
  const drop = () => leaveRoom(client);
  socket.on("close", drop);
  socket.on("error", drop);
  client.ping = () => { if (!socket.destroyed) socket.write(Buffer.from([0x89, 0])); };
  client.kill = () => socket.destroy();
  return client;
}

// --- Rooms ---
const rooms = new Map();
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => {
  for (;;) {
    let c = "";
    for (let i = 0; i < 5; i++)
      c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
};
function balancedTeam(room) {
  let red = 0, blue = 0;
  for (const p of room.players.values()) {
    if (p.team === 1) blue++;
    else red++;
  }
  return red <= blue ? 0 : 1;
}
function tourneySnapshot(room) {
  if (!room.tourney) return null;
  const t = room.tourney;
  const standings = [...room.players.values()]
    .map((p) => ({
      id: p.id,
      name: p.name,
      pilot: p.pilot,
      points: t.scores[p.id] || 0,
      finished: t.finished.has(p.id),
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  return {
    round: t.round,
    totalRounds: t.totalRounds,
    courses: t.courses,
    standings,
    finishedCount: t.finished.size,
    totalPlayers: [...room.players.values()].filter((p) => !p.disconnected).length,
    champion: t.champion,
  };
}
function bossSnapshot(room) {
  if (!room.boss) return null;
  return { hp: room.boss.hp, maxHp: room.boss.maxHp, defeated: room.boss.defeated };
}
function socialSnapshot(room) {
  if (room.mode !== "social") return null;
  const out = [];
  let idx = 0;
  for (const p of room.players.values()) {
    if (!p.social) {
      const ang = (idx * Math.PI * 2) / Math.max(1, room.players.size);
      p.social = {
        sx: +(Math.cos(ang) * 4.5).toFixed(2),
        sz: +(6 + Math.sin(ang) * 4.5).toFixed(2),
        sy: 0,
        yaw: Math.PI,
        v: 0,
        steer: 0,
        act: 0,
      };
    }
    out.push({ id: p.id, ...p.social });
    idx++;
  }
  return out;
}
function lobby(room) {
  return {
    t: "lobby",
    ver: room.ver || 1,
    code: room.code,
    hostId: room.hostId,
    course: room.course,
    mode: room.mode || "race",
    maxPlayers: MAX_PLAYERS,
    started: room.started,
    tourney: tourneySnapshot(room),
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      pilot: p.pilot,
      ready: p.ready,
      skin: p.skin ?? -1,
      veh: p.veh ?? -1,
      team: p.team ?? 0,
      disc: !!p.disconnected,
    })),
  };
}
function broadcast(room, msg, exceptId) {
  for (const p of room.players.values())
    if (p.id !== exceptId) p.client.send(msg);
}
function joinRoom(client, room, msg) {
  leaveRoom(client, true);
  client.room = room;
  room.players.set(client.id, {
    id: client.id,
    client,
    name: cleanName(msg.name),
    pilot: clampNum(msg.pilot, 0, 5) | 0,
    ready: false,
    lastState: 0,
    skin: clampNum(msg.skin, -1, 13) | 0,
    veh: clampNum(msg.veh, -1, 17) | 0,
    team: balancedTeam(room),
  });
  room.ver = (room.ver || 0) + 1;
  room.touched = Date.now();
  client.send({ ...lobby(room), t: "welcome", id: client.id });
  broadcast(room, lobby(room), client.id);
}
function sweep(room) {
  const now = Date.now();
  let changed = false;
  for (const p of [...room.players.values()])
    if (p.disconnected && now - p.disconnected > 45000) {
      room.players.delete(p.id);
      changed = true;
      if (room.hostId === p.id && room.players.size)
        room.hostId = room.players.keys().next().value;
      broadcast(room, { t: "left", id: p.id });
    }
  if (!room.players.size) rooms.delete(room.code);
  else if (changed) {
    room.ver = (room.ver || 0) + 1;
    broadcast(room, lobby(room));
  }
}
function leaveRoom(client, immediate = false) {
  const room = client.room;
  if (!room) return;
  client.room = null;
  const me = room.players.get(client.id);
  if (!me || me.client !== client) return;
  if (!immediate) {
    me.disconnected = Date.now();
    room.ver = (room.ver || 0) + 1;
    broadcast(room, lobby(room));
    setTimeout(() => sweep(room), 46000);
    return;
  }
  room.players.delete(client.id);
  if (!room.players.size) return rooms.delete(room.code);
  if (room.hostId === client.id)
    room.hostId = room.players.keys().next().value;
  room.ver = (room.ver || 0) + 1;
  broadcast(room, { t: "left", id: client.id });
  broadcast(room, lobby(room));
}
function startMatch(room, continueTourney = false) {
  const activeCount = Math.max(
    1,
    [...room.players.values()].filter((p) => !p.disconnected).length,
  );
  if (room.mode === "tourney") {
    if (!continueTourney || !room.tourney || room.tourney.champion) {
      const c0 = room.course;
      const courses = [c0, (c0 + 1) % 5, (c0 + 2) % 5];
      const scores = {};
      for (const p of room.players.values()) scores[p.id] = 0;
      room.tourney = {
        round: 1,
        totalRounds: 3,
        courses,
        scores,
        finished: new Set(),
        champion: null,
      };
    } else {
      room.tourney.round = Math.min(room.tourney.totalRounds, room.tourney.round + 1);
      room.tourney.finished = new Set();
      room.course = room.tourney.courses[room.tourney.round - 1] ?? room.course;
      for (const p of room.players.values())
        if (room.tourney.scores[p.id] === undefined) room.tourney.scores[p.id] = 0;
    }
  } else {
    room.tourney = null;
  }
  if (room.mode === "boss") {
    const maxHp = 400 + activeCount * 150;
    room.boss = { hp: maxHp, maxHp, defeated: false };
  } else {
    room.boss = null;
  }
  room.started = true;
  room.ver = (room.ver || 0) + 1;
  room.touched = Date.now();
  const delay = room.mode === "social" ? 0 : 600;
  broadcast(room, {
    t: "start",
    course: room.course,
    mode: room.mode,
    delay,
    at: Date.now() + delay,
    players: lobby(room).players,
    tourney: tourneySnapshot(room),
    boss: bossSnapshot(room),
    socialStates: socialSnapshot(room),
  });
}

function onMessage(client, msg) {
  const room = client.room;
  const me = room?.players.get(client.id);
  switch (msg.t) {
    case "create": {
      const r = {
        code: newCode(),
        hostId: client.id,
        course: clampNum(msg.course, 0, MAX_COURSE) | 0,
        mode: MODES.includes(msg.mode) ? msg.mode : "race",
        started: false,
        ver: 1,
        players: new Map(),
        tourney: null,
        boss: null,
        touched: Date.now(),
      };
      rooms.set(r.code, r);
      joinRoom(client, r, msg);
      break;
    }
    case "join": {
      const r = rooms.get(String(msg.code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
      if (!r) return client.send({ t: "error", msg: "Room tidak ditemukan" });
      const resume = msg.resumeId && r.players.get(String(msg.resumeId));
      if (resume) {
        leaveRoom(client, true);
        client.id = resume.id;
        client.room = r;
        resume.client = client;
        resume.disconnected = 0;
        resume.name = cleanName(msg.name) || resume.name;
        if (msg.pilot !== undefined) resume.pilot = clampNum(msg.pilot, 0, 5) | 0;
        if (msg.skin !== undefined) resume.skin = clampNum(msg.skin, -1, 13) | 0;
        if (msg.veh !== undefined) resume.veh = clampNum(msg.veh, -1, 17) | 0;
        r.ver = (r.ver || 0) + 1;
        r.touched = Date.now();
        client.send({ ...lobby(r), t: "welcome", id: client.id });
        broadcast(r, lobby(r), client.id);
        if (r.started && r.mode === "social") {
          client.send({
            t: "start",
            course: r.course,
            mode: "social",
            delay: 0,
            at: Date.now(),
            players: lobby(r).players,
            tourney: null,
            boss: null,
            socialStates: socialSnapshot(r),
          });
        }
        break;
      }
      if (r.started && r.mode !== "social")
        return client.send({ t: "error", msg: "Balapan sudah mulai" });
      if (r.players.size >= MAX_PLAYERS)
        return client.send({ t: "error", msg: `Room penuh (${MAX_PLAYERS})` });
      joinRoom(client, r, msg);
      if (r.started && r.mode === "social") {
        client.send({
          t: "start",
          course: r.course,
          mode: "social",
          delay: 0,
          at: Date.now(),
          players: lobby(r).players,
          tourney: null,
          boss: null,
          socialStates: socialSnapshot(r),
        });
      }
      break;
    }
    case "ping":
      if (room) sweep(room);
      client.send({
        t: "pong",
        ver: room?.ver || 0,
        started: !!room?.started,
        ids: room ? [...room.players.keys()] : [],
      });
      break;
    case "sync":
      if (me) client.send(lobby(room));
      break;
    case "ready":
      if (me) {
        me.ready = !!msg.ready;
        room.ver = (room.ver || 0) + 1;
        broadcast(room, lobby(room));
      }
      break;
    case "pilot":
      if (me && (!room.started || room.mode === "social")) {
        me.pilot = clampNum(msg.pilot, 0, 5) | 0;
        me.skin = clampNum(msg.skin, -1, 13) | 0;
        me.veh = clampNum(msg.veh, -1, 17) | 0;
        room.ver = (room.ver || 0) + 1;
        broadcast(room, lobby(room));
      }
      break;
    case "team":
      if (me && !room.started) {
        me.team = msg.team === 0 || msg.team === 1 ? msg.team : me.team ? 0 : 1;
        room.ver = (room.ver || 0) + 1;
        broadcast(room, lobby(room));
      }
      break;
    case "mode":
      if (me && room.hostId === client.id && !room.started && MODES.includes(msg.mode)) {
        room.mode = msg.mode;
        room.tourney = null;
        room.boss = null;
        if (room.mode === "team2" || room.mode === "team4") {
          let idx = 0;
          for (const p of room.players.values()) p.team = idx++ % 2;
        }
        room.ver = (room.ver || 0) + 1;
        broadcast(room, lobby(room));
      }
      break;
    case "course":
      if (me && room.hostId === client.id && !room.started) {
        room.course = clampNum(msg.course, 0, MAX_COURSE) | 0;
        room.ver = (room.ver || 0) + 1;
        broadcast(room, lobby(room));
      }
      break;
    case "start": {
      if (!me || room.hostId !== client.id || room.started) break;
      const others = [...room.players.values()].filter((p) => p.id !== client.id);
      if (room.mode !== "social" && others.some((p) => !p.ready))
        return client.send({ t: "error", msg: "Ada pemain belum siap" });
      startMatch(room, false);
      break;
    }
    case "nextRound": {
      if (!me || room.hostId !== client.id || room.mode !== "tourney" || !room.tourney)
        break;
      if (room.tourney.round >= room.tourney.totalRounds) break;
      room.rematch?.clear();
      for (const p of room.players.values()) p.ready = false;
      startMatch(room, true);
      break;
    }
    case "finish": {
      if (!me || !room.started) break;
      if (room.mode === "tourney" && room.tourney && !room.tourney.finished.has(client.id)) {
        const t = room.tourney;
        t.finished.add(client.id);
        const place = clampNum(msg.place || t.finished.size, 1, MAX_PLAYERS) | 0;
        const pts = TOURNEY_PTS[place - 1] ?? 1;
        t.scores[client.id] = (t.scores[client.id] || 0) + pts;
        const activeIds = [...room.players.values()]
          .filter((p) => !p.disconnected)
          .map((p) => p.id);
        const allDone = activeIds.every((id) => t.finished.has(id));
        if (allDone && t.round >= t.totalRounds) {
          const snap = tourneySnapshot(room);
          t.champion = snap.standings[0] || null;
          room.started = false;
          room.ver = (room.ver || 0) + 1;
          broadcast(room, { t: "tourneyEnd", tourney: tourneySnapshot(room) });
        } else {
          broadcast(room, { t: "tourneyUpdate", tourney: tourneySnapshot(room) });
        }
      }
      break;
    }
    case "bossHit": {
      if (!me || !room.started || !room.boss || room.boss.defeated) break;
      const dmg = clampNum(msg.dmg, 1, 200) | 0;
      room.boss.hp = Math.max(0, room.boss.hp - dmg);
      if (room.boss.hp <= 0) room.boss.defeated = true;
      broadcast(room, {
        t: "bossState",
        hp: room.boss.hp,
        maxHp: room.boss.maxHp,
        defeated: room.boss.defeated,
        by: me.name,
      });
      break;
    }
    case "state": {
      if (!me || !room.started) break;
      const now = Date.now();
      if (now - me.lastState < 40) break;
      me.lastState = now;
      if (room.mode === "social" || msg.social) {
        const st = {
          sx: clampNum(msg.sx, -120, 120),
          sz: clampNum(msg.sz, -120, 120),
          sy: clampNum(msg.sy, -10, 40),
          yaw: clampNum(msg.yaw, -7, 7),
          v: clampNum(msg.v, 0, 120),
          steer: clampNum(msg.steer, -1, 1),
          act: clampNum(msg.act, 0, 4) | 0,
        };
        me.social = st;
        broadcast(
          room,
          { t: "state", id: client.id, social: 1, ...st },
          client.id,
        );
        break;
      }
      broadcast(
        room,
        {
          t: "state",
          id: client.id,
          d: clampNum(msg.d, -50, 20000),
          x: clampNum(msg.x, -8, 8),
          v: clampNum(msg.v, 0, 300),
          steer: clampNum(msg.steer, -1, 1),
          drift: clampNum(msg.drift, 0, 2),
          turbo: clampNum(msg.turbo, 0, 3),
          slow: clampNum(msg.slow, 0, 2),
          shield: clampNum(msg.shield, 0, 7),
          air: clampNum(msg.air, 0, 6),
          jump: clampNum(msg.jump, 0, 2),
          item: ["TURBO", "PERISAI", "PUSARAN", "ROKET", "MAGNET", ""].includes(msg.item)
            ? msg.item
            : "",
          magnet: clampNum(msg.magnet, 0, 8),
          coins: clampNum(msg.coins, 0, 999) | 0,
          rocket: clampNum(msg.rocket, 0, 1),
          finished: clampNum(msg.finished, 0, 3600),
        },
        client.id,
      );
      break;
    }
    case "use":
      if (me && room.started)
        broadcast(
          room,
          {
            t: "use",
            id: client.id,
            team: me.team ?? 0,
            item: ["TURBO", "PERISAI", "PUSARAN", "ROKET", "MAGNET"].includes(msg.item)
              ? msg.item
              : "",
            d: clampNum(msg.d, -50, 20000),
          },
          client.id,
        );
      break;
    case "emote":
      if (me)
        broadcast(room, { t: "emote", id: client.id, e: clampNum(msg.e, 0, 15) | 0 }, client.id);
      break;
    case "chat":
      if (me) {
        const text = cleanChat(msg.text);
        const q = clampNum(msg.q, -1, 15) | 0;
        if (text || q >= 0) {
          broadcast(room, { t: "chat", id: client.id, q, text }, client.id);
        }
      }
      break;
    case "rematch": {
      if (!me) break;
      room.rematch = room.rematch || new Set();
      room.rematch.add(client.id);
      const activeCount = [...room.players.values()].filter((p) => !p.disconnected).length;
      const total = Math.max(1, activeCount);
      broadcast(room, { t: "rematchVote", votes: room.rematch.size, total });
      if (room.rematch.size >= total) {
        room.rematch.clear();
        for (const pl of room.players.values()) pl.ready = false;
        const cont =
          room.mode === "tourney" &&
          room.tourney &&
          !room.tourney.champion &&
          room.tourney.round < room.tourney.totalRounds;
        startMatch(room, !!cont);
      }
      break;
    }
    case "again":
      if (me) {
        me.ready = false;
        room.rematch?.delete(client.id);
        if (room.hostId === client.id) {
          room.started = false;
          if (room.tourney?.champion) room.tourney = null;
        }
        room.ver = (room.ver || 0) + 1;
        broadcast(room, lobby(room));
      }
      break;
    case "leave":
      leaveRoom(client, true);
      break;
  }
}

server.on("upgrade", (req, socket) => {
  if (new URL(req.url, "http://x").pathname.endsWith("/ws")) wsAccept(req, socket);
  else socket.destroy();
});
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.touched > 30 * 60 * 1000 && !room.started) {
      for (const p of room.players.values()) p.client.kill();
      rooms.delete(code);
    }
    for (const p of room.players.values()) p.client.ping();
  }
}, 25000).unref();

server.listen(PORT, () =>
  console.log("sora-rush mabar http://127.0.0.1:" + PORT + " root=" + ROOT),
);
