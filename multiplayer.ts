// Mabar (multiplayer): room code lobby + real-time remote racers over WebSocket.
// Local player is always slot 0; remote humans occupy slots 1..n-1, AI fills rest.
import * as R from "./race";
import { pilot, slotPilots, slotSkins, mySkin, refreshLineup, screenPos } from "./world";
import { EMOTES, EMOTE_TEXT, toast, showBubble, makeScrollable, svgIcon } from "./extras";
import { riderColors } from "./characters";

type Player = { id: string; name: string; pilot: number; ready: boolean; skin?: number; veh?: number; disc?: boolean };
type Hooks = {
  getCourse: () => number;
  loadCourse: (i: number) => Promise<void>;
  startRace: () => void;
  syncBoard: () => void;
  update: () => void;
  home: () => void;
};

let hooks: Hooks;
let ws: WebSocket | null = null;
let myId = "";
let code = "";
let hostId = "";
let players: Player[] = [];
let started = false;
let myReady = false;
let sendTimer = 0;
let intentionalLeave = false;
let reconnectTimer = 0;
let reconnectDelay = 1000;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let lastHeard = 0;
let lastItem = "";
const targets = new Map<
  number,
  { at: number; d: number; x: number; v: number }
>();
const slotOf = new Map<string, number>(); // player id -> local slot
export const slotNames: (string | null)[] = [null, null, null, null, null, null];
export const mpActive = () => !!ws && !!code;
export const mpRacing = () => mpActive() && started;
export const mpIsHost = () => mpActive() && hostId === myId;
export const mpCanCourse = () => !mpActive() || mpIsHost();

// ---------- UI ----------
const css = document.createElement("style");
css.textContent = `
#mabar{box-sizing:border-box;position:fixed;left:12px;bottom:12px;z-index:40;font-family:inherit;color:#fff6da;
 background:rgba(16,24,48,.88);border:2px solid #fff6da33;border-radius:14px;padding:10px 12px;
 width:min(300px,86vw);backdrop-filter:blur(4px)}
#mabar h3{margin:0 0 8px;font-size:15px;letter-spacing:.12em;cursor:pointer;user-select:none}
#mabar.closed{width:auto}
#mabar.closed h3{margin:0}
#mabar.closed>div{display:none}
#mabar input{width:100%;box-sizing:border-box;margin:0 0 7px;padding:8px 10px;border-radius:9px;
 border:2px solid #ffffff2e;background:#0d152e;color:#fff6da;font:inherit;font-size:15px;text-transform:uppercase}
#mabar .row{display:flex;gap:7px}
#mabar button{flex:1;padding:9px 6px;border-radius:9px;border:0;cursor:pointer;font:inherit;
 font-weight:700;font-size:14px;background:#ff382b;color:#fff6da}
#mabar button.alt{background:#24365f}
#mabar button:disabled{opacity:.45;cursor:default}
#mabar .code{font-size:30px;font-weight:800;letter-spacing:.28em;text-align:center;color:#ffd23e}
#mabar ul{list-style:none;margin:8px 0;padding:0;font-size:14px}
#mabar li{display:flex;align-items:center;gap:7px;padding:3px 0}
#mabar li i{width:11px;height:11px;border-radius:50%;flex:none}
#mabar li b{margin-left:auto;padding-left:8px;font-size:12px;color:#7dff9a;white-space:nowrap}
#mabar .msg{min-height:17px;font-size:13px;color:#ffb3ab;margin-top:6px}
#mabar .hint{font-size:12px;color:#b9c6e4;margin-top:4px}
.mp-tag{position:fixed;z-index:30;transform:translate(-50%,-100%);pointer-events:none;
 background:rgba(16,24,48,.75);color:#fff6da;font:700 12px/1 inherit;padding:3px 8px;
 border-radius:8px;white-space:nowrap;display:none}`;
document.head.append(css);

