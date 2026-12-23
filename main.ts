import { bindControls } from "./controls";
import { hazardHint } from "./hazards";
import { riderNames, riderColors } from "./characters";
import {
  pilot,
  choosePilot,
  pilotFor,
  dimensions,
  qualities,
  refreshLineup,
  effectiveTier,
  effectiveTierLabel,
  reportFrameTime,
  type Quality,
} from "./world";
import "./selector.css";
import "./style.css";
import * as R from "./race";
import { boss } from "./boss";
import { track, course, tracks, courseNames } from "./courses";
import { cue, updateAudio } from "./audio";
import {
  setup,
  draw,
  resize,
  point,
  wingAngle,
  quality,
  changeQuality,
  socialScreenPos,
  updateSocialRankBoard,
  updateSocialGuildBoard,
  resetSocialCamera,
  captureSocialPhoto,
} from "./world";
import { sky } from "./sky";
import {
  initMultiplayer,
  mpTick,
  mpActive,
  mpRacing,
  mpIsHost,
  mpGo,
  mpMode,
  mpTourney,
  mpNextTourneyRound,
  mpOnCourse,
  mpOnPilot,
  mpBackToLobby,
  mpCanCourse,
  mpEmote,
  mpChat,
  mpRoomCode,
  mpPlayerCount,
  mpOnlinePeers,
  mpSendTradeOffer,
  mpRespondTrade,
  getPendingTrades,
  onTradeUiChange,
  mpRematch,
  closePanelOnSmall,
  slotNames,
} from "./multiplayer";
import {
  initExtras,
  extrasTick,
  svgIcon,
  emoteSvg,
  makeScrollable,
  openRankPanel,
  openGuildPanel,
  openTradePanel,
  refreshTradeUi,
  toast,
  syncVolumeUi,
  syncWalletUi,
} from "./extras";
import { getMyGuild, getMyGuildTag, onGuildChange } from "./guild";
import { startPushToTalk, stopPushToTalk, isLocalTalking, isPeerSpeaking } from "./voice";
import {
  SOCIAL_DISTRICTS,
  socialEnv,
  cycleTimeMode,
  toggleWeatherMode,
  timeModeLabel,
  miniGame,
  startMiniGame,
  stopMiniGame,
  pullFishingRod,
  islandEvent,
  triggerNextIslandEvent,
  setSocialSystemHooks,
  SPRINT_GATES,
  type SocialDistrictId,
} from "./socialSystems";
import { addCoins, finishCoinBonus } from "./progression";
import {
  calcRacePoints,
  fetchLeaderboard,
  getPlayerName,
  submitLeaderboard,
} from "./leaderboard";
import {
  stepSocial,
  resetSocial,
  clearSocialPeers,
  socialLocal,
  socialPeerEntries,
  headBubbles,
  currentZone,
  nearTeleportPad,
  nearTreehouseLift,
  onTreehouseBalcony,
  teleportToDistrict,
  teleportSocialRaw,
  rideTreehouseLift,
  startTreehouseSlide,
  drawSocialMinimap,
  hitTestMinimapDistrict,
  QUICK_CHATS,
  nudgeSocialCam,
  peerBadgeColor,
  setSocialAnalog,
  autoForwardEnabled,
  autoForwardActive,
  toggleAutoForward,
  type SocialZone,
} from "./social";

const el = (s: string) => document.getElementById(s)!,
  canvas = (s: string) => el(s) as HTMLCanvasElement;
const go = el("go") as HTMLButtonElement,
  petals = canvas("petals"),
  c = petals.getContext("2d")!,
  map = canvas("map").getContext("2d")!;
let prev = 0,
  acc = 0,
  t = 0,
  ready = false,
  lastState = "",
  lastItem = "",
  soloMode: R.GameMode = "race",
  finishProcessed = false,
  lastFinishCoins = 0,
  lastFinishPoints = 0,
  lastGlobalRank = 0,
  shutterFlash = 0,
  photoMode = false;
const coarse = matchMedia("(pointer:coarse),(max-width:950px)");
const touch = () => coarse.matches;
const extraAiNames = ["KAZE", "SORA"];
const extraAiColors = ["#49dd98", "#ff6242"];

function size() {
  resize();
  const ww = canvas("world").width;
  const wh = canvas("world").height;
  // Tajam penuh hingga 4K (3840x2160) di PC/4K, ringan & terukur di phone/HEMAT
  const tier = effectiveTier();
  const maxW = tier >= 3 ? 3840 : tier >= 2 ? 2560 : 1440;
  const s = Math.min(1, maxW / Math.max(1, ww));
  petals.width = Math.max(1, Math.round(ww * s));
  petals.height = Math.max(1, Math.round(wh * s));
  c.setTransform(petals.width / 1440, 0, 0, petals.height / 810, 0, 0);
  if (ready) draw(t, 0);
}
window.onresize = () => {
  size();
  if (R.state === "menu") sky(canvas("sky"));
  if (display.open) refreshChoices();
};
const fmt = (n: number) => {
  const units = Math.round(n * 100);
  return (
    Math.floor(units / 6000) +
    ":" +
    ((units % 6000) / 100).toFixed(2).padStart(5, "0")
  );
};
function set(id: string, text: string, pop = false) {
  const e = el(id);
  if (e.textContent === text) return;
  e.textContent = text;
  if (pop && text) {
    e.classList.remove("pop");
    void e.offsetHeight;
    e.classList.add("pop");
  }
}
const names = riderNames,
  colors = riderColors;

// Solo mode selector di menu (BALAP, BOSS NAGA, TIM 2v2, TIM 4v4, SOCIAL ISLAND)
const modeRow = document.createElement("div");
modeRow.id = "modeRow";
modeRow.setAttribute("role", "group");
modeRow.setAttribute("aria-label", "Mode balap dan pulau santai");
const soloModes: { mode: R.GameMode; label: string }[] = [
  { mode: "race", label: "BALAP" },
  { mode: "boss", label: "BOSS NAGA" },
  { mode: "team2", label: "TIM 2v2" },
  { mode: "team4", label: "TIM 4v4" },
  { mode: "social", label: "SOCIAL ISLAND" },
];
modeRow.innerHTML = soloModes
  .map(
    (m) =>
      `<button type="button" data-smode="${m.mode}" class="${m.mode === soloMode ? "on" : ""}">${m.label}</button>`,
  )
  .join("");
el("course").after(modeRow);
makeScrollable(modeRow);

const socialMenuHint = document.createElement("div");
socialMenuHint.id = "socialMenuHint";
socialMenuHint.hidden = true;
socialMenuHint.textContent = "4 DISTRIK BARU • 4 MINI GAME • CUACA & EVENT • GUILD & VOICE";
el("personal").after(socialMenuHint);

function applySoloMode(m: R.GameMode) {
  soloMode = m;
  if (!mpActive()) {
    R.setGameMode(m);
    if (m !== "social") {
      const cnt = m === "team2" ? 4 : m === "team4" ? 8 : 6;
      R.setRacerCount(cnt);
      for (let i = 0; i < R.MAX_RACERS; i++) R.slotTeams[i] = i % 2;
      refreshLineup();
      syncBoard();
    }
  }
  modeRow.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
    b.classList.toggle("on", b.dataset.smode === soloMode);
  });
  update();
}
modeRow.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
  b.onclick = () => {
    R.audio();
    cue("click");
    applySoloMode(b.dataset.smode as R.GameMode);
  };
});

const picker = document.createElement("section");
picker.id = "pilot";
picker.setAttribute("aria-label", "Pilih pembalap");
picker.innerHTML = `<button id="backPilot" aria-label="Pembalap sebelumnya">❮</button>
<button id="pick" aria-label="Ganti pembalap">
<svg viewBox="0 0 52 46" aria-hidden="true"><path fill="var(--team)" d="M7 25C7 0 45 0 45 25L50 40H2Z"/><path d="M4 23H48L41 40H11Z" fill="#121b35"/><path fill="#fff2d6" d="M11 26L21 28V32L11 30ZM41 26L31 28V32L41 30Z"/><path fill="#ffb932" d="M0 0L26 14L52 0L40 17L26 22L12 17Z"/><circle fill="#fff3cd" cx="26" cy="15" r="5"/></svg>
<span><small>PEMBALAP</small><strong id="pilotName"></strong></span></button>
<button id="nextPilot" aria-label="Pembalap berikutnya">❯</button>`;
document.body.append(picker);

const display = document.createElement("dialog");
display.id = "display";
display.setAttribute("aria-label", "Gambar dan kontrol");
display.innerHTML = `<div><h2>Kualitas gambar</h2><button aria-label="Tutup" id="closeDisplay">✕</button></div>
<section aria-label="Pilih kualitas"></section>
<div class="mobile-settings">
<h2>Kontrol phone</h2>
<section id="ctrlModes" aria-label="Gaya kontrol phone">
<button data-ctrl="stick">Joystick</button>
<button data-ctrl="buttons">Tombol</button></section>
</div>
<div class="mobile-settings">
<h2>Ukuran tombol</h2>
<section id="padSizes" aria-label="Ukuran tombol sentuh">
<button data-pad="compact">Ringkas</button>
<button data-pad="normal">Sedang</button>
<button data-pad="large">Besar</button></section>
</div><p id="displayTip"></p>`;
function configurePad(name: string) {
  const buttons = display.querySelectorAll<HTMLButtonElement>("[data-pad]");
  const mode = Array.from(buttons).some((b) => b.dataset.pad === name)
    ? name
    : "normal";
  document.body.dataset.pad = mode;
  for (const button of buttons)
    button.setAttribute("aria-pressed", String(mode === button.dataset.pad));
}
function configureCtrl(name: string) {
  const buttons = display.querySelectorAll<HTMLButtonElement>("[data-ctrl]");
  const mode = name === "buttons" ? "buttons" : "stick";
  document.body.dataset.ctrl = mode;
  for (const button of buttons)
    button.setAttribute("aria-pressed", String(mode === button.dataset.ctrl));
}
let padChoice = "normal";
let ctrlChoice = "stick";
try {
  padChoice = localStorage.soraPad || padChoice;
  ctrlChoice = localStorage.soraControlMode || ctrlChoice;
} catch {}
configurePad(padChoice);
configureCtrl(ctrlChoice);
document.body.append(display);
let resumeDisplay = false;
function refreshChoices() {
  set(
    "displayTip",
    touch()
      ? "Mode AUTO menyesuaikan efek & resolusi secara otomatis agar mulus di phone. Geser DRIFT ke ITEM sambil drift."
      : `Mode AUTO menyesuaikan efek brutal & resolusi hingga 4K secara otomatis (aktif: ${effectiveTierLabel()}).`,
  );
  const sub = [
    `Otomatis (${effectiveTierLabel()})`,
    "Beban ringan",
    "Detail tinggi",
    "Maksimum / 4K",
  ];
  display.querySelector("section")!.innerHTML = qualities
    .map(
      (q, i) =>
        `<button data-mode="${q}" aria-pressed="${q === quality}"><strong>${q}</strong><span>${dimensions(q).join(" × ")}</span><small>${sub[i]}</small></button>`,
    )
    .join("");
}
function showDisplay() {
  resumeDisplay = R.state === "race";
  if (resumeDisplay) R.pause();
  refreshChoices();
  display.showModal();
}
display.onclick = (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  if (b.dataset.ctrl) {
    configureCtrl(b.dataset.ctrl);
    try {
      localStorage.soraControlMode = b.dataset.ctrl;
    } catch {}
    cue("click");
    return;
  }
  if (b.dataset.pad) {
    configurePad(b.dataset.pad);
    try {
      localStorage.soraPad = b.dataset.pad;
    } catch {}
    cue("click");
    return;
  }
  if (b.dataset.mode) {
    changeQuality(b.dataset.mode as Quality);
    size();
  }
  display.close();
};
display.onclose = () => {
  if (resumeDisplay && R.state === "paused" && !document.hidden) R.pause();
  resumeDisplay = false;
  update();
};

