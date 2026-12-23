// Mabar (multiplayer): room maks 8 pemain + mode Balap / Tim 2v2 / Tim 4v4 / Turnamen 3 Ronde / Boss Naga.
// Pemain lokal selalu slot 0; pemain manusia lain mengisi slot 1..n-1, AI melengkapi sisanya.
import * as R from "./race";
import { track } from "./courses";
import { pilot, slotPilots, slotSkins, mySkin, refreshLineup, screenPos } from "./world";
import { syncBossFromServer } from "./boss";
import {
  socialLocal,
  setSocialPeers,
  setSocialPeerSpeaking,
  setSocialTeleportSyncHook,
  clearSocialPeers,
  applyRemoteSocialState,
  removeSocialPeer,
  triggerSocialBubble,
  QUICK_CHATS,
} from "./social";
import { getMyGuildTag, onGuildChange, type GuildTag } from "./guild";
import {
  initVoice,
  startPushToTalk,
  stopPushToTalk,
  handleVoiceRtcSignal,
  setRemotePeerSpeaking,
  syncVoicePeerSet,
  shutdownVoice,
  isLocalTalking,
  isPeerSpeaking,
} from "./voice";
import {
  getCoins,
  addCoins,
  spendCoins,
  getUnlockedSkins,
  grantSkinFromTrade,
  revokeSkinFromTrade,
  onProgressChange,
} from "./progression";
import { cue } from "./audio";
import {
  EMOTES,
  EMOTE_TEXT,
  emoteSvg,
  toast,
  showBubble,
  makeScrollable,
  svgIcon,
  closeOtherMenuPanels,
} from "./extras";
import { riderColors } from "./characters";

export type TourneyStanding = {
  id: string;
  name: string;
  pilot: number;
  points: number;
  finished: boolean;
};
export type TourneyState = {
  round: number;
  totalRounds: number;
  courses: number[];
  standings: TourneyStanding[];
  finishedCount: number;
  totalPlayers: number;
  champion: TourneyStanding | null;
};

export type TradeInfo = {
  id: string;
  from: string;
  to: string;
  fromName: string;
  toName: string;
  coins: number;
  skinKind: "" | "char" | "veh";
  skinId: number;
  wantCoins: number;
  wantSkinKind: "" | "char" | "veh";
  wantSkinId: number;
};

type Player = {
  id: string;
  name: string;
  pilot: number;
  ready: boolean;
  skin?: number;
  veh?: number;
  team?: number;
  disc?: boolean;
  guild?: GuildTag | null;
  speaking?: boolean;
};
type Hooks = {
  getCourse: () => number;
  loadCourse: (i: number) => Promise<void>;
  startRace: (opts?: { bossMaxHp?: number; remoteBoss?: boolean }) => void;
  startSocial: (spawnIdx: number, total: number) => void;
  syncBoard: () => void;
  update: () => void;
  home: () => void;
};

const MODE_LABELS: Record<R.GameMode, string> = {
  race: "BALAP",
  tourney: "TURNAMEN",
  team2: "TIM 2v2",
  team4: "TIM 4v4",
  boss: "BOSS NAGA",
  social: "SOCIAL ISLAND",
};
const MODE_LIST: R.GameMode[] = [
  "race",
  "tourney",
  "team2",
  "team4",
  "boss",
  "social",
];

let hooks: Hooks;
let ws: WebSocket | null = null;
let pendingOnOpen: (() => void)[] = [];
let myId = "";
let code = "";
let hostId = "";
let lobbyVer = 0;
let roomMode: R.GameMode = "race";
let tourneyState: TourneyState | null = null;
let players: Player[] = [];
let started = false;
let roomOpen = false; // status started dari server (untuk re-enter Social Island)
let myReady = false;
let sendTimer = 0;
let intentionalLeave = false;
let reconnectTimer = 0;
let reconnectDelay = 900;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let pongWatchdog: ReturnType<typeof setTimeout> | null = null;
let lastItem = "";
let finishSentForRound = false;
const targets = new Map<
  number,
  { at: number; d: number; x: number; v: number }
>();
const slotOf = new Map<string, number>(); // player id -> local slot
export const slotNames: (string | null)[] = Array(R.MAX_RACERS).fill(null);
export const mpActive = () => !!code && (!!ws || !intentionalLeave);
export const mpRacing = () => mpActive() && started;
export const mpIsHost = () => mpActive() && hostId === myId;
export const mpCanCourse = () => !mpActive() || mpIsHost();
export const mpMode = () => roomMode;
export const mpTourney = () => tourneyState;
export const mpMyId = () => myId;
export const mpPlayerCount = () => players.length;
export const mpOnlinePeers = () =>
  players.filter((p) => p.id !== myId && !p.disc);