const panel = document.createElement("section");
panel.id = "mabar";
panel.setAttribute("aria-label", "Mabar");
panel.innerHTML = `
<h3 id="mpToggle">MABAR</h3>
<div id="mpJoin">
  <input id="mpName" maxlength="12" placeholder="NAMA KAMU" autocomplete="off">
  <div class="row"><button id="mpCreate">BUAT ROOM</button></div>
  <div class="row" style="margin-top:7px">
    <input id="mpCode" maxlength="5" placeholder="KODE" autocomplete="off" style="margin:0">
    <button id="mpJoinBtn" class="alt">GABUNG</button>
  </div>
</div>
<div id="mpLobby" hidden>
  <div class="hint" style="text-align:center">KODE ROOM — kasih ke teman</div>
  <div class="code" id="mpRoomCode"></div>
  <ul id="mpPlayers"></ul>
  <div class="row">
    <button id="mpReady" class="alt">SIAP</button>
    <button id="mpStart">MULAI BARENG</button>
  </div>
  <div class="row" style="margin-top:7px"><button id="mpLeave" class="alt">KELUAR ROOM</button></div>
  <div class="hint" style="margin-top:8px">EMOT CEPAT</div>
  <div class="row emot-scroll" id="mpEmotes"></div>
  <div class="hint" id="mpHint"></div>
</div>
<div class="msg" id="mpMsg"></div>`;
document.body.append(panel);
const $ = (id: string) => document.getElementById(id)!;
const tags = Array.from({ length: 5 }, () => {
  const d = document.createElement("div");
  d.className = "mp-tag";
  document.body.append(d);
  return d;
});
const emoteBar = document.createElement("div");
emoteBar.id = "emoteBar";
emoteBar.hidden = true;
EMOTES.forEach((e, i) => {
  const b = document.createElement("button");
  b.textContent = e;
  b.title = EMOTE_TEXT[i];
  b.setAttribute("aria-label", "Emot " + EMOTE_TEXT[i]);
  b.onclick = () => mpEmote(i);
  emoteBar.append(b);
});
document.body.append(emoteBar);
makeScrollable(emoteBar);
try {
  ($("mpName") as HTMLInputElement).value = localStorage.soraName || "";
} catch {}
const nameOf = () =>
  (($("mpName") as HTMLInputElement).value || "PEMAIN").trim().slice(0, 12);
function msg(text: string) {
  $("mpMsg").textContent = text;
}
export function openPanel() {
  panel.classList.remove("closed");
  $("mpToggle").innerHTML = svgIcon("flag") + "MABAR" + svgIcon("chevD");
}
function renderLobby() {
  $("mpJoin").hidden = mpActive();
  $("mpLobby").hidden = !mpActive();
  if (!mpActive()) return;
  $("mpRoomCode").textContent = code;
  $("mpPlayers").innerHTML = players
    .map(
      (p) =>
        `<li><i style="background:${riderColors[p.pilot]}"></i>${p.name}` +
        `${p.id === myId ? " (kamu)" : ""}${p.id === hostId ? " " + svgIcon("crown") : ""}${p.disc ? " (putus…)" : ""}` +
        `<b>${p.ready || p.id === hostId ? "SIAP" : ""}</b></li>`,
    )
    .join("");
  const others = players.filter((p) => p.id !== myId);
  ($("mpStart") as HTMLButtonElement).hidden = !mpIsHost();
  ($("mpStart") as HTMLButtonElement).disabled = others.some((p) => !p.ready);
  ($("mpReady") as HTMLButtonElement).hidden = mpIsHost();
  $("mpReady").textContent = myReady ? "BATAL SIAP" : "SIAP";
  $("mpHint").textContent = mpIsHost()
    ? others.length
      ? "Tunggu semua SIAP, lalu MULAI BARENG. Sirkuit & pembalap bisa diganti di menu."
      : "Sendirian juga bisa mulai (lawan AI). Teman gabung pakai kode di atas."
    : "Tekan SIAP. Host yang mulai balapan, semua start bareng.";
}