// Dinamis 4 / 6 / 8 baris #leaders (tepat sesuai R.racers.length agar check-layout.mjs selalu akurat).
let board: HTMLDivElement[] = [];
function slotDisplayName(i: number) {
  if (slotNames[i]) return slotNames[i]!;
  if (i >= 6) return extraAiNames[i - 6] || "AI-" + (i + 1);
  return names[pilotFor(i)];
}
function slotDotColor(i: number) {
  if (R.isTeamMode()) return (R.racers[i]?.team ?? R.slotTeams[i] ?? (i % 2)) === 1 ? "#2b84e8" : "#f6372b";
  if (i >= 6) return extraAiColors[i - 6] || "#ffcb54";
  return colors[pilotFor(i)];
}
function selectPilot(dir: number) {
  if (!ready || R.state !== "menu") return;
  choosePilot(pilot + dir);
  mpOnPilot();
  syncBoard();
  draw(t, 0);
}
function syncBoard() {
  set("pilotName", names[pilot]);
  picker.style.setProperty("--team", colors[pilot]);
  const leaders = el("leaders");
  const count = R.racers.length;
  leaders.classList.toggle("compact8", count > 6);
  leaders.innerHTML = "";
  board = Array.from({ length: count }, (_, i) => {
    const row = document.createElement("div");
    const team = R.racers[i]?.team ?? R.slotTeams[i] ?? (i % 2);
    const cls = [
      !i ? "me" : "",
      R.isTeamMode() ? (team === 1 ? "tm-b" : "tm-r") : "",
    ]
      .filter(Boolean)
      .join(" ");
    if (cls) row.className = cls;
    const span = document.createElement("span");
    const dot = document.createElement("i");
    dot.style.background = slotDotColor(i);
    row.append(span, dot, document.createTextNode(slotDisplayName(i)));
    leaders.append(row);
    return row;
  });
  el("rank").innerHTML = `<strong id="pos"></strong>/${count}`;
}

function onRaceFinishOnce() {
  if (finishProcessed) return;
  finishProcessed = true;
  const pos = R.place();
  const ts = R.isTeamMode() ? R.teamScores() : null;
  const teamWon = ts ? ts.winner === R.player.team : false;
  const tState = mpTourney();
  const tourneyChampion =
    !!tState?.champion &&
    tState.champion.name === (slotNames[0] || getPlayerName());
  const bossWin = R.gameMode === "boss" && boss.defeated;

  lastFinishCoins = finishCoinBonus({
    place: pos,
    racers: R.racers.length,
    trackCoins: R.player.coins,
    mode: R.gameMode,
    bossDefeated: bossWin,
    teamWon,
    tourneyChampion,
  });
  addCoins(lastFinishCoins);
  syncWalletUi();

  lastFinishPoints = calcRacePoints({
    place: pos,
    racers: R.racers.length,
    isMabar: mpActive(),
    mode: R.gameMode,
    bossDefeated: bossWin,
    teamWon,
    tourneyChampion,
  });
  lastGlobalRank = 0;

  const pname = slotNames[0] || getPlayerName();
  void submitLeaderboard({
    name: pname,
    time: R.timer,
    points: lastFinishPoints,
    course,
    mode: R.gameMode,
    place: pos,
    racers: R.racers.length,
    won: R.gameMode === "boss" ? bossWin : R.isTeamMode() ? teamWon : pos === 1,
    bossDefeated: bossWin,
  }).then((res) => {
    lastGlobalRank = res.rank;
    if (R.state === "finish") update();
    if (res.rank > 0) {
      toast(`+${lastFinishCoins} KOIN • RANK GLOBAL #${res.rank}`);
    }
  });
}

function update() {
  const menu = R.state === "menu",
    social = R.state === "social",
    paused = R.state === "paused",
    end = R.state === "finish";
  if (lastState !== R.state) {
    resetControls();
    resetSocialStick();
    closeTopMore();
    if (!social && photoMode) setPhotoMode(false);
    if (end && R.gameMode !== "social") onRaceFinishOnce();
    if (menu) {
      finishProcessed = false;
      hideSocialOverlays();
      if (!mpActive()) {
        R.setGameMode(soloMode);
        if (soloMode !== "social") {
          const cnt = soloMode === "team2" ? 4 : soloMode === "team4" ? 8 : 6;
          if (R.racers.length !== cnt) {
            R.setRacerCount(cnt);
            syncBoard();
          }
        }
      }
    }
    lastState = R.state;
  }
  document.body.dataset.state = R.state;
  picker.hidden = !menu;
  modeRow.hidden = !menu || mpActive();
  for (const id of ["menu", "brand", "help", "sky"]) el(id).hidden = !menu;
  el("pause").hidden = menu || social;
  el("hud").hidden = menu || social;
  socialHud.hidden = !social;
  photoBar.hidden = !(social && photoMode);
  el("panel").hidden = !paused && !end;
  el("resume").hidden = end;
  const tState = mpTourney();
  const canNextRound =
    end &&
    mpActive() &&
    mpIsHost() &&
    mpMode() === "tourney" &&
    !!tState &&
    !tState.champion &&
    tState.round < tState.totalRounds;
  el("nextRound").hidden = !canNextRound;
  el("rematch").hidden = !(end && mpActive() && !canNextRound);
  set("quality", quality);

  const activeMode = mpActive() ? mpMode() : soloMode;
  const count = R.racers.length;
  const modeTag =
    activeMode === "social"
      ? "SOCIAL ISLAND"
      : activeMode === "boss"
      ? "BOSS NAGA"
      : activeMode === "team2"
        ? "TIM 2v2"
        : activeMode === "team4"
          ? "TIM 4v4"
          : activeMode === "tourney"
            ? "TURNAMEN 3 SERI"
            : `${count} PEMBALAP`;
  set(
    "personal",
    activeMode === "social"
      ? "PULAU SANTAI   ◆   SOCIAL ISLAND   ◆   BEBAS KELILING"
      : "3 LAP   ◆   " +
          modeTag +
          (R.record ? "   ◆   REKOR " + fmt(R.record) : ""),
  );
  socialMenuHint.hidden = !(menu && activeMode === "social");
  if (ready) {
    go.firstElementChild!.textContent =
      activeMode === "social"
        ? "MASUK ISLAND"
        : activeMode === "boss"
          ? "LAWAN NAGA"
          : activeMode === "tourney"
            ? "MULAI TURNAMEN"
            : "MULAI BALAP";
  }

  set(
    "label",
    courseNames[course] +
      (R.gameMode === "boss"
        ? " • BOSS NAGA"
        : R.isTeamMode()
          ? R.gameMode === "team4"
            ? " • TIM 4v4"
            : " • TIM 2v2"
          : R.gameMode === "tourney" && tState
            ? ` • TURNAMEN ${tState.round}/${tState.totalRounds}`
            : R.newRecord && end
              ? " • REKOR BARU"
              : " • KAZE GRAND PRIX"),
  );

  // Headline & subtitle panel jeda/finis
  if (end) {
    if (R.gameMode === "boss") {
      document.querySelector("h1")!.textContent = boss.defeated
        ? "BOSS NAGA KALAH!"
        : "NAGA LOLOS!";
      const remPct = Math.ceil((boss.hp / Math.max(1, boss.maxHp)) * 100);
      document.querySelector("p")!.textContent = boss.defeated
        ? `WAKTU ${fmt(R.timer)}  ·  ROKET KENA ${boss.rocketsHit}×`
        : `WAKTU ${fmt(R.timer)}  ·  SISA NAGA ${remPct}%`;
    } else if (R.isTeamMode()) {
      const ts = R.teamScores();
      document.querySelector("h1")!.textContent =
        ts.winner === 0
          ? "TIM MERAH MENANG!"
          : ts.winner === 1
            ? "TIM BIRU MENANG!"
            : "TIM SERI!";
      const myTeamName = R.player.team === 0 ? "MERAH" : "BIRU";
      document.querySelector("p")!.textContent =
        `MERAH ${ts.red}  —  ${ts.blue} BIRU  ·  KAMU: TIM ${myTeamName} (#${R.place()})`;
    } else if (R.gameMode === "tourney" && tState) {
      document.querySelector("h1")!.textContent = tState.champion
        ? `JUARA: ${tState.champion.name}!`
        : `RONDE ${tState.round}/${tState.totalRounds} • #${R.place()}`;
      document.querySelector("p")!.textContent = tState.champion
        ? `TOTAL ${tState.champion.points} POIN TURNAMEN`
        : `WAKTU ${fmt(R.timer)}  ·  FINIS ${tState.finishedCount}/${tState.totalPlayers}`;
    } else {
      document.querySelector("h1")!.textContent =
        R.place() === 1 ? "JUARA!" : `FINIS ${R.place()}/${count}`;
      document.querySelector("p")!.textContent =
        "WAKTU " + fmt(R.timer) + "   ·   REKOR " + fmt(R.record);
    }
  } else {
    document.querySelector("h1")!.textContent = "JEDA";
    document.querySelector("p")!.textContent =
      "LAP " +
      Math.min(3, Math.floor(R.player.d / track.length) + 1) +
      "/3  •  " +
      fmt(Math.max(0, R.timer));
  }

  // Ringkasan bawah panel
  if (end) {
    const rows: string[] = [];
    if (R.gameMode === "tourney" && tState) {
      tState.standings.slice(0, 5).forEach((s, i) => {
        rows.push(
          `<div class="${i === 0 ? "best" : ""}">#${i + 1} ${s.name}<span>${s.points} POIN</span></div>`,
        );
      });
    } else if (R.isTeamMode()) {
      const ts = R.teamScores();
      rows.push(
        `<div class="${ts.winner === 0 ? "best" : ""}">TIM MERAH<span>${ts.red} POIN</span></div>`,
      );
      rows.push(
        `<div class="${ts.winner === 1 ? "best" : ""}">TIM BIRU<span>${ts.blue} POIN</span></div>`,
      );
    } else {
      R.lapTimes.forEach((n, j) => {
        rows.push(
          `<div class="${n === Math.min(...R.lapTimes) ? "best" : ""}">LAP ${j + 1}<span>${fmt(n)}</span></div>`,
        );
      });
    }
    rows.push(
      `<div>HADIAH KOIN<span>+${lastFinishCoins} KOIN</span></div>`,
    );
    rows.push(
      `<div>RANK GLOBAL<span>+${lastFinishPoints} POIN${lastGlobalRank ? " • #" + lastGlobalRank : ""}</span></div>`,
    );
    el("summary").innerHTML = rows.join("");
  } else {
    el("summary").innerHTML =
      "<div>Tahan drift sambil belok<span>Lepas saat penuh</span></div><div>Hadiah<span>" +
      (touch() ? "Ketuk item atau geser dari drift" : "Tekan F") +
      "</span></div><div>Tambah kecepatan<span>Ikuti lawan dari dekat</span></div>";
  }
  updateAudio(0);
  syncVolumeUi();
}

let pendingSocial: { spawnIdx: number; total: number } | null = null;
function startSocialMode(spawnIdx = 0, total = 1) {
  if (!ready) {
    pendingSocial = { spawnIdx, total };
    return;
  }
  pendingSocial = null;
  acc = 0;
  setPhotoMode(false);
  if (!mpActive()) clearSocialPeers();
  resetSocial(spawnIdx, total);
  resetSocialCamera();
  R.startSocial();
  void fetchLeaderboard("points", "all").then((res) => {
    updateSocialRankBoard(res.entries);
  });
  updateSocialGuildBoard(getMyGuild());
  syncDrawerButtons();
  update();
}

function exitSocialMode() {
  stopPushToTalk();
  setPhotoMode(false);
  socDrawer.hidden = true;
  resetSocialStick();
  R.keys.clear();
  hideSocialOverlays();
  if (mpActive()) mpBackToLobby();
  R.home();
  update();
}

function start(opts?: { bossMaxHp?: number; remoteBoss?: boolean }) {
  if (!ready) return;
  acc = 0;
  lastItem = "-";
  finishProcessed = false;
  if (!mpActive()) {
    R.setGameMode(soloMode);
    if (soloMode === "social") {
      startSocialMode(0, 1);
      return;
    }
    const cnt = soloMode === "team2" ? 4 : soloMode === "team4" ? 8 : 6;
    R.setRacerCount(cnt);
    for (let i = 0; i < R.MAX_RACERS; i++) R.slotTeams[i] = i % 2;
    refreshLineup();
  }
  syncBoard();
  R.start(opts);
}

function toggleSound() {
  R.mute();
  el("waves").setAttribute(
    "d",
    R.sound ? "M16 9q3 3 0 6M19 6q6 6 0 12" : "M16 9l6 6m-6 0 6-6",
  );
  el("sound").setAttribute("aria-pressed", String(R.sound));
  syncVolumeUi();
}