let incomingTrade: TradeInfo | null = null;
let outgoingTrade: TradeInfo | null = null;
const tradeListeners = new Set<() => void>();
function notifyTradeUi() {
  for (const fn of tradeListeners) fn();
}
export function onTradeUiChange(fn: () => void) {
  tradeListeners.add(fn);
  return () => tradeListeners.delete(fn);
}
export function getPendingTrades() {
  return { incoming: incomingTrade, outgoing: outgoingTrade };
}
export function mpSendTradeOffer(opts: {
  to: string;
  coins: number;
  skinKind?: "" | "char" | "veh";
  skinId?: number;
  wantCoins?: number;
}) {
  if (!mpActive()) return toast("Trade hanya aktif saat mabar di room!");
  const un = getUnlockedSkins();
  send({ t: "wallet", coins: getCoins(), unlockedChars: un.char, unlockedVehs: un.veh });
  send({
    t: "tradeOffer",
    to: opts.to,
    coins: Math.max(0, Math.floor(opts.coins || 0)),
    skinKind: opts.skinKind || "",
    skinId: opts.skinId ?? -1,
    wantCoins: Math.max(0, Math.floor(opts.wantCoins || 0)),
  });
}
export function mpRespondTrade(tradeId: string, accept: boolean) {
  if (!mpActive()) return;
  send({ t: "tradeRespond", tradeId, accept });
}
export function mpForceSocialSync() {
  if (!mpActive() || !started || R.state !== "social") return;
  sendTimer = 1 / 15;
  send({
    t: "state",
    social: 1,
    sx: +socialLocal.sx.toFixed(2),
    sz: +socialLocal.sz.toFixed(2),
    sy: +socialLocal.sy.toFixed(2),
    yaw: +socialLocal.yaw.toFixed(3),
    v: +socialLocal.v.toFixed(2),
    steer: +socialLocal.steer.toFixed(2),
    act: socialLocal.act,
  });
}

const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

// ---------- UI ----------
const panel = document.createElement("section");
panel.id = "mabar";
panel.setAttribute("aria-label", "Mabar");
panel.innerHTML = `
<h3 id="mpToggle"></h3>
<div id="mpJoin">
  <input id="mpName" maxlength="12" placeholder="NAMA KAMU" autocomplete="off">
  <div class="row"><button id="mpCreate" type="button">BUAT ROOM (MAKS 8)</button></div>
  <div class="row" style="margin-top:6px">
    <input id="mpCode" maxlength="5" placeholder="KODE" autocomplete="off" style="margin:0">
    <button id="mpJoinBtn" class="alt" type="button">GABUNG</button>
  </div>
</div>
<div id="mpLobby" hidden>
  <div class="code-bar">
    <div class="code" id="mpRoomCode"></div>
    <span class="mp-cap" id="mpCap">1/8</span>
    <button id="mpCopy" class="alt" type="button" title="Salin link room">${svgIcon("copy", 14)}SALIN</button>
  </div>
  <div id="mpModes" class="mp-modes"></div>
  <div id="mpTeamBar" class="row" hidden style="margin-bottom:5px">
    <button id="mpSwitchTeam" class="alt" type="button">GANTI TIM</button>
  </div>
  <div id="mpTourneyInfo" class="mp-tinfo" hidden></div>
  <ul id="mpPlayers"></ul>
  <div class="row">
    <button id="mpReady" class="alt" type="button">SIAP</button>
    <button id="mpStart" type="button">MULAI BARENG</button>
  </div>
  <div class="row" style="margin-top:6px">
    <button id="mpMicBtn" class="alt mp-mic" type="button" title="Tahan untuk bicara (Push-To-Talk)">${svgIcon("mic", 15)}MIC (TAHAN)</button>
    <button id="mpTradeBtn" class="alt" type="button">${svgIcon("trade", 15)}TRADE</button>
  </div>
  <div class="row" style="margin-top:6px"><button id="mpLeave" class="alt" type="button">KELUAR ROOM</button></div>
  <div class="hint" style="margin-top:6px">EMOT CEPAT (16 — GESER)</div>
  <div class="row emot-scroll" id="mpEmotes"></div>
  <div class="hint" id="mpHint"></div>
</div>
<div class="msg" id="mpMsg"></div>`;
document.body.append(panel);

