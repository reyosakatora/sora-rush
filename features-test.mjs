// Tes komprehensif seluruh 8 fitur baru Sora Rush di browser Chromium (phone landscape + PC)
// melawan server.mjs lokal + WebSocket protokol 8 pemain.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const SERVER = process.env.SERVER || "http://127.0.0.1:8097";
const WS_URL = SERVER.replace(/^http/, "ws") + "/ws";
const DIST = new URL("./dist", import.meta.url).pathname;
const SHOTS = new URL("./shots/", import.meta.url).pathname;
const TYPES = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".glb": "model/gltf-binary",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
mkdirSync(SHOTS, { recursive: true });

const results = [];
const ok = (name, cond, detail = "") => {
  results.push({ name, pass: !!cond, detail });
  console.log((cond ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
  if (!cond) throw new Error("FAIL: " + name + " " + detail);
};

// ---------- A. Tes WebSocket live 8 pemain + tolak ke-9 + Turnamen 3 ronde + Boss + Rank Global ----------
async function wsClient() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const inbox = [];
    const waiters = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      inbox.push(m);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].pred(m)) {
          const w = waiters.splice(i, 1)[0];
          w.res(m);
        }
      }
    };
    ws.onopen = () =>
      resolve({
        ws,
        inbox,
        send: (o) => ws.send(JSON.stringify(o)),
        wait: (pred, timeout = 5000) => {
          const hit = inbox.find(pred);
          if (hit) return Promise.resolve(hit);
          return new Promise((res, rej) => {
            const tm = setTimeout(() => rej(new Error("ws wait timeout")), timeout);
            waiters.push({
              pred,
              res: (m) => {
                clearTimeout(tm);
                res(m);
              },
            });
          });
        },
        close: () => ws.close(),
      });
    ws.onerror = reject;
  });
}

console.log("=== [1] LIVE SERVER 8-PLAYER TOURNAMENT + FUJI + TEAM + BOSS + LEADERBOARD ===");
const clients = [];
for (let i = 0; i < 8; i++) clients.push(await wsClient());
clients[0].send({ t: "create", name: "HOST1", pilot: 0, course: 4, mode: "tourney" });
const w0 = await clients[0].wait((m) => m.t === "welcome");
ok("WS room create Fuji Malam (course 4) & maxPlayers 8", w0.course === 4 && w0.maxPlayers === 8, w0.code);

for (let i = 1; i < 8; i++) {
  clients[i].send({ t: "join", code: w0.code, name: "PLAYER" + (i + 1), pilot: i % 6 });
  const wi = await clients[i].wait((m) => m.t === "welcome");
  assert.equal(wi.players.length, i + 1);
}
ok("WS 8 pemain masuk satu room", true, "8/8 players");

const c9 = await wsClient();
c9.send({ t: "join", code: w0.code, name: "PLAYER9" });
const err9 = await c9.wait((m) => m.t === "error");
ok("WS pemain ke-9 ditolak (Room penuh 8)", err9.msg.includes("8"), err9.msg);
c9.close();

for (let i = 1; i < 8; i++) clients[i].send({ t: "ready", ready: true });
await clients[0].wait((m) => m.t === "lobby" && m.players.filter((p) => p.ready).length === 7);
clients[0].send({ t: "start" });
const stR1 = await clients[0].wait((m) => m.t === "start" && m.tourney?.round === 1);
ok("WS turnamen 8 pemain mulai ronde 1/3", stR1.mode === "tourney" && stR1.tourney.totalRounds === 3);

for (let round = 1; round <= 3; round++) {
  for (let i = 0; i < 8; i++) {
    // PLAYER2 (index 1) selalu juara #1 -> 30 poin total
    const place = i === 1 ? 1 : i === 0 ? 2 : i + 1;
    clients[i].send({ t: "finish", place, time: 70 + round + place });
  }
  if (round < 3) {
    await clients[0].wait((m) => m.t === "tourneyUpdate" && m.tourney.round === round && m.tourney.finishedCount === 8);
    clients[0].send({ t: "nextRound" });
    await clients[0].wait((m) => m.t === "start" && m.tourney?.round === round + 1);
  }
}
const endMsg = await clients[0].wait((m) => m.t === "tourneyEnd");
ok(
  "WS turnamen 3 ronde selesai & juara tampil",
  endMsg.tourney?.champion?.name === "PLAYER2" && endMsg.tourney?.champion?.points === 30,
  `${endMsg.tourney?.champion?.name} (${endMsg.tourney?.champion?.points}p)`,
);
for (const c of clients) c.close();