const headerEl = document.querySelector("header")!;
const topMoreBtn = document.getElementById("topMoreBtn");
function closeTopMore() {
  headerEl.classList.remove("more-open");
  topMoreBtn?.setAttribute("aria-expanded", "false");
}
if (topMoreBtn) {
  topMoreBtn.onclick = (e) => {
    e.stopPropagation();
    R.audio();
    cue("click");
    const open = headerEl.classList.toggle("more-open");
    topMoreBtn.setAttribute("aria-expanded", String(open));
  };
  document.addEventListener("pointerdown", (e) => {
    if (
      headerEl.classList.contains("more-open") &&
      !(e.target as Element).closest("header")
    ) {
      closeTopMore();
    }
  });
}

const actions: Record<string, () => void> = {
  pause: () => {
    if (!mpRacing()) R.pause();
  },
  resume: R.pause,
  nextRound: () => {
    mpNextTourneyRound();
  },
  rematch: () => {
    if (!mpRematch()) start();
  },
  retry: () => {
    if (mpActive()) {
      mpBackToLobby();
      R.home();
    } else start();
  },
  home: () => {
    if (mpActive()) mpBackToLobby();
    R.home();
  },
  go: () => (mpActive() ? mpGo() : start()),
  sound: toggleSound,
  quality: showDisplay,
  backPilot: () => selectPilot(-1),
  nextPilot: () => selectPilot(1),
  pick: () => selectPilot(1),
  full: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen?.();
    } catch {}
  },
  prev: () =>
    mpCanCourse() && loadCourse((course + tracks.length - 1) % tracks.length),
  next: () => mpCanCourse() && loadCourse((course + 1) % tracks.length),
  select: () => mpCanCourse() && loadCourse((course + 1) % tracks.length),
};
for (const [id, fn] of Object.entries(actions))
  el(id).onclick = () => {
    R.audio();
    if (id !== "sound") cue("click");
    fn();
    update();
  };
if (!document.fullscreenEnabled) el("full").hidden = true;
const key = (s: string) =>
  (
    ({
      ArrowUp: "KeyW",
      ArrowLeft: "KeyA",
      ArrowRight: "KeyD",
      ArrowDown: "KeyS",
    }) as Record<string, string>
  )[s] || s;
function down(k: string) {
  if (R.state === "social") {
    if (k === "Escape" || k === "KeyP") {
      if (photoMode) setPhotoMode(false);
      else if (!socDrawer.hidden) socDrawer.hidden = true;
      else exitSocialMode();
      return;
    }
    if (k === "KeyF") {
      setPhotoMode(!photoMode);
      return;
    }
    if (k === "KeyM") {
      toggleSound();
      return;
    }
    if (k === "KeyT") {
      cycleTimeMode();
      syncDrawerButtons();
      toast("WAKTU: " + timeModeLabel());
      return;
    }
    if (k === "KeyR") {
      const w = toggleWeatherMode();
      syncDrawerButtons();
      toast("CUACA: " + w.toUpperCase());
      return;
    }
    if (k === "KeyE") {
      const actBtn = el("socZoneAction");
      if (!actBtn.hidden) actBtn.click();
      else {
        triggerNextIslandEvent();
        syncDrawerButtons();
      }
      return;
    }
    if (k === "KeyV") {
      void startPushToTalk();
      return;
    }
    // Shortcut keyboard 1-6: teleport langsung ke distrik!
    if (/^Digit[1-6]$/.test(k)) {
      const idx = Number(k.slice(5)) - 1;
      const dist = SOCIAL_DISTRICTS[idx];
      if (dist) {
        teleportToDistrict(dist.id);
        toast("TELEPORT: " + dist.name);
      }
      return;
    }
    if (miniGame.active === "pancing" && (k === "Space" || k === "Enter")) {
      pullFishingRod();
      syncWalletUi();
      return;
    }
    R.keys.add(k);
    return;
  }
  if (R.state === "menu" && (k === "KeyQ" || k === "KeyE")) {
    selectPilot(k === "KeyQ" ? -1 : 1);
    cue("click");
    return;
  }
  if (R.state === "menu" && (k === "KeyA" || k === "KeyD")) {
    actions[k === "KeyA" ? "prev" : "next"]();
    return;
  }
  if (k === "KeyP" || k === "Escape") {
    R.pause();
    update();
    return;
  }
  if (k === "KeyM") {
    toggleSound();
    return;
  }
  if (k === "Enter" && R.state !== "race") {
    if (R.state === "paused") R.pause();
    else if (mpActive()) mpGo();
    else start();
    update();
    return;
  }
  if (R.state !== "race") return;
  if (k === "KeyF") R.use();
  R.keys.add(k);
}
window.onkeydown = (e) => {
  if (e.repeat || display.open) return;
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement
  ) {
    if (e.code === "Enter" && e.target.id === "mpCode")
      document.getElementById("mpJoinBtn")?.click();
    return;
  }
  if (
    ["Space", "Enter", "ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"].includes(
      e.code,
    )
  )
    e.preventDefault();
  R.audio();
  down(key(e.code));
};
window.onkeyup = (e) => {
  const k = key(e.code);
  R.keys.delete(k);
  if (k === "KeyV") stopPushToTalk();
};
const resetControls = bindControls(
  (k) => {
    R.audio();
    down(k);
  },
  (k) => R.keys.delete(k),
  (x, active) => {
    if (active) R.audio();
    R.setAnalogSteer(x, active);
  },
);
let swipe = 0;
let socialDragX = 0;
canvas("world").onpointerdown = (e) => {
  if (R.state === "menu") {
    swipe = e.clientX;
    canvas("world").setPointerCapture(e.pointerId);
  } else if (R.state === "social") {
    socialDragX = e.clientX;
    canvas("world").setPointerCapture(e.pointerId);
  }
};
canvas("world").onpointermove = (e) => {
  if (R.state !== "social" || !canvas("world").hasPointerCapture(e.pointerId))
    return;
  const dx = e.clientX - socialDragX;
  socialDragX = e.clientX;
  nudgeSocialCam(-dx * 0.0065);
};
canvas("world").onpointerup = (e) => {
  if (!canvas("world").hasPointerCapture(e.pointerId)) return;
  if (R.state === "menu") {
    const delta = e.clientX - swipe;
    if (Math.abs(delta) > 35) {
      R.audio();
      selectPilot(delta < 0 ? 1 : -1);
      cue("click");
    }
  }
};
function blur() {
  resumeDisplay = false;
  resetControls();
  resetSocialStick();
  R.keys.clear();
  if (R.state === "race" && !mpRacing()) R.pause();
  update();
}
window.onblur = blur;
document.onvisibilitychange = () => {
  if (document.hidden) blur();
};

let route = new Path2D(),
  mapScale = 1,
  ox = 0,
  oy = 0;
function buildMap() {
  route = new Path2D();
  const pts = Array.from({ length: track.length / 8 + 1 }, (_, i) =>
    point(i * 8),
  );
  const xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.z);
  const l = Math.min(...xs),
    r = Math.max(...xs),
    u = Math.min(...ys),
    b = Math.max(...ys);
  mapScale = Math.min(172 / (r - l), 182 / (b - u));
  ox = 100 - (l + r) * 0.5 * mapScale;
  oy = 105 - (u + b) * 0.5 * mapScale;
  pts.forEach((p) => route.lineTo(ox + p.x * mapScale, oy + p.z * mapScale));
  map.canvas.width = 400;
  map.canvas.height = 420;
  map.scale(2, 2);
}
function drawMap() {
  map.clearRect(0, 0, 200, 210);
  map.lineWidth = 15;
  map.strokeStyle = "#15223f";
  map.stroke(route);
  map.lineWidth = 6;
  map.strokeStyle = "#fff4d8";
  map.stroke(route);
  // Penanda garis start/finis di minimap balap
  const stPt = point(0);
  map.fillStyle = "#ffcb54";
  map.fillRect(ox + stPt.x * mapScale - 5, oy + stPt.z * mapScale - 5, 10, 10);
  // Penanda jalur pintas (shortcut turbo) warna cyan-emas di minimap balap
  for (const sc of track.shortcuts || []) {
    const sp = point(sc.s);
    map.fillStyle = "#21e6e3";
    map.strokeStyle = "#11213e";
    map.lineWidth = 2;
    map.beginPath();
    map.arc(ox + sp.x * mapScale, oy + sp.z * mapScale, 5.5, 0, 7);
    map.fill();
    map.stroke();
  }
  if (R.gameMode === "boss" && boss.active && !boss.defeated) {
    const bv = point(boss.d);
    map.fillStyle = "#ff381c";
    map.beginPath();
    map.arc(ox + bv.x * mapScale, oy + bv.z * mapScale, 12, 0, 7);
    map.lineWidth = 3;
    map.strokeStyle = "#ffcb54";
    map.fill();
    map.stroke();
  }
  for (let i = R.racers.length - 1; i >= 0; i--) {
    const v = point(R.racers[i].d);
    map.fillStyle = i ? slotDotColor(i) : "#ff3325";
    map.beginPath();
    map.arc(ox + v.x * mapScale, oy + v.z * mapScale, i ? 6 : 11, 0, 7);
    map.lineWidth = 3;
    map.strokeStyle = "#15223f";
    map.fill();
    map.stroke();
    if (!i) {
      map.fillStyle = "#fff9de";
      map.beginPath();
      map.arc(ox + v.x * mapScale, oy + v.z * mapScale, 4, 0, 7);
      map.fill();
    }
  }
}

const bar = (id: string, label: string) =>
  "<span>" + label + '</span><meter id="' + id + '" value="0"></meter>';
el("rank").innerHTML = '<strong id="pos"></strong>/6';
el("time").innerHTML =
  '<div><b id="lap"></b>LAP</div><div><b id="clock"></b>TIME</div>';
el("speed").innerHTML =
  '<strong id="km"></strong> KM/H<div class="meters">' +
  bar("boost", "TURBO") +
  bar("drift", "DRIFT") +
  "</div>";
el("effects").innerHTML =
  bar("wind", "ANGIN") +
  bar("shield", "PERISAI") +
  bar("magnet", "MAGNET") +
  '<div id="coinsHud">' +
  svgIcon("coin", 16) +
  '<span id="coinsVal">0</span></div>';
const coinBadge = document.createElement("div");
coinBadge.id = "coinBadge";
coinBadge.innerHTML = svgIcon("coin", 16) + '<span id="coinBadgeVal">0</span>';
el("hud").append(coinBadge);

// Mode-specific HUD overlays (Boss Naga bar, Team scoreboard, Tournament banner)
const bossHud = document.createElement("div");
bossHud.id = "bossHud";
bossHud.hidden = true;
bossHud.innerHTML = `<div class="bh-top"><span>${svgIcon("dragon", 16)}BOSS NAGA • RYUJIN <em class="bh-rage" id="bossRage" hidden>MENGAMUK!</em></span><b id="bossVal">500/500</b></div><div class="bh-bar"><div class="bh-fill" id="bossFill" style="width:100%"></div></div>`;
el("hud").append(bossHud);

const teamHud = document.createElement("div");
teamHud.id = "teamHud";
teamHud.hidden = true;
teamHud.innerHTML = `<span class="th-r">MERAH <b id="tmRed">0</b></span><span class="th-vs">VS</span><span class="th-b"><b id="tmBlue">0</b> BIRU</span>`;
el("hud").append(teamHud);

const tourneyHud = document.createElement("div");
tourneyHud.id = "tourneyHud";
tourneyHud.hidden = true;
el("hud").append(tourneyHud);

const splitBadge = document.createElement("div");
splitBadge.id = "splitBadge";
splitBadge.hidden = true;
el("hud").append(splitBadge);