const $ = (id: string) => document.getElementById(id)!;
const tags = Array.from({ length: R.MAX_RACERS - 1 }, () => {
  const d = document.createElement("div");
  d.className = "mp-tag";
  document.body.append(d);
  return d;
});
const emoteBar = document.createElement("div");
emoteBar.id = "emoteBar";
emoteBar.hidden = true;
EMOTES.forEach((_e, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = emoteSvg(i, 22);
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
function renderToggle() {
  const closed = panel.classList.contains("closed");
  $("mpToggle").innerHTML =
    `<span class="mp-t-l">${svgIcon("flag", 15)}MABAR${mpActive() ? " • " + code : ""}</span>` +
    `<span class="mp-chev">${svgIcon(closed ? "chevR" : "chevD", 15)}</span>`;
}
function setPanelOpen(open: boolean) {
  panel.classList.toggle("closed", !open);
  renderToggle();
  if (open && (innerHeight < 650 || innerWidth < 960)) closeOtherMenuPanels("mabar");
}
export function openPanel() {
  setPanelOpen(true);
}
export function closePanelOnSmall() {
  if (innerHeight < 650 || innerWidth < 960) setPanelOpen(false);
}

function desiredRacerCount() {
  if (roomMode === "team2") return Math.max(4, players.length);
  if (roomMode === "team4" || roomMode === "tourney") return 8;
  return players.length > 6 ? 8 : 6;
}

function renderLobby() {
  const active = mpActive();
  $("mpJoin").hidden = active;
  $("mpLobby").hidden = !active;
  renderToggle();
  if (!active) return;
  $("mpRoomCode").textContent = code;
  $("mpCap").textContent = `${players.length}/8`;

  const modeWrap = $("mpModes");
  if (mpIsHost()) {
    modeWrap.innerHTML = MODE_LIST.map(
      (m) =>
        `<button type="button" data-mpmode="${m}" class="${roomMode === m ? "on" : "alt"}">${MODE_LABELS[m]}</button>`,
    ).join("");
    modeWrap.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
      b.onclick = () => {
        const m = b.dataset.mpmode as R.GameMode;
        if (m && m !== roomMode) send({ t: "mode", mode: m });
      };
    });
  } else {
    modeWrap.innerHTML = `<div class="mp-mode-badge">MODE: ${MODE_LABELS[roomMode]}</div>`;
  }

  const isTeam = roomMode === "team2" || roomMode === "team4";
  $("mpTeamBar").hidden = !isTeam;
  if (isTeam) {
    const me = players.find((p) => p.id === myId);
    const myTeam = me?.team === 1 ? 1 : 0;
    const sw = $("mpSwitchTeam");
    sw.textContent =
      myTeam === 0 ? "TIM MERAH • PINDAH BIRU" : "TIM BIRU • PINDAH MERAH";
    sw.className = myTeam === 0 ? "team-red" : "team-blue";
  }

  const tInfo = $("mpTourneyInfo");
  if (roomMode === "tourney" && tourneyState) {
    tInfo.hidden = false;
    const leader = tourneyState.standings[0];
    tInfo.textContent = tourneyState.champion
      ? `JUARA TURNAMEN: ${tourneyState.champion.name} (${tourneyState.champion.points} POIN)`
      : `TURNAMEN RONDE ${tourneyState.round}/${tourneyState.totalRounds}` +
        (leader ? ` • PIMPIN: ${leader.name} (${leader.points}p)` : "");
  } else if (roomMode === "tourney") {
    tInfo.hidden = false;
    tInfo.textContent = "TURNAMEN 8 PEMBALAP • 3 SERI POIN";
  } else {
    tInfo.hidden = true;
  }

  $("mpPlayers").innerHTML = players
    .map((p) => {
      const teamTag = isTeam
        ? `<em class="mp-tb ${p.team === 1 ? "b" : "r"}">${p.team === 1 ? "BIRU" : "MERAH"}</em>`
        : "";
      const pts =
        roomMode === "tourney" && tourneyState
          ? tourneyState.standings.find((s) => s.id === p.id)?.points
          : undefined;
      const guildTag = p.guild
        ? `<span class="mp-gb" style="border-color:${p.guild.color};color:${p.guild.color}">[${escHtml(p.guild.name.slice(0, 8))}]</span>`
        : "";
      const talkIc =
        (p.id === myId ? isLocalTalking() : isPeerSpeaking(p.id) || p.speaking)
          ? `<span class="mp-spk" title="Sedang bicara">${svgIcon("mic", 12)}</span>`
          : "";
      return (
        `<li><i style="background:${riderColors[p.pilot] || "#ff4838"}"></i>` +
        teamTag +
        guildTag +
        `<span class="mp-pname">${escHtml(p.name)}` +
        `${p.id === myId ? " (kamu)" : ""}${p.id === hostId ? " " + svgIcon("crown", 13) : ""}${p.disc ? " (putus…)" : ""}</span>` +
        talkIc +
        `${typeof pts === "number" ? `<span class="mp-pts">${pts}P</span>` : ""}` +
        `<b>${p.ready || p.id === hostId ? "SIAP" : ""}</b></li>`
      );
    })
    .join("");
  const others = players.filter((p) => p.id !== myId);
  const startBtn = $("mpStart") as HTMLButtonElement;
  const readyBtn = $("mpReady") as HTMLButtonElement;
  const canGuestJoinOpenSocial = !mpIsHost() && roomMode === "social" && roomOpen;
  startBtn.hidden = !mpIsHost() && !canGuestJoinOpenSocial;
  startBtn.disabled = roomMode !== "social" && others.some((p) => !p.ready);
  startBtn.textContent =
    roomMode === "social"
      ? "MASUK ISLAND"
      : roomMode === "tourney"
        ? "MULAI TURNAMEN"
        : roomMode === "boss"
          ? "LAWAN NAGA"
          : "MULAI BARENG";
  readyBtn.hidden = mpIsHost() || canGuestJoinOpenSocial;
  readyBtn.textContent = myReady ? "BATAL SIAP" : "SIAP";
  readyBtn.classList.toggle("ok", myReady);
  readyBtn.classList.toggle("alt", !myReady);
  $("mpHint").textContent =
    roomMode === "social"
      ? mpIsHost()
        ? "Masuk Social Island langsung bareng — teman juga bisa menyusul pakai kode!"
        : "Mode Social Island santai! Tunggu host masuk atau tekan SIAP."
      : mpIsHost()
        ? others.length
          ? "Tunggu semua SIAP, lalu mulai bareng (maks 8 pemain)."
          : "Sendirian juga bisa mulai (AI melengkapi). Bagikan kode di atas."
        : "Tekan SIAP. Host pilih map, mode & mulai balapan.";
}