// ---------- B. Browser Playwright E2E (Phone Landscape 844x390 + PC 1280x720) ----------
const browser = await chromium.launch({
  executablePath: process.env.CHROME || process.env.PUPPETEER_EXECUTABLE_PATH || "/opt/hatch/bin/hatch-chromium-sandbox",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});

async function openGame(viewport, isTouch) {
  const ctx = await browser.newContext({
    viewport,
    hasTouch: isTouch,
    isMobile: isTouch,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("CONSOLE: " + m.text());
  });
  await page.addInitScript(() => {
    try {
      localStorage.soraQuality = "HEMAT";
    } catch {}
  });
  // Bridge static dist + /api/leaderboard + /ws to real local server.mjs
  await page.route("http://sora.test/**", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname.endsWith("/api/leaderboard")) {
      const resp = await fetch(SERVER + u.pathname + u.search, {
        method: req.method(),
        headers: req.method() === "POST" ? { "Content-Type": "application/json" } : undefined,
        body: req.method() === "POST" ? req.postData() : undefined,
      });
      return route.fulfill({
        status: resp.status,
        contentType: "application/json",
        body: await resp.text(),
      });
    }
    let p = u.pathname;
    if (p.endsWith("/")) p += "index.html";
    const file = join(DIST, p);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
    return route.fulfill({
      status: 200,
      contentType: TYPES[extname(file)] || "application/octet-stream",
      body: readFileSync(file),
    });
  });
  await page.routeWebSocket(/sora\.test.*\/ws/, (ws) => {
    const server = new WebSocket(WS_URL);
    const queue = [];
    server.onopen = () => queue.forEach((m) => server.send(m));
    ws.onMessage((m) => (server.readyState === 1 ? server.send(m) : queue.push(m)));
    server.onmessage = (e) => ws.send(e.data);
    ws.onClose(() => server.close());
    server.onclose = () => ws.close();
  });
  await page.goto("http://sora.test/");
  await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
  return { ctx, page, errors };
}

console.log("=== [2] PHONE LANDSCAPE (844x390): DAILY, COIN SHOP, AUDIO, FUJI MALAM, BOSS, TEAM, RANK ===");
const phone = await openGame({ width: 844, height: 390 }, true);
const p = phone.page;

// Cek tidak ada teks "HP" untuk phone di seluruh UI
const hasHPText = await p.evaluate(() => /\bHP\b/.test(document.body.innerText));
ok("Phone UI tanpa teks 'HP'", !hasHPText);

// 2a. Daily Reward (streak 7 hari, klaim sekali sehari)
ok("Daily dot aktif sebelum klaim", await p.evaluate(() => !document.getElementById("dailyDot").hidden));
const coinsBefore = Number(await p.textContent("#walletVal"));
await p.click("#dailyBtn");
await p.waitForSelector("#dailyPanel:not([hidden])");
const dayCards = await p.locator("#dailyGrid .d-card").count();
ok("Daily Reward tampil 7 hari", dayCards === 7, `${dayCards} kartu`);
await p.screenshot({ path: SHOTS + "feat-phone-daily.png" });
await p.click("#dailyClaimBtn");
const coinsAfterDaily = Number(await p.textContent("#walletVal"));
ok("Daily Reward klaim +50 koin & tombol terkunci", coinsAfterDaily === coinsBefore + 50 && (await p.locator("#dailyClaimBtn").isDisabled()), `${coinsBefore}->${coinsAfterDaily}`);
await p.click("#dailyClose");