// ---------- Social Island HUD, Minimap, District/MiniGame/Weather/Event Drawer, Voice PTT & Photo Mode ----------
const socialHud = document.createElement("section");
socialHud.id = "socialHud";
socialHud.hidden = true;
socialHud.setAttribute("aria-label", "Social Island");
socialHud.innerHTML = `
<div id="socialInfo">
  <span class="soc-seg brand">${svgIcon("island", 15)}<span class="soc-brand-txt">SOCIAL ISLAND</span></span>
  <span class="soc-dot" aria-hidden="true">•</span>
  <span class="soc-seg" id="socCountPill"><span>1 DI PULAU</span></span>
  <span class="soc-seg room" id="socRoomPill" hidden><span>ROOM</span></span>
  <span class="soc-dot" aria-hidden="true">•</span>
  <span class="soc-seg zone" id="socZonePill"><span>PLAZA TENGAH</span></span>
</div>
<div id="socMinimapWrap">
  <canvas id="socMinimap" width="240" height="240" title="Ketuk distrik untuk teleport"></canvas>
  <span id="socMinimapLbl">PETA • KETUK</span>
</div>
<div id="socEventBanner" hidden>
  <strong id="socEventTitle"></strong>
  <small id="socEventDesc"></small>
</div>
<div id="socMgHud" hidden>
  <div class="mg-txt" id="socMgText"></div>
  <button id="socMgStopBtn" type="button">STOP</button>
</div>
<div id="socialTopBtns">
  <button id="socMenuBtn" type="button" aria-label="Distrik, mini game, cuaca, dan event">${svgIcon("compass", 16)}<span>DISTRIK</span></button>
  <button id="socChatToggle" type="button" aria-label="Chat cepat">${svgIcon("chat", 16)}<span>CHAT</span></button>
  <button id="socPhotoBtn" type="button" aria-label="Mode foto">${svgIcon("camera", 16)}<span>FOTO</span></button>
  <button id="socExitBtn" type="button" aria-label="Keluar Social Island">${svgIcon("exit", 16)}<span>MENU</span></button>
</div>
<div id="socDrawer" hidden>
  <div class="sd-sec">
    <div class="sd-ttl">SHORTCUT DISTRIK (TOMBOL 1-6)</div>
    <div class="sd-grid" id="socDistrictGrid"></div>
  </div>
  <div class="sd-sec">
    <div class="sd-ttl">MINI GAME PULAU (HADIAH KOIN)</div>
    <div class="sd-grid" id="socMiniGameGrid">
      <button type="button" data-mg="koin">${svgIcon("coin", 14)}KOIN HUNT</button>
      <button type="button" data-mg="pancing">${svgIcon("game", 14)}PANCING KOI</button>
      <button type="button" data-mg="ring">${svgIcon("spark", 14)}LOMPAT RING</button>
      <button type="button" data-mg="sprint">${svgIcon("flag", 14)}SPRINT PULAU</button>
    </div>
  </div>
  <div class="sd-sec">
    <div class="sd-ttl">CUACA • SIANG/MALAM • EVENT</div>
    <div class="sd-grid">
      <button id="socTimeBtn" type="button">${svgIcon("sun", 14)}<span>AUTO</span></button>
      <button id="socWeatherBtn" type="button">${svgIcon("rain", 14)}<span>CERAH</span></button>
      <button id="socEventBtn" type="button">${svgIcon("spark", 14)}<span>PICU EVENT</span></button>
      <button id="socGuildBtn" type="button">${svgIcon("guild", 14)}<span>GUILD</span></button>
      <button id="socTradeBtn" type="button">${svgIcon("trade", 14)}<span>TRADE</span></button>
      <button id="socRankBtn" type="button">${svgIcon("trophy", 14)}<span>RANK</span></button>
      <button id="socAutoBtn" type="button">${svgIcon("flag", 14)}<span>AUTO MAJU</span></button>
    </div>
  </div>
</div>
<button id="socZoneAction" type="button" hidden></button>
<div id="socFishBar" hidden>
  <div id="socFishMsg">Tunggu jarum di zona EMAS lalu tarik!</div>
  <div id="socFishTrack">
    <div id="socFishZone"></div>
    <div id="socFishCursor"></div>
  </div>
  <button id="socFishPullBtn" type="button">TARIK PANCING!</button>
</div>
<div id="socChatStrip" hidden></div>
<div id="socHelpPc">MAJU OTOMATIS: pencet W sekali jalan terus, S buat rem • WASD • SPACE • 1-6: Teleport • T: Waktu • R: Hujan • V: Mic • F: Foto</div>
<div id="socTouch">
  <div id="socPadLeft">
    <div id="socStick" aria-label="Joystick gerak Social Island">
      <span class="st-arr st-u" aria-hidden="true">▲</span>
      <span class="st-arr st-d" aria-hidden="true">▼</span>
      <span class="st-arr st-l" aria-hidden="true">◀</span>
      <span class="st-arr st-r" aria-hidden="true">▶</span>
      <div id="socKnob" aria-hidden="true"></div>
    </div>
    <div id="socDpad">
      <button type="button" data-skey="KeyW" aria-label="Maju">▲</button>
      <div class="soc-lr">
        <button type="button" data-skey="KeyA" aria-label="Belok kiri">◀</button>
        <button type="button" data-skey="KeyS" aria-label="Mundur">▼</button>
        <button type="button" data-skey="KeyD" aria-label="Belok kanan">▶</button>
      </div>
    </div>
  </div>
  <div id="socPadRight">
    <button id="socMicBtn" type="button" aria-label="Mikrofon tahan untuk bicara">${svgIcon("mic", 22)}<span>MIC</span></button>
    <button id="socHopBtn" type="button" data-skey="Space" aria-label="Lompat">${svgIcon("hop", 24)}<span>LOMPAT</span></button>
  </div>
</div>`;
document.body.append(socialHud);

const socDrawer = el("socDrawer");
const socMinimap = canvas("socMinimap");
const socMinimapCtx = socMinimap.getContext("2d")!;

// Isi tombol shortcut distrik 1-6
const distGrid = el("socDistrictGrid");
SOCIAL_DISTRICTS.forEach((d) => {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.dist = d.id;
  b.innerHTML = `<span style="color:${d.color}">${d.key}</span> ${d.shortName}`;
  b.onclick = () => {
    R.audio();
    teleportToDistrict(d.id);
    socDrawer.hidden = true;
    toast("TELEPORT: " + d.name);
  };
  distGrid.append(b);
});

// Tap minimap langsung teleport ke distrik yang diketuk (atau buka drawer kalau meleset)
socMinimap.onclick = (e) => {
  R.audio();
  const rect = socMinimap.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
  const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
  const hit = hitTestMinimapDistrict(nx, ny);
  if (hit) {
    teleportToDistrict(hit);
    const d = SOCIAL_DISTRICTS.find((x) => x.id === hit);
    if (d) toast("TELEPORT: " + d.name);
  } else {
    socDrawer.hidden = !socDrawer.hidden;
    syncDrawerButtons();
  }
};

function syncDrawerButtons() {
  el("socTimeBtn").querySelector("span")!.textContent = timeModeLabel();
  el("socWeatherBtn").querySelector("span")!.textContent = socialEnv.weather.toUpperCase();
  el("socWeatherBtn").classList.toggle("on", socialEnv.weather === "hujan");
  el("socAutoBtn").querySelector("span")!.textContent =
    "AUTO MAJU " + (autoForwardEnabled ? "ON" : "OFF");
  el("socAutoBtn").classList.toggle("on", autoForwardEnabled);
  el("socMiniGameGrid")
    .querySelectorAll<HTMLButtonElement>("button")
    .forEach((b) => b.classList.toggle("on", b.dataset.mg === miniGame.active));
}

el("socMenuBtn").onclick = () => {
  R.audio();
  cue("click");
  socDrawer.hidden = !socDrawer.hidden;
  if (!socDrawer.hidden) {
    socChatStrip.hidden = true;
    syncDrawerButtons();
  }
};
el("socMiniGameGrid")
  .querySelectorAll<HTMLButtonElement>("button")
  .forEach((b) => {
    b.onclick = () => {
      R.audio();
      const id = b.dataset.mg as "koin" | "pancing" | "ring" | "sprint";
      startMiniGame(id);
      socDrawer.hidden = true;
      syncDrawerButtons();
    };
  });
el("socMgStopBtn").onclick = () => {
  R.audio();
  stopMiniGame();
  syncDrawerButtons();
};
el("socFishPullBtn").onclick = () => {
  R.audio();
  pullFishingRod();
  syncWalletUi();
};
el("socTimeBtn").onclick = () => {
  R.audio();
  cue("click");
  cycleTimeMode();
  syncDrawerButtons();
  toast("WAKTU: " + timeModeLabel());
};
el("socWeatherBtn").onclick = () => {
  R.audio();
  cue("click");
  const w = toggleWeatherMode();
  syncDrawerButtons();
  toast("CUACA: " + w.toUpperCase());
};
el("socEventBtn").onclick = () => {
  R.audio();
  triggerNextIslandEvent();
  socDrawer.hidden = true;
  syncDrawerButtons();
};
el("socAutoBtn").onclick = () => {
  R.audio();
  cue("click");
  const on = toggleAutoForward();
  syncDrawerButtons();
  toast(on ? "AUTO MAJU ON: pencet maju sekali, jalan terus" : "AUTO MAJU OFF");
};
el("socGuildBtn").onclick = () => {
  R.audio();
  cue("click");
  socDrawer.hidden = true;
  openGuildPanel();
};
el("socTradeBtn").onclick = () => {
  R.audio();
  cue("click");
  socDrawer.hidden = true;
  openTradePanel();
};

// Push-to-Talk MIC button di Social Island HUD (hold to speak, solo disabled info)
const socMicBtn = el("socMicBtn");
socMicBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  R.audio();
  if (!mpActive()) {
    toast("Voice Push-To-Talk aktif saat mabar di room!");
    return;
  }
  socMicBtn.setPointerCapture(e.pointerId);
  void startPushToTalk();
});
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
  socMicBtn.addEventListener(ev, () => stopPushToTalk());
}

setSocialSystemHooks({
  notify: (m) => {
    toast(m);
    syncWalletUi();
  },
  teleport: (x, y, z, yaw) => teleportSocialRaw(x, y, z, yaw, true),
});

const photoBar = document.createElement("div");
photoBar.id = "photoBar";
photoBar.hidden = true;
photoBar.innerHTML = `
<button id="photoSnapBtn" type="button">${svgIcon("camera", 16)}<span>AMBIL FOTO</span></button>
<button id="photoCloseBtn" type="button">${svgIcon("close", 15)}<span>TUTUP FOTO</span></button>`;
document.body.append(photoBar);

const socChatStrip = el("socChatStrip");
makeScrollable(socChatStrip);
QUICK_CHATS.forEach((phrase, qi) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = phrase;
  b.onclick = () => {
    R.audio();
    mpChat(qi, phrase);
  };
  socChatStrip.append(b);
});

function setPhotoMode(on: boolean) {
  photoMode = on;
  document.body.classList.toggle("photo-mode", on);
  photoBar.hidden = !(R.state === "social" && on);
  if (on) {
    socChatStrip.hidden = true;
    socDrawer.hidden = true;
  }
}

el("socChatToggle").onclick = () => {
  R.audio();
  cue("click");
  socDrawer.hidden = true;
  socChatStrip.hidden = !socChatStrip.hidden;
};
el("socPhotoBtn").onclick = () => {
  R.audio();
  cue("click");
  setPhotoMode(!photoMode);
};
el("socRankBtn").onclick = () => {
  R.audio();
  cue("click");
  socDrawer.hidden = true;
  openRankPanel();
};
el("socExitBtn").onclick = () => {
  R.audio();
  cue("click");
  exitSocialMode();
};
el("photoCloseBtn").onclick = () => {
  R.audio();
  cue("click");
  setPhotoMode(false);
};
el("photoSnapBtn").onclick = () => {
  R.audio();
  cue("pickup");
  shutterFlash = 1;
  const dataUrl = captureSocialPhoto(petals, t);
  if (dataUrl) {
    try {
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `sora-rush-island-${Date.now()}.png`;
      a.click();
    } catch {}
    toast("FOTO TERSIMPAN!");
  } else {
    toast("JEPRET!");
  }
};

// Social Island virtual analog joystick (multi-touch safe, smooth 360-degree thumb movement)
const socStickEl = el("socStick");
const socKnobEl = el("socKnob");
let socStickPtr: number | null = null;