// ---------- slot / lineup ----------
function applyLineup() {
  const total = desiredRacerCount();
  R.setRacerCount(total);
  R.setGameMode(roomMode);
  slotOf.clear();
  slotNames.fill(null);
  slotSkins.fill(null);
  R.remoteSlots.clear();
  const mine = players.find((p) => p.id === myId);
  slotNames[0] = mine ? mine.name : null;
  slotPilots[0] = pilot;
  R.slotTeams[0] = mine?.team === 1 ? 1 : 0;
  let slot = 1;
  const usedPilots = new Set([pilot]);
  for (const p of players) {
    if (p.id === myId) continue;
    if (slot >= total) break;
    slotOf.set(p.id, slot);
    slotNames[slot] = p.name;
    slotPilots[slot] = p.pilot;
    slotSkins[slot] = { char: p.skin ?? -1, veh: p.veh ?? -1 };
    R.slotTeams[slot] = p.team === 1 ? 1 : 0;
    usedPilots.add(p.pilot);
    R.remoteSlots.add(slot);
    slot++;
  }
  const spare = [0, 1, 2, 3, 4, 5].filter((i) => !usedPilots.has(i));
  // Seimbangkan tim AI di mode tim (2v2 atau 4v4)
  let redCount = 0,
    blueCount = 0;
  for (let i = 0; i < slot; i++) {
    if (R.slotTeams[i] === 1) blueCount++;
    else redCount++;
  }
  for (; slot < total; slot++) {
    slotPilots[slot] = spare.shift() ?? slot % 6;
    if (redCount <= blueCount) {
      R.slotTeams[slot] = 0;
      redCount++;
    } else {
      R.slotTeams[slot] = 1;
      blueCount++;
    }
  }
  refreshLineup();
  hooks?.syncBoard();
}

function clearLineup() {
  slotOf.clear();
  targets.clear();
  clearSocialPeers();
  slotNames.fill(null);
  slotPilots.fill(null);
  slotSkins.fill(null);
  R.remoteSlots.clear();
  tourneyState = null;
  roomMode = "race";
  R.setGameMode("race");
  R.setRacerCount(6);
  for (const t of tags) t.style.display = "none";
  refreshLineup();
  hooks?.syncBoard();
}

// ---------- connection ----------
function clearWatchdog() {
  if (pongWatchdog) {
    clearTimeout(pongWatchdog);
    pongWatchdog = null;
  }
}
function pingNow(sock: WebSocket | null) {
  if (!sock || sock.readyState !== 1) return;
  try {
    sock.send(JSON.stringify({ t: "ping" }));
  } catch {
    sock.close();
    return;
  }
  clearWatchdog();
  pongWatchdog = setTimeout(() => {
    if (ws === sock) sock.close();
  }, 4500);
}
function connect(then: () => void) {
  if (ws && ws.readyState === 1) return then();
  pendingOnOpen.push(then);
  if (ws && ws.readyState === 0) return;
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  let base = location.pathname.replace(/[^/]*$/, "");
  if (location.pathname.endsWith("/sora-rush")) base = location.pathname + "/";
  const sock = new WebSocket(`${proto}//${location.host}${base}ws`);
  ws = sock;
  sock.onopen = () => {
    if (ws !== sock) return;
    reconnectDelay = 900;
    if (heartbeat) clearInterval(heartbeat);
    // Heartbeat rapat (5 dtk) + watchdog 4.5 dtk supaya socket setengah mati
    // di phone setelah pindah aplikasi (WhatsApp/share kode) langsung ketahuan & resync.
    heartbeat = setInterval(() => {
      if (ws !== sock || sock.readyState !== 1) return;
      pingNow(sock);
    }, 5000);
    const queued = pendingOnOpen;
    pendingOnOpen = [];
    for (const fn of queued) fn();
  };
  sock.onmessage = (e) => {
    clearWatchdog();
    let parsed: any;
    try {
      parsed = JSON.parse(e.data);
    } catch {
      return;
    }
    onMessage(parsed);
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    if (heartbeat) clearInterval(heartbeat);
    clearWatchdog();
    ws = null;
    pendingOnOpen = [];
    if (!intentionalLeave && code && myId) {
      msg("Koneksi putus, nyambung ulang…");
      openPanel();
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        connect(() =>
          send({
            t: "join",
            code,
            resumeId: myId,
            name: nameOf(),
            pilot,
            skin: mySkin.char,
            veh: mySkin.veh,
          }),
        );
      }, reconnectDelay) as unknown as number;
      reconnectDelay = Math.min(6000, reconnectDelay * 2);
      renderLobby();
      hooks?.update();
      return;
    }
    const wasRacing = mpRacing();
    shutdownVoice();
    incomingTrade = null;
    outgoingTrade = null;
    notifyTradeUi();
    code = "";
    lobbyVer = 0;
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