// 2b. Koin Buka Skin di Garasi
await p.click("#garasiBtn");
await p.waitForSelector("#garasi:not([hidden])");
const lockedCount = await p.locator('#garasi .sw button[data-unlocked="0"]').count();
ok("Garasi memiliki skin terkunci berkoin", lockedCount >= 15, `${lockedCount} skin terkunci`);
// Beli karakter #4 HUTAN (indeks ke-5 -> nth-child(5), harga 60 koin; koin sekarang 100)
await p.click("#swChar button:nth-child(5)");
await p.waitForSelector("#garasiBuyBar:not([hidden])");
await p.screenshot({ path: SHOTS + "feat-phone-garasi-buy.png" });
await p.click("#garasiBuyBtn");
const coinsAfterBuy = Number(await p.textContent("#walletVal"));
const hutanUnlocked = await p.getAttribute("#swChar button:nth-child(5)", "data-unlocked");
ok("Beli skin HUTAN (60 koin) sukses & terpasang", hutanUnlocked === "1" && coinsAfterBuy === coinsAfterDaily - 60, `sisa ${coinsAfterBuy} koin`);
await p.click("#garasiClose");

// 2c. Volume & Musik prosedural (phone: tombol volume di menu ...)
if (!(await p.locator("#volBtn").isVisible())) await p.click("#topMoreBtn");
await p.click("#volBtn");
await p.waitForSelector("#volPop:not([hidden])");
const trackTitle = await p.textContent("#volTrack");
await p.locator("#volMusic").fill("40");
await p.locator("#volMusic").dispatchEvent("input");
await p.locator("#volSfx").fill("65");
await p.locator("#volSfx").dispatchEvent("input");
const savedVol = await p.evaluate(() => [localStorage.soraVolMusic, localStorage.soraVolSfx]);
ok("Volume musik & SFX tersimpan + info lagu prosedural", savedVol[0] === "0.4" && savedVol[1] === "0.65" && trackTitle.includes("KAZE"), JSON.stringify(savedVol));
await p.click("#volMuteBtn");
ok("Mute via popover berhasil", (await p.textContent("#volMuteBtn")).includes("UNMUTE"));
await p.click("#volMuteBtn");
await p.click("#volClose");

// 2d. Map ke-5 Fuji Malam
for (let i = 0; i < 4; i++) {
  await p.click("#next");
  await p.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
}
const cName = await p.textContent("#cName");
ok("Map ke-5 Fuji Malam dapat dipilih", cName.includes("FUJI MALAM"), cName);
await p.screenshot({ path: SHOTS + "feat-phone-fuji-menu.png" });

// 2e. Mode Boss Naga di Fuji Malam
await p.click('#modeRow button[data-smode="boss"]');
await p.click("#go");
await p.waitForFunction(() => !document.getElementById("bossHud").hidden, null, { timeout: 15000 });
await p.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 90000 });
await p.waitForTimeout(1000);
await p.screenshot({ path: SHOTS + "feat-phone-fuji-boss.png" });
const bossText = await p.textContent("#bossVal");
ok("Boss Naga HUD tampil saat balapan di Fuji Malam", bossText.includes("/500"), bossText);

// Kembali ke menu -> uji Mode Tim 2v2
await p.click("#pause");
await p.click("#home");
await p.waitForSelector("#menu:not([hidden])");
await p.click('#modeRow button[data-smode="team2"]');
await p.click("#go");
await p.waitForFunction(() => !document.getElementById("teamHud").hidden, null, { timeout: 15000 });
const teamRows = await p.locator("#leaders > div").count();
const teamHudText = await p.textContent("#teamHud");
ok("Mode Tim 2v2 tampil skor Merah vs Biru & 4 pembalap", teamRows === 4 && teamHudText.includes("MERAH") && teamHudText.includes("BIRU"), `${teamRows} rows, ${teamHudText}`);
await p.click("#pause");
await p.click("#home");

