import { bindControls } from "./controls";
import { hazardHint } from "./hazards";
import { riderNames, riderColors } from "./characters";
import {
  pilot,
  choosePilot,
  pilotFor,
  dimensions,
  qualities,
  type Quality,
} from "./world";
import "./selector.css";
import "./style.css";
import * as R from "./race";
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
} from "./world";
import { sky } from "./sky";
import {
  initMultiplayer,
  mpTick,
  mpActive,
  mpRacing,
  mpGo,
  mpOnCourse,
  mpOnPilot,
  mpBackToLobby,
  mpCanCourse,
  mpEmote,
  mpRematch,
  slotNames,
} from "./multiplayer";
import { initExtras, extrasTick } from "./extras";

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
  lastItem = "";
const coarse = matchMedia("(pointer:coarse),(max-width:950px)");
const touch = () => coarse.matches;
function size() {
  resize();
  petals.width = Math.min(1440, canvas("world").width);
  petals.height = Math.min(810, canvas("world").height);
  c.setTransform(petals.width / 1440, 0, 0, petals.height / 810, 0, 0);
  if (ready) draw(t, 0);
}
window.onresize = () => {
  size();
  if (display.open) refreshChoices();
  if (innerWidth < innerHeight && R.state === "race") blur();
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
let padChoice = "normal";
try {
  padChoice = localStorage.soraPad || padChoice;
} catch {}
configurePad(padChoice);
document.body.append(display);
let resumeDisplay = false;
function refreshChoices() {
  set(
    "displayTip",
    touch()
      ? "Geser dari DRIFT ke ITEM untuk memakai hadiah sambil tetap drift."
      : "Ukuran render mengikuti layar perangkat.",
  );
  const sub = ["Beban ringan", "Detail tinggi", "Detail maksimum"];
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
const board = names.map((name, i) => {
  const row = document.createElement("div");
  row.innerHTML =
    '<span></span><i style="background:' + colors[i] + '"></i>' + name;
  if (!i) row.className = "me";
  el("leaders").append(row);
  return row;
});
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
  board.forEach((row, i) => {
    const id = pilotFor(i);
    row.innerHTML =
      '<span></span><i style="background:' +
      colors[id] +
      '"></i>' +
      (slotNames[i] || names[id]);
  });
}
function update() {
  const menu = R.state === "menu",
    paused = R.state === "paused",
    end = R.state === "finish";
  if (lastState !== R.state) {
    resetControls();
    lastState = R.state;
  }
  picker.hidden = !menu;
  for (const id of ["menu", "brand", "help", "sky"]) el(id).hidden = !menu;
  el("pause").hidden = el("hud").hidden = menu;
  el("panel").hidden = !paused && !end;
  el("resume").hidden = end;
  el("rematch").hidden = !(end && mpActive());
  set("quality", quality);
  set(
    "personal",
    "3 LAP   ◆   6 PEMBALAP" +
      (R.record ? "   ◆   REKOR " + fmt(R.record) : ""),
  );
  set(
    "label",
    courseNames[course] +
      (R.newRecord && end ? " • REKOR BARU" : " • KAZE GRAND PRIX"),
  );
  document.querySelector("h1")!.textContent = end
    ? R.place() === 1
      ? "JUARA!"
      : "FINIS " + R.place() + "/6"
    : "JEDA";
  document.querySelector("p")!.textContent = end
    ? "WAKTU " + fmt(R.timer) + "   ·   REKOR " + fmt(R.record)
    : "LAP " +
      Math.min(3, Math.floor(R.player.d / track.length) + 1) +
      "/3  •  " +
      fmt(Math.max(0, R.timer));
  el("summary").innerHTML = end
    ? R.lapTimes
        .map(
          (n, j) =>
            '<div class="' +
            (n === Math.min(...R.lapTimes) ? "best" : "") +
            '">LAP ' +
            (j + 1) +
            "<span>" +
            fmt(n) +
            "</span></div>",
        )
        .join("")
    : "<div>Tahan drift sambil belok<span>Lepas saat penuh</span></div><div>Hadiah<span>" +
      (touch() ? "Ketuk item atau geser dari drift" : "Tekan F") +
      "</span></div><div>Tambah kecepatan<span>Ikuti lawan dari dekat</span></div>";
  updateAudio(0);
}
function start() {
  if (!ready) return;
  acc = 0;
  lastItem = "-";
  R.start();
}
function toggleSound() {
  R.mute();
  el("waves").setAttribute(
    "d",
    R.sound ? "M16 9q3 3 0 6M19 6q6 6 0 12" : "M16 9l6 6m-6 0 6-6",
  );
  el("sound").setAttribute("aria-pressed", String(R.sound));
}
const actions: Record<string, () => void> = {
  pause: () => {
    if (!mpRacing()) R.pause();
  },
  resume: R.pause,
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
    ({ ArrowLeft: "KeyA", ArrowRight: "KeyD", ArrowDown: "KeyS" }) as Record<
      string,
      string
    >
  )[s] || s;
function down(k: string) {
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
    ["Space", "Enter", "ArrowLeft", "ArrowRight", "ArrowDown"].includes(e.code)
  )
    e.preventDefault();
  R.audio();
  down(key(e.code));
};
window.onkeyup = (e) => R.keys.delete(key(e.code));
const resetControls = bindControls(
  (k) => {
    R.audio();
    down(k);
  },
  (k) => R.keys.delete(k),
);
let swipe = 0;
canvas("world").onpointerdown = (e) => {
  if (R.state !== "menu") return;
  swipe = e.clientX;
  canvas("world").setPointerCapture(e.pointerId);
};
canvas("world").onpointerup = (e) => {
  if (R.state !== "menu" || !canvas("world").hasPointerCapture(e.pointerId))
    return;
  const delta = e.clientX - swipe;
  if (Math.abs(delta) > 35) {
    R.audio();
    selectPilot(delta < 0 ? 1 : -1);
    cue("click");
  }
};
function blur() {
  resumeDisplay = false;
  resetControls();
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
  for (let i = R.racers.length - 1; i >= 0; i--) {
    const v = point(R.racers[i].d);
    map.fillStyle = i ? colors[pilotFor(i)] : "#ff3325";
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
  bar("wind", "ANGIN") + bar("shield", "PERISAI") + bar("magnet", "MAGNET") +
  '<div id="coinsHud" style="font-weight:800">🪙 0</div>';
const meter = (id: string, value: number) =>
  ((el(id) as HTMLMeterElement).value = value);
function hud() {
  const a = R.player;
  set(
    "count",
    R.timer < 0 ? String(Math.ceil(-R.timer)) : R.timer < 0.68 ? "GO!" : "",
    true,
  );
  const warning = R.timer > 0 ? hazardHint(a, R.timer) : "";
  set("notice", warning || (R.notice.left > 0 ? R.notice.text : ""), true);
  el("notice").classList.toggle("hazard", !!warning);
  set(
    "hint",
    R.timer < 0
      ? "GAS OTOMATIS  •  " +
          (touch() ? "GESER ◀ ▶ UNTUK BELOK" : "A / D UNTUK BELOK")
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
  R.order().forEach((b, j) => {
    const row = board[b.i],
      span = row.firstElementChild!;
    if (
      span.textContent !== String(j + 1) ||
      row.dataset.size !== String(touch())
    ) {
      span.textContent = String(j + 1);
      row.style.transform =
        "translateY(" + j * (touch() ? 3.65 : 3.47) + "vmin)";
      row.dataset.size = String(touch());
    }
  });
  set("clock", fmt(Math.max(0, R.timer)));
  set("lap", Math.min(3, Math.floor(a.d / track.length) + 1) + " / 3");
  set("km", "" + Math.round(a.v));
  meter("boost", a.turbo / 1.8);
  meter("drift", a.drift / 0.45);
  meter("wind", a.slow / 1.35);
  meter("shield", a.shield / 6);
  meter("magnet", a.magnet / 7);
  set("coinsHud", "🪙 " + a.coins);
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
function overlay(menu: boolean) {
  c.clearRect(0, 0, 1440, 810);
  if (menu) {
    for (let j = 0; j < 52; j++) {
      c.save();
      const x =
        ((j * 521.87 +
          8000 +
          ((t * (27 + (j % 56))) % 1570) +
          Math.sin(j * 73 + t) * 45) %
          1570) -
        70;
      const y =
        ((j * 117.46 + Math.sin(j * 47) * 400 + t * (18 + (j % 17)) + 600) %
          880) -
        40;
      c.translate(x, y);
      c.rotate(j + t * 1.6);
      c.fillStyle = j % 3 ? "#ff8faa" : "#ff546f";
      c.beginPath();
      c.ellipse(
        0,
        0,
        3 + (j % 11),
        0.5 + Math.abs(Math.cos(t * 2 + j)) * 4,
        0,
        0,
        7,
      );
      c.fill();
      c.restore();
    }
    return;
  }
  const a = R.player;
  const power = a.turbo ? 1 : a.slow ? 0.54 : a.slip * 0.33;
  if (power || a.impact || a.pickup) {
    const g = c.createRadialGradient(720, 405, 260, 720, 405, 860);
    g.addColorStop(0, "#ffecc200");
    g.addColorStop(
      1,
      a.impact
        ? "#fa3048a0"
        : a.pickup
          ? "#ffcf53ac"
          : a.slow
            ? "#8b43edac"
            : a.turbo
              ? "#ff9b27b0"
              : "#56ceff66",
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 1440, 810);
  }
  if (a.v < 155) return;
  for (let j = 0; j < 54; j++) {
    const angle = j * 2.4,
      r = 0.67 + ((t * (a.turbo ? 2.36 : 1.55) + j * 0.17) % 1) * 0.52;
    const x = 760 * Math.cos(angle),
      y = 455 * Math.sin(angle),
      end = r + 0.08 + 0.18 * power;
    c.fillStyle = a.turbo && j % 3 === 0 ? "#ffe152aa" : "#fffdf883";
    c.beginPath();
    c.moveTo(720 + x * r, 400 + y * r);
    c.lineTo(720 + x * end, 400 + y * end);
    c.lineTo(720 + x * end + y * 0.004, 400 + y * end - x * 0.004);
    c.fill();
  }
}
function frame(ms: number) {
  const dt = Math.max(0, Math.min(0.25, (ms - prev) / 1000));
  prev = ms;
  if (
    ready &&
    (R.state === "race" || R.state === "menu" || R.state !== lastState)
  ) {
    t += dt;
    acc += dt;
    while (acc >= 1 / 60) {
      R.step();
      acc -= 1 / 60;
    }
    if (R.state !== lastState) update();
    mpTick(dt);
    extrasTick();
    if (R.state !== "menu") hud();
    overlay(R.state === "menu");
    draw(t, dt);
    updateAudio(dt, wingAngle());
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
    overlay(true);
    update();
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
});
syncBoard();
update();
loadCourse(0);
requestAnimationFrame(frame);