function setSocStickVisual(nx: number, ny: number, held: boolean) {
  const r = socStickEl.getBoundingClientRect();
  const maxR = Math.max(24, r.width * 0.34);
  socKnobEl.style.transform = `translate3d(${(nx * maxR).toFixed(1)}px, ${(ny * maxR).toFixed(1)}px, 0)`;
  socStickEl.classList.toggle("held", held);
}
function applySocStick(e: PointerEvent) {
  const r = socStickEl.getBoundingClientRect();
  const cx = r.left + r.width * 0.5;
  const cy = r.top + r.height * 0.5;
  const maxR = Math.max(24, r.width * 0.36);
  const rawX = (e.clientX - cx) / maxR;
  const rawY = (e.clientY - cy) / maxR;
  const len = Math.hypot(rawX, rawY);
  const nx = len > 1 ? rawX / len : rawX;
  const ny = len > 1 ? rawY / len : rawY;
  setSocStickVisual(nx, ny, true);
  setSocialAnalog(nx, ny, true);
}
function resetSocialStick() {
  if (socStickPtr !== null && socStickEl.hasPointerCapture(socStickPtr)) {
    try {
      socStickEl.releasePointerCapture(socStickPtr);
    } catch {}
  }
  socStickPtr = null;
  setSocStickVisual(0, 0, false);
  setSocialAnalog(0, 0, false);
}
socStickEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  R.audio();
  socStickPtr = e.pointerId;
  socStickEl.setPointerCapture(e.pointerId);
  applySocStick(e);
});
socStickEl.addEventListener("pointermove", (e) => {
  if (socStickPtr !== e.pointerId) return;
  if (e.pointerType === "mouse" && !(e.buttons & 1)) {
    resetSocialStick();
    return;
  }
  applySocStick(e);
});
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
  socStickEl.addEventListener(ev, (e) => {
    if (socStickPtr === e.pointerId) resetSocialStick();
  });
}

// Social touch pad bindings (multi-touch safe: D-pad mode + Jump button)
socialHud.querySelectorAll<HTMLButtonElement>("[data-skey]").forEach((btn) => {
  const k = btn.dataset.skey!;
  const press = (e: PointerEvent) => {
    e.preventDefault();
    R.audio();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add("held");
    R.keys.add(k);
  };
  const release = () => {
    btn.classList.remove("held");
    R.keys.delete(k);
  };
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("lostpointercapture", release);
});

// Pre-allocated pool of 8 floating name tags + 8 above-head speech/emote bubbles for Social Island
const socTags = Array.from({ length: R.MAX_RACERS }, () => {
  const d = document.createElement("div");
  d.className = "soc-tag";
  document.body.append(d);
  return d;
});
const socBubbles = Array.from({ length: R.MAX_RACERS }, () => {
  const d = document.createElement("div");
  d.className = "soc-bubble";
  document.body.append(d);
  return d;
});

function hideSocialOverlays() {
  for (const d of socTags) d.style.display = "none";
  for (const d of socBubbles) d.style.display = "none";
}

const ZONE_META: Record<
  SocialZone,
  { name: string; btn?: string; act?: () => void }
> = {
  "": { name: "KELILING PULAU" },
  plaza: { name: "PLAZA TENGAH" },
  pond: {
    name: "KOLAM & AIR TERJUN",
    btn: "MULAI PANCING KOI!",
    act: () => startMiniGame("pancing"),
  },
  pantai: {
    name: "PANTAI KOI",
    btn: "PANCING KOI DI DERMAGA!",
    act: () => startMiniGame("pancing"),
  },
  pasar: {
    name: "PASAR SAKURA",
    btn: "LIHAT GUILD / TRADE",
    act: () => openGuildPanel(),
  },
  taman: {
    name: "TAMAN BUNGA",
    btn: "MAIN LOMPAT RING!",
    act: () => startMiniGame("ring"),
  },
  pohon: {
    name: "RUMAH POHON",
    btn: "NAIK LIFT KE BALKON ▲",
    act: () => rideTreehouseLift(),
  },
  stage: {
    name: "PANGGUNG EMOT",
    btn: "TAMPIL EMOT PANGGUNG!",
    act: () => mpEmote(9),
  },
  photo: {
    name: "AREA FOTO",
    btn: "BUKA FOTO MODE",
    act: () => setPhotoMode(true),
  },
  rank: {
    name: "PAPAN RANK",
    btn: "LIHAT RANK GLOBAL",
    act: () => openRankPanel(),
  },
  portal: {
    name: "GERBANG MENU",
    btn: "BALIK KE MENU UTAMA",
    act: () => exitSocialMode(),
  },
};

let lastActionKey = "";
let activeActionFn: (() => void) | null = null;
el("socZoneAction").onclick = () => {
  R.audio();
  cue("click");
  activeActionFn?.();
};

function socialHudTick() {
  const peers = socialPeerEntries();
  const totalInIsland = mpActive() ? Math.max(1, mpPlayerCount()) : 1;
  el("socCountPill").firstElementChild!.textContent = mpActive()
    ? `${totalInIsland}/8 DI PULAU`
    : "SOLO SANTAI";
  const rCode = mpRoomCode();
  const roomPill = el("socRoomPill");
  roomPill.hidden = !rCode;
  if (rCode) roomPill.firstElementChild!.textContent = "ROOM " + rCode;

  const zm = ZONE_META[currentZone];
  el("socZonePill").firstElementChild!.textContent = zm.name;

  // Update Minimap Social Island
  drawSocialMinimap(socMinimapCtx, socMinimap.width, socMinimap.height, t);

  // Update Voice PTT MIC button status
  const talkingNow = isLocalTalking();
  socMicBtn.classList.toggle("talking", talkingNow);
  socMicBtn.classList.toggle("solo-off", !mpActive());
  socMicBtn.querySelector("span")!.textContent = !mpActive()
    ? "MIC•MABAR"
    : talkingNow
      ? "BICARA…"
      : "MIC";

  // Update Island Event Banner
  const evBan = el("socEventBanner");
  if (islandEvent.active && !photoMode) {
    evBan.hidden = false;
    el("socEventTitle").textContent = `${islandEvent.title}  (${Math.ceil(islandEvent.timeLeft)}s)`;
    el("socEventDesc").textContent = islandEvent.desc;
  } else {
    evBan.hidden = true;
  }

  // Update Mini-Game HUD & Pancing Koi Bar
  const mgHud = el("socMgHud");
  const fishBar = el("socFishBar");
  if (miniGame.active && !photoMode) {
    mgHud.hidden = false;
    let txt = "";
    if (miniGame.active === "koin") {
      txt = `KOIN HUNT: <b>${miniGame.score}/${miniGame.goal}</b>  •  +${miniGame.coinsEarned} KOIN`;
    } else if (miniGame.active === "pancing") {
      txt = `PANCING KOI: <b>${miniGame.score}/${miniGame.goal}</b>  •  +${miniGame.coinsEarned} KOIN`;
    } else if (miniGame.active === "ring") {
      txt = `LOMPAT RING: <b>${miniGame.score}/${miniGame.goal}</b>  •  ${Math.ceil(miniGame.timer)}s`;
    } else if (miniGame.active === "sprint") {
      const nextName = SPRINT_GATES[miniGame.sprintIdx]?.name || "FINIS";
      txt = `SPRINT ${miniGame.timer.toFixed(1)}s  •  KE: <b>${nextName}</b>` +
        (miniGame.sprintBest ? `  (BEST ${miniGame.sprintBest.toFixed(1)}s)` : "");
    }
    el("socMgText").innerHTML = txt;
    fishBar.hidden = miniGame.active !== "pancing";
    if (miniGame.active === "pancing") {
      el("socFishMsg").textContent = miniGame.fishLastCatch;
      const zEl = el("socFishZone");
      zEl.style.left = (miniGame.fishTargetStart * 100).toFixed(1) + "%";
      zEl.style.width = (miniGame.fishTargetWidth * 100).toFixed(1) + "%";
      el("socFishCursor").style.left = (miniGame.fishPhase * 100).toFixed(1) + "%";
    }
  } else {
    mgHud.hidden = true;
    fishBar.hidden = true;
  }

  // Contextual Zone / Rumah Pohon / Teleport Pad Action Button
  const actBtn = el("socZoneAction");
  let actKey = "";
  let actLabel = "";
  activeActionFn = null;
  if (!photoMode && !miniGame.active) {
    if (onTreehouseBalcony) {
      actKey = "slide";
      actLabel = "LUNCUR PEROSOTAN TURUN!";
      activeActionFn = () => startTreehouseSlide();
    } else if (nearTreehouseLift) {
      actKey = "lift";
      actLabel = "NAIK LIFT KE BALKON ▲";
      activeActionFn = () => rideTreehouseLift();
    } else if (nearTeleportPad) {
      actKey = "pad:" + nearTeleportPad;
      actLabel = "TELEPORT KE DISTRIK LAIN";
      activeActionFn = () => {
        socDrawer.hidden = false;
        syncDrawerButtons();
      };
    } else if (zm.btn && zm.act) {
      actKey = "zone:" + currentZone;
      actLabel = zm.btn;
      activeActionFn = zm.act;
    }
  }
  if (actKey && activeActionFn) {
    actBtn.hidden = false;
    if (lastActionKey !== actKey) {
      actBtn.textContent = actLabel;
      lastActionKey = actKey;
    }
  } else {
    actBtn.hidden = true;
    lastActionKey = "";
  }

  if (photoMode) {
    hideSocialOverlays();
    return;
  }

  // Slot 0 = pemain lokal (tampilkan badge Guild + ikon MIC saat bicara + bubble)
  const myGuild = getMyGuildTag();
  const meTag = socTags[0];
  if (myGuild || talkingNow) {
    const posMe = socialScreenPos(socialLocal.sx, socialLocal.sy + 3.05, socialLocal.sz);
    if (posMe) {
      meTag.textContent =
        (talkingNow ? "🎙 " : "") +
        (myGuild ? `[${myGuild.name.slice(0, 10)}] ` : "") +
        (slotNames[0] || getPlayerName());
      meTag.style.borderColor = talkingNow ? "#46dc82" : myGuild?.color || "#ffcb54";
      meTag.style.display = "block";
      meTag.style.left = posMe.x + "px";
      meTag.style.top = posMe.y + "px";
    } else meTag.style.display = "none";
  } else {
    meTag.style.display = "none";
  }

  const myBubble = headBubbles.get("me");
  const b0 = socBubbles[0];
  if (myBubble) {
    const pos = socialScreenPos(socialLocal.sx, socialLocal.sy + 3.65, socialLocal.sz);
    if (pos) {
      const key = `${myBubble.emote ?? -1}:${myBubble.text ?? ""}`;
      if (b0.dataset.k !== key) {
        b0.dataset.k = key;
        b0.innerHTML =
          (typeof myBubble.emote === "number" ? emoteSvg(myBubble.emote, 22) : "") +
          `<span></span>`;
        b0.querySelector("span")!.textContent = myBubble.text || "";
      }
      b0.style.display = "flex";
      b0.style.left = pos.x + "px";
      b0.style.top = pos.y + "px";
    } else b0.style.display = "none";
  } else {
    b0.style.display = "none";
  }

  // Slot 1..7 = pemain mabar di island (nama + badge Guild + indikator MIC bicara!)
  for (let i = 1; i < R.MAX_RACERS; i++) {
    const peer = peers[i - 1];
    const tag = socTags[i];
    const bub = socBubbles[i];
    if (!peer) {
      tag.style.display = "none";
      bub.style.display = "none";
      continue;
    }
    const pos = socialScreenPos(peer.sx, peer.sy + 3.1, peer.sz);
    if (!pos) {
      tag.style.display = "none";
      bub.style.display = "none";
      continue;
    }
    const spk = isPeerSpeaking(peer.id) || peer.speaking;
    tag.textContent =
      (spk ? "🎙 " : "") +
      (peer.guild ? `[${peer.guild.name.slice(0, 8)}] ` : "") +
      peer.name;
    tag.style.borderColor = spk ? "#46dc82" : peer.guild?.color || peerBadgeColor(peer.pilot);
    tag.style.display = "block";
    tag.style.left = pos.x + "px";
    tag.style.top = pos.y + "px";

    const pb = headBubbles.get(peer.id);
    if (pb) {
      const key = `${pb.emote ?? -1}:${pb.text ?? ""}`;
      if (bub.dataset.k !== key) {
        bub.dataset.k = key;
        bub.innerHTML =
          (typeof pb.emote === "number" ? emoteSvg(pb.emote, 22) : "") +
          `<span></span>`;
        bub.querySelector("span")!.textContent = pb.text || "";
      }
      bub.style.display = "flex";
      bub.style.left = pos.x + "px";
      bub.style.top = pos.y - 26 + "px";
    } else {
      bub.style.display = "none";
    }
  }
}