function wakeResync() {
  if (intentionalLeave || !code || !myId) return;
  if (ws && ws.readyState === 1) {
    send({ t: "sync" });
    pingNow(ws);
  } else if (!ws || ws.readyState >= 2) {
    clearTimeout(reconnectTimer);
    reconnectDelay = 900;
    connect(() =>
      send({
        t: "join",
        code,
        resumeId: myId,
        name: nameOf(),
        pilot,
        skin: mySkin.char,
        veh: mySkin.veh,
      }),
    );
  }
}

async function onMessage(m: any) {
  if (m.t === "pong") {
    const ids: string[] = m.ids || [];
    const mine = players.map((p) => p.id);
    const verMismatch = typeof m.ver === "number" && m.ver !== lobbyVer;
    if (
      code &&
      (verMismatch ||
        ids.length !== mine.length ||
        ids.some((id) => !mine.includes(id)))
    ) {
      send({ t: "sync" });
    }
    return;
  }
  if (m.t === "error") {
    openPanel();
    if (m.msg === "Room tidak ditemukan" && code) {
      intentionalLeave = true;
      code = "";
      lobbyVer = 0;
      players = [];
      started = false;
      clearLineup();
      renderLobby();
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
    if (typeof m.ver === "number") lobbyVer = m.ver;
    hostId = m.hostId;
    if (m.mode) roomMode = m.mode;
    if (m.tourney !== undefined) tourneyState = m.tourney;
    players = m.players;
    if (m.t === "welcome") openPanel();
    for (const p of players)
      if (p.id !== myId && before.size && !before.has(p.id)) {
        toast(p.name + " masuk room!");
        openPanel();
      }
    roomOpen = !!m.started;
    if (!m.started) started = false;
    const me = players.find((p) => p.id === myId);
    if (me) myReady = me.ready;
    syncVoicePeerSet(players.filter((p) => p.id !== myId && !p.disc).map((p) => p.id));
    if (roomMode === "social") {
      setSocialPeers(players, myId);
    }
    notifyTradeUi();
    applyLineup();
    renderLobby();
    hooks?.update();
    if (
      m.course !== hooks.getCourse() &&
      R.state === "menu" &&
      !(roomMode === "social" && m.started)
    )
      await hooks.loadCourse(m.course);
    return;
  }
  if (m.t === "left") {
    removeSocialPeer(m.id);
    const slot = slotOf.get(m.id);
    if (slot !== undefined && started) {
      R.remoteSlots.delete(slot);
      targets.delete(slot);
      slotNames[slot] = null;
      hooks.syncBoard();
    }
    return;
  }
  if (m.t === "start") {
    players = m.players;
    if (m.mode) roomMode = m.mode;
    if (m.tourney !== undefined) tourneyState = m.tourney;
    started = true;
    finishSentForRound = false;
    if (roomMode === "social") {
      setSocialPeers(players, myId);
      if (Array.isArray(m.socialStates)) {
        for (const st of m.socialStates) {
          if (st.id && st.id !== myId) applyRemoteSocialState(st.id, st);
        }
      }
      renderLobby();
      const myIdx = Math.max(0, players.findIndex((p) => p.id === myId));
      hooks.startSocial(myIdx, players.length);
      hooks.update();
      return;
    }
    applyLineup();
    renderLobby();
    if (m.course !== hooks.getCourse()) await hooks.loadCourse(m.course);
    const wait = Math.min(
      1500,
      Math.max(0, typeof m.delay === "number" ? m.delay : m.at - Date.now()),
    );
    setTimeout(() => {
      hooks.startRace({
        bossMaxHp: m.boss?.maxHp ?? 500,
        remoteBoss: roomMode === "boss",
      });
      // Semua pemain manusia ditempatkan sesuai urutan lobby agar tidak numpuk di garis start.
      const gridX = [0, -3.4, 3.4, -2.15, 2.15, 0, -3.4, 3.4];
      players.forEach((p, idx) => {
        const gx = gridX[idx] ?? 0;
        const gd = Math.ceil(idx / 2) * 5;
        const targetRacer =
          p.id === myId
            ? R.player
            : slotOf.has(p.id)
              ? R.racers[slotOf.get(p.id)!]
              : null;
        if (targetRacer) {
          targetRacer.d = gd;
          targetRacer.x = gx;
          targetRacer.target = gx;
          targetRacer.team = p.team === 1 ? 1 : 0;
        }
      });
      lastItem = "";
      hooks.update();
    }, wait);
    return;
  }
  if (m.t === "tourneyUpdate" || m.t === "tourneyEnd") {
    tourneyState = m.tourney;
    if (m.t === "tourneyEnd") {
      started = false;
      if (tourneyState?.champion) {
        cue("tourneyWin");
        toast("JUARA TURNAMEN: " + tourneyState.champion.name + "!");
      }
    }
    renderLobby();
    hooks?.update();
    return;
  }
  if (m.t === "bossState") {
    syncBossFromServer(m.hp, m.maxHp, !!m.defeated);
    if (m.defeated) toast("BOSS NAGA DIKALAHKAN OLEH " + (m.by || "TIM") + "!");
    else if (m.by && m.by !== nameOf()) toast(m.by + " menghantam Naga!");
    return;
  }
  if (m.t === "state") {
    if (m.social || roomMode === "social") {
      applyRemoteSocialState(m.id, {
        sx: Number(m.sx) || 0,
        sz: Number(m.sz) || 0,
        sy: Number(m.sy) || 0,
        yaw: Number(m.yaw) || 0,
        v: Number(m.v) || 0,
        steer: Number(m.steer) || 0,
        act: Number(m.act) || 0,
      });
      return;
    }
    const slot = slotOf.get(m.id);
    if (slot === undefined || !R.racers[slot]) return;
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
  if (m.t === "use" && m.item === "PUSARAN") R.applyVortex(m.d, m.team);
  if (m.t === "use" && m.item === "ROKET") R.applyRocket(m.d, m.team);
  if (m.t === "emote") {
    const who = players.find((p) => p.id === m.id);
    const i = Math.max(0, Math.min(EMOTES.length - 1, m.e | 0));
    if (R.state === "social") {
      triggerSocialBubble(m.id, { emote: i, text: EMOTE_TEXT[i] });
    }
    toast((who ? who.name + ": " : "") + EMOTE_TEXT[i], i);
  }
  if (m.t === "chat") {
    const who = players.find((p) => p.id === m.id);
    const text =
      (typeof m.text === "string" && m.text.trim()) ||
      QUICK_CHATS[Math.max(0, Math.min(QUICK_CHATS.length - 1, m.q | 0))] ||
      "Halo!";
    if (R.state === "social") {
      triggerSocialBubble(m.id, { text });
    }
    toast((who ? who.name + ": " : "") + text);
  }
  if (m.t === "rematchVote") {
    toast("REMATCH " + m.votes + "/" + m.total);
    return;
  }
  if (m.t === "rtc") {
    void handleVoiceRtcSignal(m.from, m.kind, m.data);
    return;
  }
  if (m.t === "voice") {
    setRemotePeerSpeaking(m.id, !!m.speaking);
    setSocialPeerSpeaking(m.id, !!m.speaking);
    const p = players.find((x) => x.id === m.id);
    if (p) p.speaking = !!m.speaking;
    renderLobby();
    return;
  }
  if (m.t === "tradeSent" && m.trade) {
    outgoingTrade = m.trade;
    notifyTradeUi();
    toast(`Tawaran trade dikirim ke ${m.trade.toName}!`);
    return;
  }
  if (m.t === "tradeIncoming" && m.trade) {
    incomingTrade = m.trade;
    notifyTradeUi();
    cue("pickup");
    toast(`TAWARAN TRADE dari ${m.trade.fromName}!`);
    return;
  }
  if (m.t === "tradeError") {
    toast(m.msg || "Trade gagal");
    notifyTradeUi();
    return;
  }
  if (m.t === "tradeCancelled") {
    if (incomingTrade?.id === m.tradeId) incomingTrade = null;
    if (outgoingTrade?.id === m.tradeId) outgoingTrade = null;
    notifyTradeUi();
    toast("Trade dibatalkan: " + (m.reason || "teman keluar"));
    return;
  }
  if (m.t === "tradeDone") {
    if (incomingTrade?.id === m.tradeId) incomingTrade = null;
    if (outgoingTrade?.id === m.tradeId) outgoingTrade = null;
    if (m.accepted && m.trade) {
      const tr = m.trade as TradeInfo;
      if (tr.from === myId) {
        if (tr.coins > 0) spendCoins(tr.coins);
        if (tr.wantCoins > 0) addCoins(tr.wantCoins);
        if (tr.skinKind) revokeSkinFromTrade(tr.skinKind, tr.skinId);
        if (tr.wantSkinKind) grantSkinFromTrade(tr.wantSkinKind, tr.wantSkinId);
      } else if (tr.to === myId) {
        if (tr.wantCoins > 0) spendCoins(tr.wantCoins);
        if (tr.coins > 0) addCoins(tr.coins);
        if (tr.skinKind) grantSkinFromTrade(tr.skinKind, tr.skinId);
        if (tr.wantSkinKind) revokeSkinFromTrade(tr.wantSkinKind, tr.wantSkinId);
      }
      cue("buy");
      toast(`TRADE SUKSES dengan ${tr.from === myId ? tr.toName : tr.fromName}!`);
    } else {
      toast("Tawaran trade ditolak.");
    }
    notifyTradeUi();
    return;
  }
}

// ---------- per-frame ----------
export function mpTick(dt: number) {
  panel.hidden = R.state !== "menu";
  const inPhoto = document.body.classList.contains("photo-mode");
  emoteBar.hidden =
    inPhoto ||
    !(
      (mpActive() && (R.state === "race" || R.state === "finish")) ||
      R.state === "social"
    );
  if (!mpActive()) return;
  if (R.state === "social") {
    for (const t of tags) t.style.display = "none";
    if (started) {
      sendTimer -= dt;
      if (sendTimer <= 0) {
        sendTimer = 1 / 15;
        send({
          t: "state",
          social: 1,
          sx: +socialLocal.sx.toFixed(2),
          sz: +socialLocal.sz.toFixed(2),
          sy: +socialLocal.sy.toFixed(2),
          yaw: +socialLocal.yaw.toFixed(3),
          v: +socialLocal.v.toFixed(2),
          steer: +socialLocal.steer.toFixed(2),
          act: socialLocal.act,
        });
      }
    }
    return;
  }
  const now = performance.now();
  const finishD = track.length * track.laps;
  for (const [slot, tg] of targets) {
    const a = R.racers[slot];
    if (!a) continue;
    const age = Math.min(0.35, (now - tg.at) / 1000);
    const goalD = a.finished
      ? Math.min(tg.d, finishD)
      : Math.min(finishD, tg.d + (tg.v / 3.6) * age);
    const k = 1 - Math.exp(-dt * 10);
    a.d += (goalD - a.d) * k;
    a.x += (tg.x - a.x) * k;
  }
  for (let slot = 1; slot < R.MAX_RACERS; slot++) {
    const tag = tags[slot - 1];
    const a = R.racers[slot];
    const show =
      !!a &&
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
    const isTeam = R.isTeamMode();
    tag.textContent = isTeam
      ? `${a.team === 1 ? "[B] " : "[M] "}${slotNames[slot]}`
      : slotNames[slot];
    tag.style.borderColor = isTeam
      ? a.team === 1
        ? "#54b9ff"
        : "#ff5a4f"
      : "#ffcb54";
    tag.style.display = "block";
    tag.style.left = pos.x + "px";
    tag.style.top = pos.y + "px";
  }
  if (started && (R.state === "race" || R.state === "finish")) {
    if (R.state === "finish" && !finishSentForRound) {
      finishSentForRound = true;
      send({
        t: "finish",
        time: R.timer,
        place: R.place(),
        racers: R.racers.length,
      });
    }
    sendTimer -= dt;
    if (sendTimer <= 0) {
      sendTimer = 1 / 12;
      const a = R.player;
      send({
        t: "state",
        d: a.d,
        x: a.x,
        v: a.v,
        steer: a.steer,
        drift: a.drift,
        turbo: a.turbo,
        slow: a.slow,
        shield: a.shield,
        magnet: a.magnet,
        coins: a.coins,
        rocket: a.rocket,
        air: a.air,
        jump: a.jump,
        item: a.item,
        finished: a.finished,
      });
    }
    if (lastItem && !R.player.item)
      send({ t: "use", item: lastItem, d: R.player.d });
    lastItem = R.player.item;
  }
}

// ---------- actions used by main ----------
export function mpGo() {
  if (mpIsHost()) send({ t: "start" });
  else if (roomMode === "social" && roomOpen) {
    started = true;
    setSocialPeers(players, myId);
    const myIdx = Math.max(0, players.findIndex((p) => p.id === myId));
    hooks.startSocial(myIdx, players.length);
    hooks.update();
  } else {
    myReady = !myReady;
    send({ t: "ready", ready: myReady });
    renderLobby();
  }
}
export function mpNextTourneyRound() {
  if (!mpActive() || !mpIsHost() || roomMode !== "tourney") return false;
  send({ t: "nextRound" });
  return true;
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
  if (R.state === "social") {
    triggerSocialBubble("me", { emote: i, text: EMOTE_TEXT[i] });
    cue("click");
    if (mpActive()) send({ t: "emote", e: i });
    return;
  }
  showBubble(i);
  if (mpActive()) send({ t: "emote", e: i });
  else toast(EMOTE_TEXT[i], i);
}
export function mpChat(q: number, customText?: string) {
  const text = (customText || QUICK_CHATS[q] || "Halo!").slice(0, 28);
  if (R.state === "social") {
    triggerSocialBubble("me", { text });
    cue("click");
  }
  if (mpActive()) send({ t: "chat", q, text });
  else toast(text);
}
export function mpRoomCode() {
  return code;
}
export function mpRematch() {
  if (!mpActive()) return false;
  send({ t: "rematch" });
  toast("REMATCH — menunggu teman…");
  return true;
}
export function mpBackToLobby() {
  started = false;
  myReady = false;
  targets.clear();
  send({ t: "again" });
  openPanel();
  renderLobby();
}

export function initMultiplayer(h: Hooks) {
  hooks = h;
  R.setBossHitHook((dmg) => {
    if (mpActive() && started && roomMode === "boss") send({ t: "bossHit", dmg });
  });
  setSocialTeleportSyncHook(mpForceSocialSync);
  initVoice({
    isMabarActive: mpActive,
    getPeerIds: () => players.filter((p) => p.id !== myId && !p.disc).map((p) => p.id),
    sendRtc: (to, kind, data) => send({ t: "rtc", to, kind, data }),
    sendVoiceSpeaking: (speaking) => send({ t: "voice", speaking }),
    onStatusChange: () => {
      renderLobby();
      const mb = document.getElementById("mpMicBtn");
      if (mb) mb.classList.toggle("talking", isLocalTalking());
    },
    notify: (t) => toast(t),
  });
  onGuildChange(() => {
    if (mpActive()) send({ t: "guild", guild: getMyGuildTag() });
  });
  onProgressChange(() => {
    if (mpActive()) {
      const un = getUnlockedSkins();
      send({ t: "wallet", coins: getCoins(), unlockedChars: un.char, unlockedVehs: un.veh });
    }
  });
  const mpMicBtn = $("mpMicBtn");
  const startMic = (e: PointerEvent) => {
    e.preventDefault();
    mpMicBtn.setPointerCapture(e.pointerId);
    void startPushToTalk();
  };
  const stopMic = () => stopPushToTalk();
  mpMicBtn.addEventListener("pointerdown", startMic);
  mpMicBtn.addEventListener("pointerup", stopMic);
  mpMicBtn.addEventListener("pointercancel", stopMic);
  mpMicBtn.addEventListener("lostpointercapture", stopMic);
  $("mpTradeBtn").onclick = () => {
    window.dispatchEvent(new CustomEvent("sora:openTrade"));
  };
  const q = new URLSearchParams(location.search).get("room");
  $("mpToggle").onclick = () => {
    setPanelOpen(panel.classList.contains("closed"));
  };
  $("mpSwitchTeam").onclick = () => {
    send({ t: "team" });
  };
  $("mpCopy").onclick = async () => {
    if (!code) return;
    const url = `${location.origin}${location.pathname}?room=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      toast("Link room " + code + " disalin!");
    } catch {
      toast("Kode room: " + code);
    }
  };
  $("mpCreate").onclick = () => {
    intentionalLeave = false;
    const un = getUnlockedSkins();
    connect(() =>
      send({
        t: "create",
        name: nameOf(),
        pilot,
        course: h.getCourse(),
        mode: R.gameMode,
        skin: mySkin.char,
        veh: mySkin.veh,
        guild: getMyGuildTag(),
        coins: getCoins(),
        unlockedChars: un.char,
        unlockedVehs: un.veh,
      }),
    );
  };
  $("mpJoinBtn").onclick = () => {
    const c = ($("mpCode") as HTMLInputElement).value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (c.length < 4) return msg("Isi kode room dulu");
    intentionalLeave = false;
    const un = getUnlockedSkins();
    connect(() =>
      send({
        t: "join",
        code: c,
        name: nameOf(),
        pilot,
        skin: mySkin.char,
        veh: mySkin.veh,
        guild: getMyGuildTag(),
        coins: getCoins(),
        unlockedChars: un.char,
        unlockedVehs: un.veh,
      }),
    );
  };
  $("mpReady").onclick = () => {
    myReady = !myReady;
    send({ t: "ready", ready: myReady });
    renderLobby();
  };
  $("mpStart").onclick = () => {
    if (!mpIsHost() && roomMode === "social" && roomOpen) {
      started = true;
      setSocialPeers(players, myId);
      const myIdx = Math.max(0, players.findIndex((p) => p.id === myId));
      hooks.startSocial(myIdx, players.length);
      hooks.update();
      return;
    }
    send({ t: "start" });
  };
  const emWrap = $("mpEmotes");
  makeScrollable(emWrap);
  EMOTES.forEach((_e, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "alt";
    b.innerHTML = emoteSvg(i, 21);
    b.title = EMOTE_TEXT[i];
    b.setAttribute("aria-label", "Emot " + EMOTE_TEXT[i]);
    b.onclick = () => mpEmote(i);
    emWrap.append(b);
  });
  $("mpLeave").onclick = () => {
    intentionalLeave = true;
    clearTimeout(reconnectTimer);
    shutdownVoice();
    send({ t: "leave" });
    ws?.close();
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) wakeResync();
  });
  window.addEventListener("focus", wakeResync);
  window.addEventListener("online", wakeResync);
  // Buka otomatis saat ada ?room=KODE atau layar tinggi; tutup di layar pendek agar menu lapang.
  setPanelOpen(!!q || innerHeight >= 820);
  if (q) {
    ($("mpCode") as HTMLInputElement).value = q
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    setTimeout(() => ($("mpJoinBtn") as HTMLButtonElement).click(), 450);
  }
  renderLobby();
}
