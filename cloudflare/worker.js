// Sora Rush mabar di Cloudflare Worker + Durable Object (SQLite persisten).
// Static dist/ tertanam (placeholder diisi build.mjs),
// room WebSocket di path .../ws (maks 8 pemain, mode balap/tim/turnamen/boss),
// dan Rank Global REST API di path .../api/leaderboard (persisten di SQLite DO).
const files = __FILES__;

const MAX_PLAYERS = 8;
const MAX_COURSE = 4; // 0..4 (termasuk Fuji Malam)
const MODES = ["race", "team2", "team4", "tourney", "boss", "social"];
const TOURNEY_PTS = [10, 8, 6, 5, 4, 3, 2, 1];
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const cleanName = (n) =>
  String(n || "").replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 12).toUpperCase() ||
  "PEMAIN";
const cleanChat = (s) =>
  String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 28);
const cleanId = (s) =>
  String(s || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) ||
  crypto.randomUUID().slice(0, 12);
const clampNum = (v, lo, hi) =>
  Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : 0;

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export class SoraRooms {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.rooms = new Map(); // code -> room
    this.lbMem = new Map(); // fallback jika tanpa SQLite (unit test)
    this.sql = state?.storage?.sql || null;
    if (this.sql) {
      try {
        this.sql.exec(`
          CREATE TABLE IF NOT EXISTS leaderboard (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            points INTEGER NOT NULL DEFAULT 0,
            best_time REAL NOT NULL DEFAULT 0,
            races INTEGER NOT NULL DEFAULT 0,
            wins INTEGER NOT NULL DEFAULT 0,
            course INTEGER NOT NULL DEFAULT 0,
            mode TEXT NOT NULL DEFAULT 'race',
            updated_at INTEGER NOT NULL DEFAULT 0
          )
        `);
      } catch {
        this.sql = null;
      }
    }
  }

  // ---------- Global Leaderboard (SQLite DO + fallback) ----------
  lbList(sort = "points", courseFilter = null) {
    let rows = [];
    if (this.sql) {
      try {
        const cur =
          courseFilter !== null
            ? this.sql.exec(
                `SELECT id, name, points, best_time AS bestTime, races, wins, course, mode, updated_at AS updatedAt
                 FROM leaderboard WHERE course = ?`,
                courseFilter,
              )
            : this.sql.exec(
                `SELECT id, name, points, best_time AS bestTime, races, wins, course, mode, updated_at AS updatedAt
                 FROM leaderboard`,
              );
        rows = cur.toArray();
      } catch {
        rows = [...this.lbMem.values()];
      }
    } else {
      rows = [...this.lbMem.values()];
      if (courseFilter !== null)
        rows = rows.filter((e) => e.course === courseFilter);
    }
    rows.sort((a, b) =>
      sort === "time"
        ? (a.bestTime || 99999) - (b.bestTime || 99999) || b.points - a.points
        : b.points - a.points || (a.bestTime || 99999) - (b.bestTime || 99999),
    );
    return rows.slice(0, 30);
  }

  lbSubmit(body) {
    const id = cleanId(body.id);
    const name = cleanName(body.name);
    const pts = clampNum(body.points, 0, 500) | 0;
    const rawTime = Number(body.time);
    const time = Number.isFinite(rawTime) && rawTime >= 5 && rawTime <= 3600 ? +rawTime.toFixed(2) : 0;
    const course = clampNum(body.course, 0, MAX_COURSE) | 0;
    const mode = MODES.includes(body.mode) && body.mode !== "social" ? body.mode : "race";
    const won = body.won ? 1 : 0;
    const now = Date.now();

    let prev = null;
    if (this.sql) {
      try {
        const found = this.sql
          .exec(
            `SELECT id, name, points, best_time AS bestTime, races, wins, course, mode, updated_at AS updatedAt
             FROM leaderboard WHERE id = ?`,
            id,
          )
          .toArray();
        prev = found[0] || null;
      } catch {}
    } else {
      prev = this.lbMem.get(id) || null;
    }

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
      updatedAt: now,
    };

    if (this.sql) {
      try {
        this.sql.exec(
          `INSERT INTO leaderboard (id, name, points, best_time, races, wins, course, mode, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             points = excluded.points,
             best_time = excluded.best_time,
             races = excluded.races,
             wins = excluded.wins,
             course = excluded.course,
             mode = excluded.mode,
             updated_at = excluded.updated_at`,
          entry.id,
          entry.name,
          entry.points,
          entry.bestTime,
          entry.races,
          entry.wins,
          entry.course,
          entry.mode,
          entry.updatedAt,
        );
      } catch {
        this.lbMem.set(id, entry);
      }
    } else {
      this.lbMem.set(id, entry);
    }

    const top = this.lbList("points", null);
    const rank = top.findIndex((e) => e.id === id) + 1;
    return { ok: true, rank: rank || top.length + 1, entry, top };
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/api/leaderboard")) {
      if (request.method === "GET") {
        const sort = url.searchParams.get("sort") === "time" ? "time" : "points";
        const cParam = url.searchParams.get("course");
        const courseFilter =
          cParam !== null && cParam !== "all" && cParam !== ""
            ? clampNum(cParam, 0, MAX_COURSE) | 0
            : null;
        return jsonRes({ ok: true, top: this.lbList(sort, courseFilter), updatedAt: Date.now() });
      }
      if (request.method === "POST") {
        let body = {};
        try {
          body = await request.json();
        } catch {
          return jsonRes({ ok: false, msg: "JSON tidak valid" }, 400);
        }
        return jsonRes(this.lbSubmit(body));
      }
      return jsonRes({ ok: false, msg: "Method tidak didukung" }, 405);
    }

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

  // ---------- Rooms ----------
  newCode() {
    for (;;) {
      let c = "";
      for (let i = 0; i < 5; i++)
        c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
  }
  balancedTeam(room) {
    let red = 0, blue = 0;
    for (const p of room.players.values()) {
      if (p.team === 1) blue++;
      else red++;
    }
    return red <= blue ? 0 : 1;
  }
  tourneySnapshot(room) {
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
  bossSnapshot(room) {
    if (!room.boss) return null;
    return {
      hp: room.boss.hp,
      maxHp: room.boss.maxHp,
      defeated: room.boss.defeated,
    };
  }
  socialSnapshot(room) {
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
  lobby(room) {
    return {
      t: "lobby",
      ver: room.ver || 1,
      code: room.code,
      hostId: room.hostId,
      course: room.course,
      mode: room.mode || "race",
      maxPlayers: MAX_PLAYERS,
      started: room.started,
      tourney: this.tourneySnapshot(room),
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
  broadcast(room, msg, exceptId) {
    for (const p of room.players.values())
      if (p.id !== exceptId) p.client.send(msg);
  }
  joinRoom(client, room, msg) {
    this.leaveRoom(client, true);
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
      team: this.balancedTeam(room),
    });
    room.ver = (room.ver || 0) + 1;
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
        if (room.hostId === p.id && room.players.size)
          room.hostId = room.players.keys().next().value;
        this.broadcast(room, { t: "left", id: p.id });
      }
    if (!room.players.size) this.rooms.delete(room.code);
    else if (changed) {
      room.ver = (room.ver || 0) + 1;
      this.broadcast(room, this.lobby(room));
    }
  }
  leaveRoom(client, immediate = false) {
    const room = client.room;
    if (!room) return;
    client.room = null;
    const me = room.players.get(client.id);
    if (!me || me.client !== client) return;
    if (!immediate) {
      me.disconnected = Date.now();
      room.ver = (room.ver || 0) + 1;
      this.broadcast(room, this.lobby(room));
      setTimeout(() => this.sweep(room), 46000);
      return;
    }
    room.players.delete(client.id);
    if (!room.players.size) return this.rooms.delete(room.code);
    if (room.hostId === client.id)
      room.hostId = room.players.keys().next().value;
    room.ver = (room.ver || 0) + 1;
    this.broadcast(room, { t: "left", id: client.id });
    this.broadcast(room, this.lobby(room));
  }

  startMatch(room, continueTourney = false) {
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
    const isSocial = room.mode === "social";
    const delay = isSocial ? 0 : 600;
    this.broadcast(room, {
      t: "start",
      course: room.course,
      mode: room.mode,
      delay,
      at: Date.now() + delay,
      players: this.lobby(room).players,
      tourney: this.tourneySnapshot(room),
      boss: this.bossSnapshot(room),
      socialStates: this.socialSnapshot(room),
    });
  }

  onMessage(client, msg) {
    const room = client.room;
    const me = room?.players.get(client.id);
    switch (msg.t) {
      case "create": {
        const r = {
          code: this.newCode(),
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
        this.rooms.set(r.code, r);
        this.joinRoom(client, r, msg);
        break;
      }
      case "join": {
        const r = this.rooms.get(String(msg.code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
        if (!r) return client.send({ t: "error", msg: "Room tidak ditemukan" });
        const resume = msg.resumeId && r.players.get(String(msg.resumeId));
        if (resume) {
          this.leaveRoom(client, true);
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
          client.send({ ...this.lobby(r), t: "welcome", id: client.id });
          this.broadcast(r, this.lobby(r), client.id);
          if (r.started && r.mode === "social") {
            client.send({
              t: "start",
              course: r.course,
              mode: "social",
              delay: 0,
              at: Date.now(),
              players: this.lobby(r).players,
              tourney: null,
              boss: null,
              socialStates: this.socialSnapshot(r),
            });
          }
          break;
        }
        if (r.started && r.mode !== "social")
          return client.send({ t: "error", msg: "Balapan sudah mulai" });
        if (r.players.size >= MAX_PLAYERS)
          return client.send({ t: "error", msg: `Room penuh (${MAX_PLAYERS})` });
        this.joinRoom(client, r, msg);
        if (r.started && r.mode === "social") {
          client.send({
            t: "start",
            course: r.course,
            mode: "social",
            delay: 0,
            at: Date.now(),
            players: this.lobby(r).players,
            tourney: null,
            boss: null,
            socialStates: this.socialSnapshot(r),
          });
        }
        break;
      }
      case "ping":
        if (room) this.sweep(room);
        client.send({
          t: "pong",
          ver: room?.ver || 0,
          started: !!room?.started,
          ids: room ? [...room.players.keys()] : [],
        });
        break;
      case "sync":
        if (me) client.send(this.lobby(room));
        break;
      case "ready":
        if (me) {
          me.ready = !!msg.ready;
          room.ver = (room.ver || 0) + 1;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "pilot":
        if (me && (!room.started || room.mode === "social")) {
          me.pilot = clampNum(msg.pilot, 0, 5) | 0;
          me.skin = clampNum(msg.skin, -1, 13) | 0;
          me.veh = clampNum(msg.veh, -1, 17) | 0;
          room.ver = (room.ver || 0) + 1;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "team":
        if (me && !room.started) {
          me.team = msg.team === 0 || msg.team === 1 ? msg.team : me.team ? 0 : 1;
          room.ver = (room.ver || 0) + 1;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "mode":
        if (me && room.hostId === client.id && !room.started && MODES.includes(msg.mode)) {
          room.mode = msg.mode;
          room.tourney = null;
          room.boss = null;
          // Auto-seimbangkan tim saat masuk mode Tim
          if (room.mode === "team2" || room.mode === "team4") {
            let idx = 0;
            for (const p of room.players.values()) p.team = idx++ % 2;
          }
          room.ver = (room.ver || 0) + 1;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "course":
        if (me && room.hostId === client.id && !room.started) {
          room.course = clampNum(msg.course, 0, MAX_COURSE) | 0;
          room.ver = (room.ver || 0) + 1;
          this.broadcast(room, this.lobby(room));
        }
        break;
      case "start": {
        if (!me || room.hostId !== client.id || room.started) break;
        const others = [...room.players.values()].filter((p) => p.id !== client.id);
        if (room.mode !== "social" && others.some((p) => !p.ready))
          return client.send({ t: "error", msg: "Ada pemain belum siap" });
        this.startMatch(room, false);
        break;
      }
      case "nextRound": {
        if (!me || room.hostId !== client.id || room.mode !== "tourney" || !room.tourney)
          break;
        if (room.tourney.round >= room.tourney.totalRounds) break;
        room.rematch?.clear();
        for (const p of room.players.values()) p.ready = false;
        this.startMatch(room, true);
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
            const snap = this.tourneySnapshot(room);
            t.champion = snap.standings[0] || null;
            room.started = false;
            room.ver = (room.ver || 0) + 1;
            this.broadcast(room, { t: "tourneyEnd", tourney: this.tourneySnapshot(room) });
          } else {
            this.broadcast(room, { t: "tourneyUpdate", tourney: this.tourneySnapshot(room) });
          }
        }
        break;
      }
      case "bossHit": {
        if (!me || !room.started || !room.boss || room.boss.defeated) break;
        const dmg = clampNum(msg.dmg, 1, 200) | 0;
        room.boss.hp = Math.max(0, room.boss.hp - dmg);
        if (room.boss.hp <= 0) room.boss.defeated = true;
        this.broadcast(room, {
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
          this.broadcast(
            room,
            { t: "state", id: client.id, social: 1, ...st },
            client.id,
          );
          break;
        }
        this.broadcast(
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
          this.broadcast(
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
          this.broadcast(
            room,
            { t: "emote", id: client.id, e: clampNum(msg.e, 0, 15) | 0 },
            client.id,
          );
        break;
      case "chat":
        if (me) {
          const text = cleanChat(msg.text);
          const q = clampNum(msg.q, -1, 15) | 0;
          if (text || q >= 0) {
            this.broadcast(
              room,
              { t: "chat", id: client.id, q, text },
              client.id,
            );
          }
        }
        break;
      case "rematch": {
        if (!me) break;
        room.rematch = room.rematch || new Set();
        room.rematch.add(client.id);
        const activeCount = [...room.players.values()].filter((p) => !p.disconnected).length;
        const total = Math.max(1, activeCount);
        this.broadcast(room, { t: "rematchVote", votes: room.rematch.size, total });
        if (room.rematch.size >= total) {
          room.rematch.clear();
          for (const p of room.players.values()) p.ready = false;
          const cont =
            room.mode === "tourney" &&
            room.tourney &&
            !room.tourney.champion &&
            room.tourney.round < room.tourney.totalRounds;
          this.startMatch(room, !!cont);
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
  if (path.endsWith("/ws") || path.endsWith("/api/leaderboard")) {
    const id = env.ROOMS.idFromName("global");
    return env.ROOMS.get(id).fetch(request);
  }
  if (path.endsWith("/healthz"))
    return jsonRes({ ok: true, mabar: "cloudflare", maxPlayers: MAX_PLAYERS, maps: 5 });
  const key = path.replace(/^\/sora-rush\//, "") || "index.html";
  if (!Object.hasOwn(files, key)) return new Response("404", { status: 404 });
  const [type, data] = files[key];
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const body = new Response(bytes).body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(request.method === "HEAD" ? null : body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": key === "index.html" ? "no-cache" : "public,max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default { fetch: serve };