(window as unknown as Record<string, unknown>).__soraSocialState = () => ({
  sx: +socialLocal.sx.toFixed(2),
  sy: +socialLocal.sy.toFixed(2),
  sz: +socialLocal.sz.toFixed(2),
  zone: currentZone,
  timeMode: socialEnv.timeMode,
  weather: socialEnv.weather,
  miniGame: miniGame.active,
  miniGameScore: miniGame.score,
  event: islandEvent.active,
  guild: getMyGuildTag(),
  autoMaju: autoForwardEnabled,
  autoMajuAktif: autoForwardActive,
  v: +socialLocal.v.toFixed(2),
});

const meter = (id: string, value: number) =>
  ((el(id) as HTMLMeterElement).value = value);

function hud() {
  const a = R.player;
  set(
    "count",
    R.timer < 0 ? String(Math.ceil(-R.timer)) : R.timer < 0.68 ? "GO!" : "",
    true,
  );
  const bossWarn = R.gameMode === "boss" && boss.active ? boss.warningText : "";
  const warning = R.timer > 0 ? bossWarn || hazardHint(a, R.timer) : "";
  set("notice", warning || (R.notice.left > 0 ? R.notice.text : ""), true);
  el("notice").classList.toggle("hazard", !!warning);
  set(
    "hint",
    R.timer < 0
      ? "GAS OTOMATIS  •  " +
          (touch()
            ? document.body.dataset.ctrl === "buttons"
              ? "GESER ◀ ▶ UNTUK BELOK"
              : "GESER JOYSTICK UNTUK BELOK"
            : "A / D UNTUK BELOK")
      : R.gameMode === "boss" && a.item === "ROKET"
        ? "TEMBAK ROKET KE NAGA! " + (touch() ? "[KETUK ITEM]" : "[F]")
        : a.shield && touch()
          ? "PERISAI  " + Math.ceil(a.shield) + " dtk"
          : a.magnet
            ? "MAGNET KOIN  " + Math.ceil(a.magnet) + " dtk"
            : a.slip > 0.82
              ? "SLIPSTREAM"
              : a.slow
                ? "PUSARAN"
                : "",
  );
  set("pos", "" + R.place(), true);
  const stepY = R.racers.length > 6 ? (touch() ? 2.95 : 2.85) : (touch() ? 3.65 : 3.47);
  R.order().forEach((b, j) => {
    const row = board[b.i];
    if (!row) return;
    const span = row.firstElementChild!;
    const keySz = `${touch()}:${R.racers.length}`;
    if (span.textContent !== String(j + 1) || row.dataset.size !== keySz) {
      span.textContent = String(j + 1);
      row.style.transform = "translateY(" + j * stepY + "vmin)";
      row.dataset.size = keySz;
    }
  });

  // Boss HUD
  const showBoss = R.gameMode === "boss" && boss.active;
  bossHud.hidden = !showBoss;
  if (showBoss) {
    const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    el("bossFill").style.width = pct.toFixed(1) + "%";
    set("bossVal", `${Math.ceil(boss.hp)}/${boss.maxHp}`);
    el("bossRage").hidden = boss.phase < 2;
    bossHud.classList.toggle("rage", boss.phase >= 2);
    bossHud.classList.toggle("hit", boss.hitFlash > 0.08);
  }

  // Team HUD
  const showTeam = R.isTeamMode();
  teamHud.hidden = !showTeam;
  if (showTeam) {
    const ts = R.teamScores();
    set("tmRed", String(ts.red));
    set("tmBlue", String(ts.blue));
  }

  // Tournament HUD
  const tState = mpTourney();
  const showTourney = R.gameMode === "tourney" && !!tState;
  tourneyHud.hidden = !showTourney;
  if (showTourney && tState) {
    set(
      "tourneyHud",
      `TURNAMEN • RONDE ${tState.round}/${tState.totalRounds}${tState.round === 2 ? " (SEMI)" : tState.round === 3 ? " (FINAL)" : ""}`,
      true,
    );
  }

  // Split Time Checkpoint + Selisih Rekor
  if (R.splitBanner.left > 0 && R.splitBanner.text) {
    splitBadge.hidden = false;
    set("splitBadge", R.splitBanner.text);
    splitBadge.classList.toggle("fast", R.splitBanner.hasBest && R.splitBanner.delta <= 0);
    splitBadge.classList.toggle("slow", R.splitBanner.hasBest && R.splitBanner.delta > 0);
  } else {
    splitBadge.hidden = true;
  }

  set("clock", fmt(Math.max(0, R.timer)));
  set("lap", Math.min(3, Math.floor(a.d / track.length) + 1) + " / 3");
  set("km", "" + Math.round(a.v));
  meter("boost", a.turbo / 1.8);
  meter("drift", a.drift / 0.45);
  meter("wind", a.slow / 1.35);
  meter("shield", a.shield / 6);
  meter("magnet", a.magnet / 7);
  set("coinsVal", "" + a.coins);
  set("coinBadgeVal", "" + a.coins);
  el("drift").classList.toggle("ready", a.drift >= 0.45);
  el("speed").classList.toggle("boost", !!a.turbo);
  document
    .querySelector('[data-key="Space"]')!
    .classList.toggle("charged", a.drift >= 0.45);
  if (a.item !== lastItem) {
    lastItem = a.item;
    const icon =
      a.item === "PERISAI"
        ? "M12 2L3 6V12Q4 19 12 23Q20 19 21 12V6Z"
        : a.item === "TURBO"
          ? "M12 2H21L15 10H21L6 23L10 14H4Z"
          : a.item === "ROKET"
            ? "M12 1Q17 6 17 13L21 18L16 17Q14 20 12 23Q10 20 8 17L3 18L7 13Q7 6 12 1Z"
            : a.item === "MAGNET"
              ? "M5 3V13Q5 21 12 21Q19 21 19 13V3H14V13Q14 16 12 16Q10 16 10 13V3Z"
              : a.item
                ? "M2 5Q25 -2 22 9Q20 16 6 13L16 17L9 22L2 12L19 8Z"
                : "M2 8H22V12H2ZM4 13H20V22H4ZM12 7Q0 5 6 2Q9 0 12 7Q15 0 18 2Q24 5 12 7";
    el("item").innerHTML =
      '<svg viewBox="0 0 24 24"><path fill="' +
      (a.item ? "#fff5b4" : "#758399") +
      '" d="' +
      icon +
      '"/></svg>' +
      (a.item || "ITEM") +
      (touch() ? "" : " [F]");
    el("item").classList.toggle("ready", !!a.item);
  }
  drawMap();
}

const CONFETTI_HEX = ["#f6372b", "#ffcb54", "#21e6e3", "#ff7bac", "#49dd98", "#fff6da"];