// ---------- slot / lineup ----------
function applyLineup() {
  slotOf.clear();
  slotNames.fill(null);
  slotSkins.fill(null);
  R.remoteSlots.clear();
  const mine = players.find((p) => p.id === myId);
  slotNames[0] = mine ? mine.name : null;
  slotPilots[0] = pilot;
  let slot = 1;
  const usedPilots = new Set([pilot]);
  for (const p of players) {
    if (p.id === myId) continue;
    slotOf.set(p.id, slot);
    slotNames[slot] = p.name;
    slotPilots[slot] = p.pilot;
    slotSkins[slot] = { char: p.skin ?? -1, veh: p.veh ?? -1 };
    usedPilots.add(p.pilot);
    R.remoteSlots.add(slot);
    slot++;
  }
  // AI fills the remaining slots with unused pilots.
  const spare = [0, 1, 2, 3, 4, 5].filter((i) => !usedPilots.has(i));
  for (; slot < 6; slot++) slotPilots[slot] = spare.shift() ?? slot;
  refreshLineup();
  hooks?.syncBoard();
}
function clearLineup() {
  slotOf.clear();
  targets.clear();
  slotNames.fill(null);
  slotPilots.fill(null);
  slotSkins.fill(null);
  R.remoteSlots.clear();
  for (const t of tags) t.style.display = "none";
  refreshLineup();
  hooks?.syncBoard();
}

// ---------- connection ----------
function connect(then: () => void) {
  if (ws && ws.readyState <= 1) return then();
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  let base = location.pathname.replace(/[^/]*$/, "");
  if (location.pathname.endsWith("/sora-rush")) base = location.pathname + "/";
  const sock = new WebSocket(`${proto}//${location.host}${base}ws`);
  ws = sock;
  sock.onopen = () => {
    reconnectDelay = 1000;
    lastHeard = Date.now();
    if (heartbeat) clearInterval(heartbeat);
    // Heartbeat: lobby idle di phone gampang mati diam-diam (NAT/proxy).
    // Ping berkala menjaga koneksi + pong membawa daftar id buat resync
    // kalau broadcast join sempat hilang.
    heartbeat = setInterval(() => {
      if (ws !== sock || sock.readyState !== 1) return;
      if (Date.now() - lastHeard > 40000) return sock.close();
      sock.send(JSON.stringify({ t: "ping" }));
    }, 12000);
    then();
  };
  sock.onmessage = (e) => {
    lastHeard = Date.now();
    onMessage(JSON.parse(e.data));
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    if (heartbeat) clearInterval(heartbeat);
    ws = null;
    if (!intentionalLeave && code && myId) {
      // Putus di tengah lobby/balapan: nyambung ulang + resume pemain sama,
      // jangan buang room. Host tetap host, teman tetap lihat kita.
      msg("Koneksi putus, nyambung ulang…");
      openPanel();
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        connect(() =>
          send({
            t: "join", code, resumeId: myId, name: nameOf(), pilot,
            skin: mySkin.char, veh: mySkin.veh,
          }),
        );
      }, reconnectDelay) as unknown as number;
      reconnectDelay = Math.min(8000, reconnectDelay * 2);
      renderLobby();
      hooks?.update();
      return;
    }
    const wasRacing = mpRacing();
    code = "";
    players = [];
    started = false;
    myReady = false;
    clearLineup();
    renderLobby();
    msg(wasRacing ? "Koneksi mabar putus" : "");
    hooks?.update();
  };
  sock.onerror = () => msg("Server mabar tidak terjangkau");
}
const send = (o: object) => ws?.readyState === 1 && ws.send(JSON.stringify(o));

