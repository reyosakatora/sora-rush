// Sora Rush mabar server: static dist/ + WebSocket rooms. No dependencies.
// Run: node server.mjs [port]   (default 8097, env PORT wins)
// Behind nginx: location /sora-rush/ { proxy_pass http://127.0.0.1:8097/; ... ws upgrade ... }
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT || process.argv[2] || 8097);
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "dist");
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

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path === "/healthz") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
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
      if (op === 9) { // ping -> pong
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
const rooms = new Map(); // code -> {code, hostId, course, started, players:Map}
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => {
  for (;;) {
    let c = "";
    for (let i = 0; i < 5; i++)
      c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
};
const cleanName = (n) =>
  String(n || "").replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 12) ||
  "PEMAIN";
const clampNum = (v, lo, hi) =>
  Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : 0;

function lobby(room) {
  return {
    t: "lobby",
    code: room.code,
    hostId: room.hostId,
    course: room.course,
    started: room.started,
    players: [...room.players.values()].map((p) => ({
      id: p.id, name: p.name, pilot: p.pilot, ready: p.ready, skin: p.skin ?? -1, veh: p.veh ?? -1, disc: !!p.disconnected,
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
  });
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
        changed = true;
      if (room.hostId === p.id && room.players.size)
        room.hostId = room.players.keys().next().value;
      broadcast(room, { t: "left", id: p.id });
    }
  if (!room.players.size) rooms.delete(room.code);
  else if (changed) broadcast(room, lobby(room));
}
function leaveRoom(client, immediate = false) {
  const room = client.room;
  if (!room) return;
  client.room = null;
  const me = room.players.get(client.id);
  if (!me || me.client !== client) return;
  if (!immediate) {
    me.disconnected = Date.now();
    broadcast(room, lobby(room));
    setTimeout(() => sweep(room), 46000);
    return;
  }
  room.players.delete(client.id);
  if (!room.players.size) return rooms.delete(room.code);
  if (room.hostId === client.id)
    room.hostId = room.players.keys().next().value;
  broadcast(room, { t: "left", id: client.id });
  broadcast(room, lobby(room));
}

function onMessage(client, msg) {
  const room = client.room;
  const me = room?.players.get(client.id);
  switch (msg.t) {
    case "create": {
      const r = {
        code: newCode(), hostId: client.id,
        course: clampNum(msg.course, 0, 3) | 0,
        started: false, players: new Map(), touched: Date.now(),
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
          if (msg.skin !== undefined) resume.skin = clampNum(msg.skin, -1, 13) | 0;
          if (msg.veh !== undefined) resume.veh = clampNum(msg.veh, -1, 17) | 0;
        r.touched = Date.now();
        client.send({ ...lobby(r), t: "welcome", id: client.id });
        broadcast(r, lobby(r), client.id);
        break;
      }
      if (r.started) return client.send({ t: "error", msg: "Balapan sudah mulai" });
      if (r.players.size >= 6) return client.send({ t: "error", msg: "Room penuh (6)" });
      joinRoom(client, r, msg);
      break;
    }
    case "ping":
      if (room) sweep(room);
      client.send({ t: "pong", ids: room ? [...room.players.keys()] : [] });
      break;
    case "sync":
      if (me) client.send(lobby(room));
      break;
    case "ready":
      if (me) { me.ready = !!msg.ready; broadcast(room, lobby(room)); }
      break;
    case "pilot":
      if (me && !room.started) {
        me.pilot = clampNum(msg.pilot, 0, 5) | 0;
        me.skin = clampNum(msg.skin, -1, 13) | 0;
        me.veh = clampNum(msg.veh, -1, 17) | 0;
        broadcast(room, lobby(room));
      }
      break;
    case "course":
      if (me && room.hostId === client.id && !room.started) {
        room.course = clampNum(msg.course, 0, 3) | 0;
        broadcast(room, lobby(room));
      }
      break;
    case "start": {
      if (!me || room.hostId !== client.id || room.started) break;
      const others = [...room.players.values()].filter((p) => p.id !== client.id);
      if (others.some((p) => !p.ready))
        return client.send({ t: "error", msg: "Ada pemain belum siap" });
      room.started = true;
      room.touched = Date.now();
      broadcast(room, {
        t: "start", course: room.course, at: Date.now() + 600,
        players: lobby(room).players,
      });
      break;
    }
    case "state": {
      if (!me || !room.started) break;
      const now = Date.now();
      if (now - me.lastState < 40) break; // max 25/s per player
      me.lastState = now;
      broadcast(room, {
        t: "state", id: client.id,
        d: clampNum(msg.d, -50, 20000), x: clampNum(msg.x, -8, 8),
        v: clampNum(msg.v, 0, 300), steer: clampNum(msg.steer, -1, 1),
        drift: clampNum(msg.drift, 0, 2), turbo: clampNum(msg.turbo, 0, 3),
        slow: clampNum(msg.slow, 0, 2), shield: clampNum(msg.shield, 0, 7),
        air: clampNum(msg.air, 0, 6), jump: clampNum(msg.jump, 0, 2),
        item: ["TURBO", "PERISAI", "PUSARAN", "ROKET", "MAGNET", ""].includes(msg.item) ? msg.item : "",
        magnet: clampNum(msg.magnet, 0, 8), coins: clampNum(msg.coins, 0, 999) | 0,
        rocket: clampNum(msg.rocket, 0, 1),
        finished: clampNum(msg.finished, 0, 3600),
      }, client.id);
      break;
    }
    case "use":
      if (me && room.started)
        broadcast(room, {
          t: "use", id: client.id,
          item: ["TURBO", "PERISAI", "PUSARAN", "ROKET", "MAGNET"].includes(msg.item) ? msg.item : "",
          d: clampNum(msg.d, -50, 20000),
        }, client.id);
      break;
    case "emote":
      if (me) broadcast(room, { t: "emote", id: client.id, e: clampNum(msg.e, 0, 15) | 0 }, client.id);
      break;
    case "rematch": {
      if (!me) break;
      room.rematch = room.rematch || new Set();
      room.rematch.add(client.id);
      const total = room.players.size;
      broadcast(room, { t: "rematchVote", votes: room.rematch.size, total });
      if (room.rematch.size >= total) {
        room.rematch.clear();
        for (const pl of room.players.values()) pl.ready = false;
        room.started = true;
        room.touched = Date.now();
        broadcast(room, { t: "start", course: room.course, at: Date.now() + 600, players: lobby(room).players });
      }
      break;
    }
    case "again": // back to lobby after finish
      if (me) {
        me.ready = false;
        room.rematch?.delete(client.id);
        if (room.hostId === client.id) room.started = false;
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