function drawNotchedPetal(
  ctx: CanvasRenderingContext2D,
  len: number,
  wid: number,
  fill: string,
  rim: string,
) {
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.bezierCurveTo(-len * 0.4, -wid * 1.15, len * 0.55, -wid * 1.05, len, -wid * 0.36);
  ctx.quadraticCurveTo(len * 0.65, 0, len, wid * 0.36);
  ctx.bezierCurveTo(len * 0.55, wid * 1.05, -len * 0.4, wid * 1.15, -len, 0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function drawGlowOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  outerRgba: string,
  coreHex: string,
) {
  ctx.fillStyle = outerRgba;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = coreHex;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar4(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function drawSnowCrystal(
  ctx: CanvasRenderingContext2D,
  r: number,
  col: string,
) {
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function overlay(mode: "menu" | "race" | "social") {
  c.clearRect(0, 0, 1440, 810);
  const tier = effectiveTier(); // 0=HEMAT, 1=HD, 2=ULTRA, 3=4K-BRUTAL
  const scale2D = tier === 0 ? 0.36 : tier === 1 ? 0.78 : tier === 2 ? 1.15 : 1.4;

  if (mode === "social") {
    // Multi-depth foreground parallax sakura petals, wind brush curves & warm sunlit motes
    if (!photoMode) {
      const pCnt = Math.round(54 * scale2D);
      for (let j = 0; j < pCnt; j++) {
        const layer = j % 3; // 0=mid, 1=near, 2=big cinematic foreground
        const spdX = (42 + (j % 34)) * (0.75 + layer * 0.45);
        const spdY = (20 + (j % 18)) * (0.75 + layer * 0.35);
        const x =
          ((j * 419.3 + t * spdX + Math.sin(j * 17 + t * 1.3) * (36 + layer * 18)) % 1560) -
          60;
        const y = ((j * 173.7 + t * spdY) % 890) - 40;
        if (layer === 0 && j % 4 === 0) {
          const pulse = 0.55 + 0.45 * Math.sin(t * 4.5 + j);
          drawGlowOrb(
            c,
            x,
            y,
            2.4 + (j % 3) * 1.1,
            `rgba(255,212,102,${(0.28 * pulse).toFixed(2)})`,
            "#fff7cf",
          );
          continue;
        }
        c.save();
        c.translate(x, y);
        c.rotate(j * 0.9 + t * (1.5 + layer * 0.4));
        const len = (6.5 + (j % 5) * 1.6) * (0.85 + layer * 0.48);
        const wid = len * (0.48 + Math.abs(Math.cos(t * 2.1 + j)) * 0.28);
        drawNotchedPetal(
          c,
          len,
          wid,
          j % 3 === 0 ? "#fff2f6e6" : j % 2 ? "#ff88ade0" : "#ffbfd1e4",
          "rgba(186,66,104,0.34)",
        );
        c.restore();
      }
      // Efek hujan 2D depan layar saat cuaca HUJAN di Social Island!
      if (socialEnv.rainLevel > 0.06) {
        const rCnt = Math.round(92 * scale2D * socialEnv.rainLevel);
        c.lineCap = "round";
        for (let j = 0; j < rCnt; j++) {
          const u = (t * (1.7 + (j % 4) * 0.25) + j * 0.173) % 1;
          const rx = ((j * 167.3) % 1560) - 40 - u * 115;
          const ry = u * 900 - 40;
          const len = 26 + (j % 3) * 14;
          c.strokeStyle = j % 3 === 0 ? "rgba(218,247,255,0.68)" : "rgba(130,214,255,0.52)";
          c.lineWidth = 1.8 + (j % 2) * 0.8;
          c.beginPath();
          c.moveTo(rx, ry);
          c.lineTo(rx - len * 0.24, ry + len);
          c.stroke();
        }
      }
      if (tier >= 1) {
        c.lineCap = "round";
        for (let w = 0; w < (tier >= 2 ? 5 : 3); w++) {
          const bx = ((t * (155 + w * 28) + w * 380) % 1860) - 240;
          const by = 120 + w * 145 + Math.sin(t * 1.4 + w) * 26;
          c.strokeStyle = w % 2 ? "rgba(255,244,232,0.32)" : "rgba(255,190,210,0.3)";
          c.lineWidth = 2.6 + (w % 2);
          c.beginPath();
          c.moveTo(bx, by);
          c.quadraticCurveTo(bx + 120, by - 26, bx + 250, by + 8);
          c.stroke();
        }
      }
    }
    if (shutterFlash > 0.01) {
      c.fillStyle = `rgba(255,248,225,${(shutterFlash * 0.85).toFixed(2)})`;
      c.fillRect(0, 0, 1440, 810);
    }
    return;
  }

  if (mode === "menu") {
    const count = Math.round(96 * scale2D);
    if (course === 0) {
      // Sakura Skyway: sweeping creamy-pink wind brush lines + 3-depth notched sakura petals + sunlit motes
      if (tier > 0) {
        c.lineCap = "round";
        for (let w = 0; w < (tier >= 2 ? 7 : 4); w++) {
          const bx = ((t * (165 + w * 32) + w * 340) % 1860) - 240;
          const by = 110 + w * 105 + Math.sin(t * 1.5 + w) * 26;
          c.strokeStyle = w % 2 ? "rgba(255,248,236,0.46)" : "rgba(255,196,216,0.4)";
          c.lineWidth = 2.6 + (w % 2) * 1.4;
          c.beginPath();
          c.moveTo(bx, by);
          c.quadraticCurveTo(bx + 130, by - 26, bx + 265, by + 10);
          c.stroke();
        }
      }
      for (let j = 0; j < count; j++) {
        const layer = j % 3;
        const speedX = (42 + (j % 52)) * (0.7 + layer * 0.45);
        const speedY = (20 + (j % 20)) * (0.7 + layer * 0.35);
        const x =
          ((j * 521.87 + 8000 + ((t * speedX) % 1620) + Math.sin(j * 73 + t * 1.3) * (36 + layer * 22)) %
            1620) -
          90;
        const y =
          ((j * 117.46 + 9000 + Math.sin(j * 47) * 400 + t * speedY) % 900) - 45;
        if (j % 9 === 0) {
          drawGlowOrb(c, x, y, 2.8, "rgba(255,226,138,0.28)", "#fff7d1");
          continue;
        }
        c.save();
        c.translate(x, y);
        c.rotate(j + t * (1.6 + layer * 0.45));
        const len = (5.5 + (j % 7) * 1.6) * (0.75 + layer * 0.52);
        const wid = len * (0.45 + Math.abs(Math.cos(t * 2.2 + j)) * 0.3);
        drawNotchedPetal(
          c,
          len,
          wid,
          j % 3 === 0 ? "#fff0f6f0" : j % 2 ? "#ff7ca2eb" : "#ff4d7ce0",
          "rgba(166,46,84,0.34)",
        );
        c.restore();
      }
      return;
    }

    if (course === 1) {
      // Senja Heights: soft golden dusk shafts + glowing amber firefly swarms + drifting autumn leaves
      if (tier > 0) {
        for (let r = 0; r < (tier >= 2 ? 5 : 3); r++) {
          const rx = 220 + r * 290 + Math.sin(t * 0.45 + r) * 38;
          const rg = c.createLinearGradient(rx, 0, rx - 300, 810);
          rg.addColorStop(0, "rgba(255,218,122,0.16)");
          rg.addColorStop(0.55, "rgba(255,172,76,0.08)");
          rg.addColorStop(1, "rgba(255,140,66,0)");
          c.fillStyle = rg;
          c.beginPath();
          c.moveTo(rx, 0);
          c.lineTo(rx + 150, 0);
          c.lineTo(rx - 220, 810);
          c.lineTo(rx - 370, 810);
          c.closePath();
          c.fill();
        }
      }
      for (let j = 0; j < count; j++) {
        const layer = j % 3;
        const x =
          ((j * 491.3 + 8000 + t * (18 + (j % 24)) + Math.sin(j * 43 + t * 1.1) * 44) %
            1580) -
          70;
        const y =
          ((j * 139.7 + 9000 - t * (16 + (j % 20)) * (0.8 + layer * 0.3)) % 880) - 35;
        if (j % 3 === 0) {
          c.save();
          c.translate(x, 810 - y);
          c.rotate(j + t * 1.8);
          const len = (6 + (j % 5) * 1.5) * (0.8 + layer * 0.4);
          drawNotchedPetal(
            c,
            len,
            len * 0.56,
            j % 2 ? "#ff6b2be6" : "#ffbe3be6",
            "rgba(130,36,18,0.36)",
          );
          c.restore();
        } else {
          const glow = 0.45 + 0.55 * Math.sin(t * 4.4 + j * 1.9);
          const rad = (2.6 + (j % 4) * 1.2) * (0.75 + layer * 0.45);
          drawGlowOrb(
            c,
            x,
            y,
            rad,
            `rgba(255,186,62,${(0.36 * glow).toFixed(2)})`,
            j % 3 === 1 ? "#fff8c4" : "#ffd254",
          );
          if (layer === 2 && glow > 0.72) drawStar4(c, x, y, rad * 2.2, "#fffce0cc");
        }
      }
      return;
    }

    if (course === 2) {
      // Neon Night: brutal slanted multi-layer cyan/magenta/gold neon rain + wet lens bokeh rings
      const rainCnt = Math.round(135 * scale2D);
      c.lineCap = "round";
      for (let j = 0; j < rainCnt; j++) {
        const layer = j % 3;
        const u = (t * (1.35 + layer * 0.35 + (j % 5) * 0.12) + j * 0.173) % 1;
        const rx = ((j * 137.5) % 1580) - 50 - u * (130 + layer * 45);
        const ry = u * 920 - 55;
        const len = (24 + (j % 4) * 10) * (0.75 + layer * 0.55);
        const col =
          j % 6 === 0
            ? "#ff2fd6cc"
            : j % 13 === 0
              ? "#ffe052bb"
              : j % 2
                ? "#00e5ffdd"
                : "#d2fcffcc";
        c.strokeStyle = col;
        c.lineWidth = 1.6 + layer * 1.15;
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx - len * 0.28, ry + len);
        c.stroke();
      }
      // Subtle neon bokeh orbs along bottom/sides
      const bCnt = Math.round(24 * scale2D);
      for (let j = 0; j < bCnt; j++) {
        const bx = (j * 227.3 + Math.sin(t * 0.6 + j) * 28) % 1440;
        const by = 520 + ((j * 97.1) % 270) + Math.cos(t * 0.8 + j) * 12;
        const r = 6 + (j % 5) * 4;
        drawGlowOrb(
          c,
          bx,
          by,
          r * 0.45,
          j % 2 ? "rgba(0,229,255,0.22)" : "rgba(255,47,214,0.2)",
          j % 3 === 0 ? "#ffe052cc" : "#ffffffbb",
        );
      }
      return;
    }

    if (course === 3) {
      // Snow Peak: brutal 3-layer parallax blizzard (sleet + soft snow + big 6-point ice crystals + wind gusts)
      if (tier > 0) {
        c.lineCap = "round";
        for (let w = 0; w < (tier >= 2 ? 6 : 3); w++) {
          const bx = ((t * (260 + w * 45) + w * 310) % 1880) - 240;
          const by = 90 + w * 135 + Math.sin(t * 2.1 + w) * 18;
          c.strokeStyle = "rgba(235,248,255,0.42)";
          c.lineWidth = 2.4 + (w % 2);
          c.beginPath();
          c.moveTo(bx, by);
          c.lineTo(bx + 240, by + 34);
          c.stroke();
        }
      }
      const snowCnt = Math.round(135 * scale2D);
      for (let j = 0; j < snowCnt; j++) {
        const layer = j % 3;
        const speedX = (78 + (j % 55)) * (0.75 + layer * 0.5);
        const speedY = (54 + (j % 42)) * (0.75 + layer * 0.45);
        const x =
          ((j * 419.7 + 8000 + t * speedX + Math.sin(j * 37 + t * 1.8) * 32) % 1580) - 70;
        const y = ((j * 131.3 + 9000 + t * speedY) % 880) - 35;
        c.save();
        c.translate(x, y);
        if (layer === 2 && j % 3 === 0) {
          c.rotate(t * 1.4 + j);
          drawSnowCrystal(c, 7 + (j % 4) * 2.4, j % 2 ? "#ffffffef" : "#bce8ffef");
        } else {
          const r = (2.6 + (j % 4) * 1.3) * (0.75 + layer * 0.48);
          drawGlowOrb(
            c,
            0,
            0,
            r,
            "rgba(186,232,255,0.28)",
            j % 3 ? "#ffffffeb" : "#d6f2ffeb",
          );
        }
        c.restore();
      }
      return;
    }

    // Map 4 — Fuji Malam: sweeping jade-mint aurora ribbons + shooting stars + warm rising sky lanterns + crisp stars
    if (tier > 0) {
      for (let b = 0; b < (tier >= 2 ? 3 : 2); b++) {
        c.beginPath();
        const y0 = 72 + b * 46;
        c.moveTo(0, y0);
        for (let x = 0; x <= 1440; x += 60) {
          const y =
            y0 +
            Math.sin(x * 0.0055 + t * 0.8 + b * 1.5) * 32 +
            Math.cos(x * 0.011 - t * 0.5 + b) * 12;
          c.lineTo(x, y);
        }
        for (let x = 1440; x >= 0; x -= 60) {
          const y =
            y0 +
            44 +
            b * 10 +
            Math.sin(x * 0.0055 + t * 0.8 + b * 1.5 + 0.45) * 26;
          c.lineTo(x, y);
        }
        c.closePath();
        c.fillStyle =
          b === 0
            ? "rgba(56,242,184,0.22)"
            : b === 1
              ? "rgba(116,248,236,0.18)"
              : "rgba(198,255,244,0.13)";
        c.fill();
      }
      // Twin shooting stars streaking across the night sky
      for (let m = 0; m < 2; m++) {
        const mCycle = (t * 0.36 + m * 0.52) % 1;
        if (mCycle < 0.4) {
          const u = mCycle / 0.4;
          const mx = (m ? 1180 - u * 640 : 180 + u * 660);
          const my = 58 + u * 195;
          const tailX = mx + (m ? 155 : -155);
          const tailY = my - 46;
          const mg = c.createLinearGradient(mx, my, tailX, tailY);
          mg.addColorStop(0, "#fffbe6ff");
          mg.addColorStop(0.35, "#8ef6ffaa");
          mg.addColorStop(1, "rgba(142,246,255,0)");
          c.strokeStyle = mg;
          c.lineWidth = 3.8;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(tailX, tailY);
          c.stroke();
          drawStar4(c, mx, my, 10, "#ffffff");
        }
      }
    }
    for (let j = 0; j < count; j++) {
      const isLantern = j % 3 === 0;
      const x = ((j * 421.7 + Math.sin(t * 0.7 + j) * 38) % 1500) - 30;
      const y = isLantern
        ? 850 - ((j * 97 + t * (26 + (j % 20))) % 900)
        : (j * 71.3) % 450;
      if (isLantern) {
        const sc = 0.8 + (j % 3) * 0.35;
        const pulse = 0.85 + 0.15 * Math.sin(t * 4.5 + j);
        c.fillStyle = `rgba(255,168,54,${(0.32 * pulse).toFixed(2)})`;
        c.beginPath();
        c.arc(x, y, 16 * sc, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#ffcb47";
        c.fillRect(x - 4.5 * sc, y - 6 * sc, 9 * sc, 12 * sc);
        c.fillStyle = "#fff9dc";
        c.fillRect(x - 2.2 * sc, y - 3 * sc, 4.4 * sc, 6 * sc);
      } else {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.6 + j * 1.7));
        if (j % 7 === 0) {
          drawStar4(c, x, y, (5 + (j % 4)) * tw, j % 2 ? "#fffbe0ee" : "#9ee6ffee");
        } else {
          c.fillStyle =
            j % 2
              ? `rgba(255,250,224,${tw.toFixed(2)})`
              : `rgba(148,228,255,${tw.toFixed(2)})`;
          c.beginPath();
          c.arc(x, y, 1.8 + (j % 3), 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    return;
  }

  // ---------- Race / Countdown / Finish 2D Foreground Parallax Overlay ----------
  const a = R.player;

  // Countdown ring (3, 2, 1, GO!)
  if (R.state === "race" && R.timer < 0.72) {
    const frac = R.timer < 0 ? 1 - ((-R.timer) % 1) : R.timer / 0.72;
    const goRing = R.timer >= 0;
    const rad = goRing ? 65 + frac * 220 : 55 + frac * 145;
    c.save();
    c.strokeStyle = goRing
      ? `rgba(255,203,84,${(1 - frac).toFixed(2)})`
      : `rgba(255,246,218,${((1 - frac) * 0.85).toFixed(2)})`;
    c.lineWidth = goRing ? 10 * (1 - frac * 0.6) : 6;
    c.beginPath();
    c.arc(720, 225, rad, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = goRing
      ? `rgba(246,55,43,${(1 - frac).toFixed(2)})`
      : `rgba(246,55,43,${((1 - frac) * 0.75).toFixed(2)})`;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(720, 225, rad * 0.82, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // BRUTAL Foreground Parallax Weather Overlay in Race (keeps center-line road sight clear, packs cinema depth!)
  if (R.state === "race") {
    if (course === 0) {
      // Sakura Skyway: foreground rushing notched sakura petals sweeping past camera
      const nPet = Math.round(38 * scale2D);
      for (let j = 0; j < nPet; j++) {
        const layer = j % 2;
        const u = (t * (0.48 + layer * 0.34 + (j % 5) * 0.06) + j * 0.197) % 1;
        const side = j % 2 ? 1 : -1;
        const rx = 720 + side * (160 + ((j * 97) % 580)) + Math.sin(t * 2.2 + j) * 45 + u * side * 140;
        const ry = u * 880 - 40;
        c.save();
        c.translate(rx, ry);
        c.rotate(t * 2.8 + j * 1.3);
        const len = 8 + layer * 5 + (j % 4) * 2;
        drawNotchedPetal(
          c,
          len,
          len * 0.56,
          j % 3 === 0 ? "#fff2f6eb" : j % 2 ? "#ff7ca2e6" : "#ffb5c8e6",
          "rgba(166,46,84,0.3)",
        );
        c.restore();
      }
    } else if (course === 1) {
      // Senja Heights: warm glowing firefly bokeh orbs + drifting crimson/gold autumn leaves
      const nFire = Math.round(36 * scale2D);
      for (let j = 0; j < nFire; j++) {
        const side = j % 2 ? 1 : -1;
        const rx = 720 + side * (180 + ((j * 113) % 540)) + Math.sin(t * 1.4 + j) * 36;
        const ry = 830 - ((j * 127 + t * (45 + (j % 35))) % 860);
        if (j % 3 === 0) {
          c.save();
          c.translate(rx, 810 - ry);
          c.rotate(t * 2.6 + j);
          drawNotchedPetal(c, 10 + (j % 4) * 2, 6, j % 2 ? "#ff6829e0" : "#ffbe3be0", "rgba(130,36,18,0.3)");
          c.restore();
        } else {
          const glow = 0.5 + 0.5 * Math.sin(t * 4.8 + j * 2.1);
          drawGlowOrb(c, rx, ry, 3.2 + (j % 4) * 1.2, `rgba(255,186,62,${(0.32 * glow).toFixed(2)})`, "#fff7c2");
        }
      }
    } else if (course === 2) {
      // Neon Night: brutal slanted cyan/magenta rain sheets + wet lens droplets
      const nRain = Math.round(86 * scale2D);
      c.lineCap = "round";
      for (let j = 0; j < nRain; j++) {
        const layer = j % 2;
        const u = (t * (1.85 + layer * 0.55 + (j % 4) * 0.14) + j * 0.19) % 1;
        const rx = ((j * 173.3) % 1560) - 40 - u * 110;
        const ry = u * 900 - 45;
        const len = 28 + layer * 20 + (j % 3) * 10;
        c.strokeStyle =
          j % 5 === 0
            ? "#ff2fd6bb"
            : j % 11 === 0
              ? "#ffe052aa"
              : j % 2
                ? "#00e5ffbb"
                : "#cffcff99";
        c.lineWidth = 1.8 + layer * 1.2;
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx - len * 0.28, ry + len);
        c.stroke();
      }
    } else if (course === 3) {
      // Snow Peak: brutal foreground rushing blizzard snowflakes + crisp ice crystals
      const nSnow = Math.round(78 * scale2D);
      for (let j = 0; j < nSnow; j++) {
        const layer = j % 3;
        const u = (t * (0.72 + layer * 0.28 + (j % 4) * 0.08) + j * 0.137) % 1;
        const rx = ((j * 211 + t * (160 + layer * 90)) % 1540) - 50;
        const ry = u * 870 - 30;
        c.save();
        c.translate(rx, ry);
        if (layer === 2 && j % 3 === 0) {
          c.rotate(t * 2 + j);
          drawSnowCrystal(c, 7.5 + (j % 4) * 2.2, "#ffffffe8");
        } else {
          const r = 2.6 + layer * 1.8 + (j % 3);
          drawGlowOrb(c, 0, 0, r, "rgba(186,232,255,0.28)", "#ffffffe0");
        }
        c.restore();
      }
    } else if (course === 4) {
      // Fuji Malam: glowing upper-sky aurora ribbons + twin shooting stars + floating lantern bokeh
      if (tier > 0) {
        for (let b = 0; b < 2; b++) {
          c.beginPath();
          const y0 = 32 + b * 28;
          c.moveTo(0, y0);
          for (let x = 0; x <= 1440; x += 80) {
            c.lineTo(x, y0 + Math.sin(x * 0.006 + t * 0.9 + b * 1.8) * 18);
          }
          for (let x = 1440; x >= 0; x -= 80) {
            c.lineTo(x, y0 + 28 + Math.sin(x * 0.006 + t * 0.9 + b * 1.8 + 0.4) * 16);
          }
          c.closePath();
          c.fillStyle = b === 0 ? "rgba(56,242,184,0.2)" : "rgba(126,247,235,0.14)";
          c.fill();
        }
      }
      const mCycle = (t * 0.34) % 1;
      if (mCycle < 0.36) {
        const u = mCycle / 0.36;
        const mx = 210 + u * 640;
        const my = 38 + u * 115;
        const mg = c.createLinearGradient(mx, my, mx - 135, my - 36);
        mg.addColorStop(0, "#fffbe6ff");
        mg.addColorStop(0.4, "#8ef6ff99");
        mg.addColorStop(1, "rgba(142,246,255,0)");
        c.strokeStyle = mg;
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(mx, my);
        c.lineTo(mx - 135, my - 36);
        c.stroke();
        drawStar4(c, mx, my, 9, "#ffffff");
      }
      const nLan = Math.round(24 * scale2D);
      for (let j = 0; j < nLan; j++) {
        const side = j % 2 ? 1 : -1;
        const lx = 720 + side * (260 + ((j * 89) % 440)) + Math.sin(t + j) * 20;
        const ly = 830 - ((j * 137 + t * 32) % 860);
        drawGlowOrb(c, lx, ly, 4.2, "rgba(255,176,58,0.28)", "#ffe896");
      }
    }
  }

  // Finish / Champion explosive confetti storm & twin 2D starburst fireworks
  if (R.state === "finish") {
    const cCnt = Math.round(120 * scale2D);
    for (let j = 0; j < cCnt; j++) {
      c.save();
      const x = ((j * 317.3 + Math.sin(t * 2.2 + j) * 52) % 1500) - 30;
      const y = ((j * 129.1 + t * (135 + (j % 85))) % 880) - 35;
      c.translate(x, y);
      c.rotate(t * 3.8 + j);
      c.fillStyle = CONFETTI_HEX[j % CONFETTI_HEX.length];
      const cw = 9 + (j % 7);
      const ch = 4.5 + (j % 4);
      c.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
      c.restore();
    }
    for (let b = 0; b < 2; b++) {
      const fw = (t * 0.9 + b * 0.48) % 1;
      const fIdx = Math.floor(t * 0.9 + b * 0.48) + b * 5;
      const fx = 240 + ((fIdx * 373) % 960);
      const fy = 110 + ((fIdx * 119) % 210);
      const fCol = CONFETTI_HEX[fIdx % CONFETTI_HEX.length];
      c.strokeStyle = fCol;
      c.lineWidth = 3.8 * (1 - fw * 0.65);
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2;
        c.beginPath();
        c.moveTo(fx + Math.cos(ang) * fw * 44, fy + Math.sin(ang) * fw * 44);
        c.lineTo(fx + Math.cos(ang) * fw * 135, fy + Math.sin(ang) * fw * 135);
        c.stroke();
      }
      if (fw < 0.35) drawStar4(c, fx, fy, 26 * (1 - fw * 2), "#fffbe0");
    }
    return;
  }

  // Impact / Hazard Hit Flash + Turbo/Pickup/Slow vignette
  const power = a.turbo ? 1 : a.slow ? 0.54 : a.slip * 0.33;
  if (power || a.impact || a.hitFlash || a.pickup) {
    const g = c.createRadialGradient(720, 405, 250, 720, 405, 860);
    g.addColorStop(0, "#ffecc200");
    g.addColorStop(
      1,
      a.hitFlash > 0.35
        ? "#ff2a38cc"
        : a.impact
          ? "#fa3048a0"
          : a.pickup
            ? "#ffcf53ac"
            : a.slow
              ? "#8b43edac"
              : a.turbo
                ? "#ff9b27b8"
                : "#56ceff66",
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 1440, 810);
    if (a.hitFlash > 0.55) {
      c.fillStyle = `rgba(255,244,225,${((a.hitFlash - 0.55) * 0.55).toFixed(2)})`;
      c.fillRect(0, 0, 1440, 810);
    }
  }
  if (a.v < 148) return;
  const lineCnt = Math.round((a.turbo ? 78 : 54) * scale2D);
  for (let j = 0; j < lineCnt; j++) {
    const angle = j * 2.4,
      r = 0.62 + ((t * (a.turbo ? 2.85 : 1.65) + j * 0.17) % 1) * 0.54;
    const x = 760 * Math.cos(angle),
      y = 455 * Math.sin(angle),
      end = r + 0.1 + 0.24 * power;
    c.fillStyle =
      a.turbo && j % 3 === 0
        ? "#ffe152dd"
        : a.turbo && j % 5 === 0
          ? "#ff5438bb"
          : course === 2 && j % 4 === 0
            ? "#00e5ffaa"
            : "#fffdf899";
    c.beginPath();
    c.moveTo(720 + x * r, 400 + y * r);
    c.lineTo(720 + x * end, 400 + y * end);
    c.lineTo(720 + x * end + y * 0.0055, 400 + y * end - x * 0.0055);
    c.fill();
  }
}

function frame(ms: number) {
  const dt = Math.max(0, Math.min(0.25, (ms - prev) / 1000));
  prev = ms;
  reportFrameTime(dt);
  if (shutterFlash > 0) shutterFlash = Math.max(0, shutterFlash - dt * 3.2);
  if (
    ready &&
    (R.state === "race" ||
      R.state === "menu" ||
      R.state === "social" ||
      R.state === "finish" ||
      R.state !== lastState)
  ) {
    t += dt;
    if (R.state === "social") {
      stepSocial(dt);
    } else if (R.state === "race") {
      acc += dt;
      while (acc >= 1 / 60) {
        R.step();
        acc -= 1 / 60;
      }
    }
    if (R.state !== lastState) update();
    mpTick(dt);
    extrasTick();
    if (R.state === "social") socialHudTick();
    else if (R.state !== "menu") hud();
    overlay(
      R.state === "menu" ? "menu" : R.state === "social" ? "social" : "race",
    );
    draw(t, dt);
    updateAudio(dt, R.state === "social" ? undefined : wingAngle());
  }
  requestAnimationFrame(frame);
}

async function loadCourse(index: number) {
  if (!ready && go.dataset.loading) return;
  ready = false;
  go.disabled = true;
  go.dataset.loading = "1";
  go.firstElementChild!.textContent = "MEMUAT…";
  R.switchTrack(index);
  document.body.dataset.course = String(course);
  set("cName", courseNames[course].toUpperCase());
  set("meta", (track.length / 1000).toFixed(1).replace(".", ",") + " KM");
  try {
    sky(canvas("sky"));
    await setup();
    buildMap();
    ready = true;
    mpOnCourse(index);
    go.disabled = false;
    go.firstElementChild!.textContent = "MULAI BALAP";
    size();
    overlay("menu");
    update();
    if (pendingSocial) {
      const ps = pendingSocial;
      pendingSocial = null;
      startSocialMode(ps.spawnIdx, ps.total);
    }
  } catch (e) {
    go.firstElementChild!.textContent = "GAGAL MEMUAT";
    console.error(e);
  } finally {
    delete go.dataset.loading;
  }
}

initMultiplayer({
  getCourse: () => course,
  loadCourse,
  startRace: start,
  startSocial: startSocialMode,
  syncBoard,
  update,
  home: () => {
    R.home();
    update();
  },
});
initExtras({
  onSkin: () => {
    mpOnPilot();
    syncBoard();
    draw(t, 0);
  },
  onEmote: (i) => mpEmote(i),
  onGarasiOpen: closePanelOnSmall,
  onToggleSound: toggleSound,
  onGuildUpdate: () => updateSocialGuildBoard(getMyGuild()),
  getOnlinePeers: mpOnlinePeers,
  getPendingTrades,
  onSendTrade: mpSendTradeOffer,
  onRespondTrade: mpRespondTrade,
});
onTradeUiChange(refreshTradeUi);
onGuildChange(() => updateSocialGuildBoard(getMyGuild()));
syncBoard();
update();
loadCourse(0);
requestAnimationFrame(frame);
