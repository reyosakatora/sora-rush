// Sora Rush mabar di Cloudflare Worker + Durable Object.
// Static dist/ tertanam (placeholder diisi build.mjs),
// room WebSocket di path .../ws, protokol sama persis server.mjs.
const files = __FILES__;

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const cleanName = (n) =>
  String(n || "").replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 12) ||
  "PEMAIN";
const clampNum = (v, lo, hi) =>
  Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : 0;

export class SoraRooms {
  constructor(state, env) {
    this.rooms = new Map(); // code -> {code,hostId,course,started,players:Map,touched}
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket")
      return new Response("expected websocket", { status: 426 });
    const pair = new WebSocketPair();
    const [clientWs, serverWs] = Object.values(pair);
    serverWs.accept();
    const client = {
      id: crypto.randomUUID().slice(0, 8),
      room: null,
      send: (obj) => {
        try { serverWs.send(JSON.stringify(obj)); } catch {}
      },
    };
    serverWs.addEventListener("message", (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      this.onMessage(client, msg);
    });
    const drop = () => this.leaveRoom(client);
    serverWs.addEventListener("close", drop);
    serverWs.addEventListener("error", drop);
    return new Response(null, { status: 101, webSocket: clientWs });
  }

  newCode() {
    for (;;) {
      let c = "";
      for (let i = 0; i < 5; i++)
        c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
  }
  lobby(room) {
    return {
      t: "lobby", code: room.code, hostId: room.hostId,
      course: room.course, started: room.started,
      players: [...room.players.values()].map((p) => ({
        id: p.id, name: p.name, pilot: p.pilot, ready: p.ready,
        skin: p.skin ?? -1, veh: p.veh ?? -1, disc: !!p.disconnected,
      })),
    };
  }
  broadcast(room, msg, exceptId) {
    for (const p of room.players.values())
      if (p.id !== exceptId) p.client.send(msg);
  }
  joinRoom(client, room, msg) {
    this.leaveRoom(client, true);
    client.room = room;
    room.players.set(client.id, {
      id: client.id, client, name: cleanName(msg.name),
      pilot: clampNum(msg.pilot, 0, 5) | 0, ready: false, lastState: 0,
      skin: clampNum(msg.skin, -1, 13) | 0, veh: clampNum(msg.veh, -1, 17) | 0,
    });
    room.touched = Date.now();
    client.send({ ...this.lobby(room), t: "welcome", id: client.id });
    this.broadcast(room, this.lobby(room), client.id);
  }
  sweep(room) {
    const now = Date.now();
    let changed = false;
    for (const p of [...room.players.values()])
      if (p.disconnected && now - p.disconnected > 45000) {
        room.players.delete(p.id);
      changed = true;
        changed = true;
        if (room.hostId === p.id && room.players.size)
          room.hostId = room.players.keys().next().value;
        this.broadcast(room, { t: "left", id: p.id });
      }
    if (!room.players.size) this.rooms.delete(room.code);
    else if (changed) this.broadcast(room, this.lobby(room));
  }
  leaveRoom(client, immediate = false) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    const me = room.players.get(client.id);
    if (!me || me.client !== client) return;
    if (!immediate) {
      // Putus koneksi: tahan pemain 45 detik buat resume, jangan langsung hapus.
      me.disconnected = Date.now();
      this.broadcast(room, this.lobby(room));
      setTimeout(() => this.sweep(room), 46000);
      return;
    }
    room.players.delete(client.id);
    if (!room.players.size) return this.rooms.delete(room.code);
    if (room.hostId === client.id)
      room.hostId = room.players.keys().next().value;
    this.broadcast(room, { t: "left", id: client.id });
    this.broadcast(room, this.lobby(room));
  }
  onMessage(client, msg) {
    const room = client.room;
    const me = room?.players.get(client.id);
    switch (msg.t) {
      case "create": {
        const r = {
          code: this.newCode(), hostId: client.id,
          course: clampNum(msg.course, 0, 3) | 0,
          started: false, players: new Map(), touched: Date.now(),
        };
        this.rooms.set(r.code, r);
        this.joinRoom(client, r, msg);
        break;
      }
      case "join": {
        const r = this.rooms.get(String(msg.code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
        if (!r) return client.send({ t: "error", msg: "Room tidak ditemukan" });
        const resume = msg.resumeId && r.players.get(String(msg.resumeId));
        if (resume) {
          // Reconnect: same player, new socket. Old socket close is ignored
          // by the identity guard in leaveRoom.
          this.leaveRoom(client, true);
          client.id = resume.id;
          client.room = r;
          resume.client = client;
          resume.disconnected = 0;
          resume.name = cleanName(msg.name) || resume.name;
          if (msg.skin !== undefined) resume.skin = clampNum(msg.skin, -1, 13) | 0;
          if (msg.veh !== undefined) resume.veh = clampNum(msg.veh, -1, 17) | 0;
          r.touched = Date.now();
          client.send({ ...this.lobby(r), t: "welcome", id: client.id });
          this.broadcast(r, this.lobby(r), client.id);
          break;
        }
        if (r.started) return client.send({ t: "error", msg: "Balapan sudah mulai" });
        if (r.players.size >= 6) return client.send({ t: "error", msg: "Room penuh (6)" });
        this.joinRoom(client, r, msg);
        break;
      }
      case "ping":
        if (room) this.sweep(room);
        client.send({ t: "pong", ids: room ? [...room.players.keys()] : [] });
        break;
      case "sync":
        if (me) client.send(this.lobby(room));
        break;
      case "ready":
        if (me) { me.ready = !!msg.ready; this.broadcast(room, this.lobby(room)); }
        break;
      case "pilot":
        if (me && !room.started) {
          me.pilot = clampNum(msg.pilot, 0, 5) | 0;
          me.skin = clampNum(msg.skin, -1, 13) | 0;
          me.veh = clampNum(msg.veh, -1, 17) | 0;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "course":
        if (me && room.hostId === client.id && !room.started) {
          room.course = clampNum(msg.course, 0, 3) | 0;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "start": {
        if (!me || room.hostId !== client.id || room.started) break;
        const others = [...room.players.values()].filter((p) => p.id !== client.id);
        if (others.some((p) => !p.ready))
          return client.send({ t: "error", msg: "Ada pemain belum siap" });
        room.started = true;
        room.touched = Date.now();
        this.broadcast(room, {
          t: "start", course: room.course, at: Date.now() + 600,
          players: this.lobby(room).players,
        });
        break;
      }
      case "state": {
        if (!me || !room.started) break;
        const now = Date.now();
        if (now - me.lastState < 40) break;
        me.lastState = now;
        this.broadcast(room, {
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
          this.broadcast(room, {
            t: "use", id: client.id,
            item: ["TURBO", "PERISAI", "PUSARAN", "ROKET", "MAGNET"].includes(msg.item) ? msg.item : "",
            d: clampNum(msg.d, -50, 20000),
          }, client.id);
        break;
      case "emote":
        if (me)
          this.broadcast(room, {
            t: "emote", id: client.id,
            e: clampNum(msg.e, 0, 15) | 0,
          }, client.id);
        break;
      case "rematch": {
        if (!me) break;
        room.rematch = room.rematch || new Set();
        room.rematch.add(client.id);
        const total = room.players.size;
        this.broadcast(room, { t: "rematchVote", votes: room.rematch.size, total });
        if (room.rematch.size >= total) {
          room.rematch.clear();
          for (const p of room.players.values()) p.ready = false;
          room.started = true;
          room.touched = Date.now();
          this.broadcast(room, {
            t: "start", course: room.course, at: Date.now() + 600,
            players: this.lobby(room).players,
          });
        }
        break;
      }
      case "again":
        if (me) {
          me.ready = false;
          room.rematch?.delete(client.id);
          if (room.hostId === client.id) room.started = false;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "leave":
        this.leaveRoom(client, true);
        break;
    }
  }
}

async function serve(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/sora-rush")
    return Response.redirect(url.origin + "/sora-rush/" + url.search, 308);
  if (path.endsWith("/ws")) {
    const id = env.ROOMS.idFromName("global");
    return env.ROOMS.get(id).fetch(request);
  }
  if (path.endsWith("/healthz"))
    return new Response(JSON.stringify({ ok: true, mabar: "cloudflare" }), {
      headers: { "content-type": "application/json" },
    });
  const key = path.replace(/^\/sora-rush\//, "") || "index.html";
  if (!Object.hasOwn(files, key)) return new Response("404", { status: 404 });
  const [type, data] = files[key];
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const body = new Response(bytes).body.pipeThrough(
    new DecompressionStream("gzip"),
  );
  return new Response(request.method === "HEAD" ? null : body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": key === "index.html" ? "no-cache" : "public,max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default { fetch: serve };