async function onMessage(m: any) {
  if (m.t === "pong") {
    const ids: string[] = m.ids || [];
    const mine = players.map((p) => p.id);
    if (code && (ids.length !== mine.length || ids.some((id) => !mine.includes(id))))
      send({ t: "sync" });
    return;
  }
  if (m.t === "error") {
    openPanel();
    if (m.msg === "Room tidak ditemukan" && code) {
      // Room hilang (server restart) sesudah reconnect: berhenti nyoba.
      intentionalLeave = true;
      code = ""; players = []; started = false;
      clearLineup(); renderLobby();
    }
    return msg(m.msg);
  }
  if (m.t === "welcome") {
    myId = m.id;
    code = m.code;
    msg("");
    try {
      localStorage.soraName = nameOf();
    } catch {}
  }
  if (m.t === "welcome" || m.t === "lobby") {
    const before = new Set(players.map((p) => p.id));
    hostId = m.hostId;
    players = m.players;
    if (m.t === "welcome") openPanel();
    for (const p of players)
      if (p.id !== myId && before.size && !before.has(p.id)) {
        toast(p.name + " masuk room!");
        openPanel();
      }
    if (!started) started = !!m.started && started;
    const me = players.find((p) => p.id === myId);
    if (me) myReady = me.ready;
    applyLineup();
    renderLobby();
    if (m.course !== hooks.getCourse() && R.state === "menu")
      await hooks.loadCourse(m.course);
    return;
  }
  if (m.t === "left") {
    const slot = slotOf.get(m.id);
    if (slot !== undefined && started) {
      // Remote left mid-race: AI takes over that slot from current state.
      R.remoteSlots.delete(slot);
      targets.delete(slot);
      slotNames[slot] = null;
      hooks.syncBoard();
    }
    return;
  }
  if (m.t === "start") {
    players = m.players;
    started = true;
    applyLineup();
    renderLobby();
    if (m.course !== hooks.getCourse()) await hooks.loadCourse(m.course);
    const wait = Math.max(0, m.at - Date.now());
    setTimeout(() => {
      hooks.startRace();
      // Grid spot by lobby order so humans don't stack on each other.
      const idx = players.findIndex((p) => p.id === myId);
      const gx = [0, -3.4, 3.4, -2.15, 2.15, 0][idx] ?? 0;
      R.player.d = Math.ceil(idx / 2) * 5;
      R.player.x = gx;
      R.player.target = gx;
      lastItem = "";
      hooks.update();
    }, wait);
    return;
  }
  if (m.t === "state") {
    const slot = slotOf.get(m.id);
    if (slot === undefined) return;
    const a = R.racers[slot];
    targets.set(slot, { at: performance.now(), d: m.d, x: m.x, v: m.v });
    a.v = m.v;
    a.steer = m.steer;
    a.drift = m.drift;
    a.turbo = m.turbo;
    a.slow = m.slow;
    a.shield = m.shield;
    a.magnet = m.magnet ?? 0;
    a.coins = m.coins ?? a.coins;
    a.rocket = m.rocket ?? 0;
    a.air = m.air;
    a.jump = m.jump;
    a.item = m.item;
    if (m.finished && !a.finished) a.finished = m.finished;
    if (Math.abs(a.d - m.d) > 25) {
      a.d = m.d;
      a.x = m.x;
    }
    return;
  }
  if (m.t === "use" && m.item === "PUSARAN") R.applyVortex(m.d);
  if (m.t === "use" && m.item === "ROKET") R.applyRocket(m.d);
  if (m.t === "emote") {
    const who = players.find((p) => p.id === m.id);
    const i = Math.max(0, Math.min(EMOTES.length - 1, m.e | 0));
    toast((who ? who.name + " " : "") + EMOTES[i] + " " + EMOTE_TEXT[i]);
  }
  if (m.t === "rematchVote") {
    toast("REMATCH " + m.votes + "/" + m.total);
  }
}

// ---------- per-frame ----------
export function mpTick(dt: number) {
  panel.hidden = R.state !== "menu";
  emoteBar.hidden = !(mpActive() && (R.state === "race" || R.state === "finish"));
  if (!mpActive()) return;
  // Interpolate remote racers toward last received state (+ extrapolation).
  const now = performance.now();
  for (const [slot, tg] of targets) {
    const a = R.racers[slot];
    const age = Math.min(0.35, (now - tg.at) / 1000);
    const goalD = tg.d + (tg.v / 3.6) * age;
    const k = 1 - Math.exp(-dt * 10);
    a.d += (goalD - a.d) * k;
    a.x += (tg.x - a.x) * k;
  }
  // Floating name labels.
  for (let slot = 1; slot < 6; slot++) {
    const tag = tags[slot - 1];
    const a = R.racers[slot];
    const show =
      started &&
      R.state === "race" &&
      R.remoteSlots.has(slot) &&
      slotNames[slot] &&
      Math.abs(a.d - R.player.d) < 120;
    const pos = show ? screenPos(a.d, a.x, 3.4 + a.air) : null;
    if (!pos) {
      tag.style.display = "none";
      continue;
    }
    tag.textContent = slotNames[slot];
    tag.style.display = "block";
    tag.style.left = pos.x + "px";
    tag.style.top = pos.y + "px";
  }
  // Send local state ~12x/s while racing (incl. countdown).
  if (started && (R.state === "race" || R.state === "finish")) {
    sendTimer -= dt;
    if (sendTimer <= 0) {
      sendTimer = 1 / 12;
      const a = R.player;
      send({
        t: "state", d: a.d, x: a.x, v: a.v, steer: a.steer,
        drift: a.drift, turbo: a.turbo, slow: a.slow, shield: a.shield,
        magnet: a.magnet, coins: a.coins, rocket: a.rocket,
        air: a.air, jump: a.jump, item: a.item, finished: a.finished,
      });
    }
    if (lastItem && !R.player.item)
      send({ t: "use", item: lastItem, d: R.player.d });
    lastItem = R.player.item;
  }
}