// 2f. Verifikasi persistensi koin, skin & daily setelah reload
await p.reload();
await p.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
ok("Koin & Daily Claim persisten setelah reload", Number(await p.textContent("#walletVal")) === coinsAfterBuy && (await p.evaluate(() => document.getElementById("dailyDot").hidden)));
ok("Phone tanpa error sama sekali", phone.errors.length === 0, phone.errors.join("; "));
await phone.ctx.close();

console.log("=== [3] PC (1280x720): MABAR TIM 4v4 + RANK GLOBAL ONLINE + FUJI MALAM HOST ===");
const pc1 = await openGame({ width: 1280, height: 720 }, false);
const pc2 = await openGame({ width: 1280, height: 720 }, false);

// Submit skor langsung via API + uji panel Rank Global di menu
await pc1.page.evaluate(async () => {
  await fetch("/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "test-pc1", name: "NEONPRO", time: 76.54, points: 185, course: 4, mode: "boss", won: true }),
  });
});
await pc1.page.click("#rankBtn");
await pc1.page.waitForSelector("#rankPanel:not([hidden])");
await pc1.page.waitForFunction(() => document.getElementById("rankList").textContent.includes("NEONPRO"), null, { timeout: 10000 });
const rankSrc = await pc1.page.textContent("#rankSrc");
ok("Rank Global tampil online di menu PC", rankSrc.includes("ONLINE"), rankSrc);
await pc1.page.screenshot({ path: SHOTS + "feat-pc-rank.png" });
await pc1.page.click("#rankClose");

// Host buat room di Fuji Malam + pilih TIM 4v4
for (let i = 0; i < 4; i++) {
  await pc1.page.click("#next");
  await pc1.page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
}
await pc1.page.evaluate(() => {
  if (document.getElementById("mabar").classList.contains("closed")) document.getElementById("mpToggle").click();
});
await pc1.page.fill("#mpName", "CAPTAIN");
await pc1.page.click("#mpCreate");
await pc1.page.waitForFunction(() => document.getElementById("mpRoomCode").textContent.length === 5);
const code = await pc1.page.textContent("#mpRoomCode");
// Pilih mode TIM 4v4
await pc1.page.evaluate(() => document.querySelector('#mpModes button[data-mpmode="team4"]').click());
// Guest gabung
await pc2.page.evaluate(() => {
  if (document.getElementById("mabar").classList.contains("closed")) document.getElementById("mpToggle").click();
});
await pc2.page.fill("#mpName", "WINGMAN");
await pc2.page.fill("#mpCode", code);
await pc2.page.click("#mpJoinBtn");
await pc2.page.waitForFunction(() => document.getElementById("mpPlayers").textContent.includes("CAPTAIN"), null, { timeout: 15000 });
await pc2.page.waitForFunction(() => document.getElementById("cName").textContent.includes("FUJI MALAM"), null, { timeout: 20000 });
ok("Host pilih Fuji Malam & TIM 4v4 tersinkron ke Guest", (await pc2.page.textContent("#mpCap")) === "2/8", await pc2.page.textContent("#mpCap"));
await pc1.page.screenshot({ path: SHOTS + "feat-pc-mabar-team4.png" });

// Guest ganti tim & siap -> mulai bareng 8 pembalap
await pc2.page.click("#mpSwitchTeam");
await pc2.page.click("#mpReady");
await pc1.page.waitForFunction(() => !document.getElementById("mpStart").disabled);
await pc1.page.click("#mpStart");
await pc1.page.waitForFunction(() => !document.getElementById("teamHud").hidden && document.querySelectorAll("#leaders > div").length === 8, null, { timeout: 30000 });
ok("Mabar TIM 4v4 jalan dengan 8 pembalap & HUD skor tim", true, "8 racers in #leaders");
await pc1.page.screenshot({ path: SHOTS + "feat-pc-race-team4.png" });

ok("PC tanpa error sama sekali", pc1.errors.length === 0 && pc2.errors.length === 0, [...pc1.errors, ...pc2.errors].join("; "));
await pc1.ctx.close();
await pc2.ctx.close();
await browser.close();

console.log(`=== ALL ${results.length} FEATURE CHECKS PASSED ===`);
for (const c of clients) c.close();
process.exit(0);