// ---------- actions used by main ----------
export function mpGo() {
  // GO button while in a room: host starts, guest toggles ready.
  if (mpIsHost()) send({ t: "start" });
  else {
    myReady = !myReady;
    send({ t: "ready", ready: myReady });
    renderLobby();
  }
}
export function mpOnCourse(course: number) {
  if (mpIsHost() && !started) send({ t: "course", course });
}
export function mpOnPilot() {
  if (mpActive() && !started) {
    send({ t: "pilot", pilot, skin: mySkin.char, veh: mySkin.veh });
    applyLineup();
  }
}
export function mpEmote(i: number) {
  showBubble(i);
  if (mpActive()) send({ t: "emote", e: i });
  else toast(EMOTES[i] + " " + EMOTE_TEXT[i]);
}
export function mpRematch() {
  if (!mpActive()) return false;
  send({ t: "rematch" });
  toast("REMATCH — nunggu teman…");
  return true;
}
export function mpBackToLobby() {
  started = false;
  myReady = false;
  targets.clear();
  send({ t: "again" });
  const toggle = () => {
    panel.classList.toggle("closed");
    $("mpToggle").innerHTML =
      svgIcon("flag") + "MABAR" + svgIcon(panel.classList.contains("closed") ? "chevR" : "chevD");
  };
  $("mpToggle").onclick = toggle;
  $("mpToggle").innerHTML = svgIcon("flag") + "MABAR" + svgIcon("chevD");
  if (innerHeight < 820) toggle(); // jangan nabrak tombol MULAI di layar pendek
  renderLobby();
}

export function initMultiplayer(h: Hooks) {
  hooks = h;
  // Deep link: ?room=ABCDE pre-fills the code.
  const q = new URLSearchParams(location.search).get("room");
  if (q) {
    ($("mpCode") as HTMLInputElement).value = q.toUpperCase().replace(/[^A-Z0-9]/g, "");
    openPanel();
    // Link room dibuka = langsung gabung, bukan cuma kode terisi.
    setTimeout(() => ($("mpJoinBtn") as HTMLButtonElement).click(), 600);
  }
  $("mpCreate").onclick = () => {
    intentionalLeave = false;
    connect(() => send({ t: "create", name: nameOf(), pilot, course: h.getCourse(), skin: mySkin.char, veh: mySkin.veh }));
  };
  $("mpJoinBtn").onclick = () => {
    const c = ($("mpCode") as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length < 4) return msg("Isi kode room dulu");
    intentionalLeave = false;
    connect(() => send({ t: "join", code: c, name: nameOf(), pilot, skin: mySkin.char, veh: mySkin.veh }));
  };
  $("mpReady").onclick = () => {
    myReady = !myReady;
    send({ t: "ready", ready: myReady });
    renderLobby();
  };
  $("mpStart").onclick = () => send({ t: "start" });
  const emWrap = $("mpEmotes");
  makeScrollable(emWrap);
  EMOTES.forEach((e, i) => {
    const b = document.createElement("button");
    b.className = "alt";
    b.textContent = e;
    b.title = EMOTE_TEXT[i];
    b.style.cssText = "flex:0 0 46px;font-size:20px;padding:6px 0";
    b.onclick = () => mpEmote(i);
    emWrap.append(b);
  });
  $("mpLeave").onclick = () => {
    intentionalLeave = true;
    clearTimeout(reconnectTimer);
    send({ t: "leave" });
    ws?.close();
  };
  const toggle = () => {
    panel.classList.toggle("closed");
    $("mpToggle").innerHTML =
      svgIcon("flag") + "MABAR" + svgIcon(panel.classList.contains("closed") ? "chevR" : "chevD");
  };
  $("mpToggle").onclick = toggle;
  if (innerHeight < 820) toggle(); // jangan nabrak tombol MULAI di layar pendek
  renderLobby();
}
