// Tes E2E menyeluruh Perluasan Social Island (4 distrik, naik Rumah Pohon, 4 mini game,
// cuaca/siang-malam, event, minimap, shortcut, guild UI, phone 844x390 + PC 1280x720) & update map Sakura.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const PORT = 8199;
const SERVER = `http://127.0.0.1:${PORT}`;
const WS_URL = `ws://127.0.0.1:${PORT}/ws`;
const DIST = new URL("./dist", import.meta.url).pathname;
const OUT = "/home/hatch/workspace/your_files";
mkdirSync(OUT, { recursive: true });

const TYPES = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".glb": "model/gltf-binary",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};

const results = [];
const ok = (name, cond, detail = "") => {
  results.push({ name, pass: !!cond, detail });
  console.log((cond ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : ""));
  if (!cond) throw new Error("FAIL: " + name + " " + detail);
};

// Start local server.mjs on dedicated port
const srv = spawn(process.execPath, ["server.mjs", String(PORT)], {
  cwd: new URL(".", import.meta.url).pathname,
  stdio: ["ignore", "pipe", "pipe"],
});
await new Promise((res, rej) => {
  const tm = setTimeout(() => rej(new Error("server start timeout")), 8000);
  srv.stdout.on("data", (d) => {
    if (String(d).includes("sora-rush")) {
      clearTimeout(tm);
      res();
    }
  });
  srv.stderr.on("data", (d) => process.stderr.write(d));
});

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ||
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    "/opt/hatch/bin/hatch-chromium-sandbox",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});

async function openGame(viewport, isTouch, quality = "HD") {
  const ctx = await browser.newContext({
    viewport,
    hasTouch: isTouch,
    isMobile: isTouch,
  });
  const page = await ctx.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => pageErrors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/status of 404/i.test(m.text())) {
      consoleErrors.push("CONSOLE: " + m.text());
    }
  });
  await page.addInitScript((q) => {
    try {
      localStorage.soraQuality = q;
      localStorage.removeItem("soraSocialEnv");
      localStorage.removeItem("soraGuild");
    } catch {}
  }, quality);
  await page.route("http://sora.test/**", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname.includes("/api/")) {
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
  await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 60000 });
  return { ctx, page, pageErrors, consoleErrors };
}

try {
  // Seed leaderboard so 3D rank board looks lively
  await fetch(SERVER + "/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: "s1", name: "KAZEPRO", time: 72.4, points: 280, course: 0, mode: "race", won: true }),
  });

  console.log("=== [1] PHONE LANDSCAPE 844x390: SOCIAL ISLAND, MINIMAP, DISTRIK, RUMAH POHON, MINI GAME, CUACA, EVENT, GUILD ===");
  const phone = await openGame({ width: 844, height: 390 }, true, "HD");
  const pp = phone.page;

  // Menu -> Social Island card hint
  await pp.click('#modeRow button[data-smode="social"]');
  const hintVis = await pp.evaluate(() => !document.getElementById("socialMenuHint").hidden);
  ok("Menu tampil info Social Island distrik/mini game/event", hintVis);

  // Masuk Social Island solo
  await pp.click("#go");
  await pp.waitForSelector("#socialHud:not([hidden])", { timeout: 25000 });
  await pp.waitForTimeout(800);

  // Audit tombol phone 844x390: tidak kepotong, tidak tumpuk, target sentuh >=56px (MIC >=64px)
  const phoneAudit = await pp.evaluate(() => {
    const vis = (e) => {
      if (!e) return false;
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false;
      const r = e.getBoundingClientRect();
      return r.width > 2 && r.height > 2 && !e.closest("[hidden]");
    };
    const sel = "header button, #socialTopBtns button, #socStick, #socHopBtn, #socMicBtn, #emoteBar, #socMinimap";
    const els = [...document.querySelectorAll(sel)].filter(vis);
    const boxes = els.map((e) => {
      const r = e.getBoundingClientRect();
      return { id: e.id || e.tagName, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    });
    const off = boxes.filter((b) => b.l < -1 || b.t < -1 || b.r > innerWidth + 1 || b.b > innerHeight + 1);
    const ov = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) {
          ov.push(`${a.id} x ${b.id}`);
        }
      }
    }
    const mic = boxes.find((b) => b.id === "socMicBtn");
    const menuBtn = boxes.find((b) => b.id === "socMenuBtn");
    const mini = boxes.find((b) => b.id === "socMinimap");
    const hasHP = /\bHP\b/.test(document.body.innerText);
    return { count: boxes.length, off, ov, mic, menuBtn, mini, hasHP };
  });
  ok(
    "Phone 844x390 layout Social Island bersih (0 overlap, 0 offscreen, MIC>=64px, minimap tampil, 0 HP)",
    phoneAudit.off.length === 0 &&
      phoneAudit.ov.length === 0 &&
      phoneAudit.mic?.w >= 64 &&
      phoneAudit.mic?.h >= 64 &&
      phoneAudit.menuBtn?.h >= 56 &&
      phoneAudit.mini?.w >= 80 &&
      !phoneAudit.hasHP,
    JSON.stringify({ ov: phoneAudit.ov, off: phoneAudit.off, mic: phoneAudit.mic ? `${phoneAudit.mic.w}x${phoneAudit.mic.h}` : null, menuBtn: phoneAudit.menuBtn?.h, mini: phoneAudit.mini?.w, hasHP: phoneAudit.hasHP }),
  );

  // Screenshot phone minimap + HUD + joystick ergonomis
  await pp.screenshot({ path: `${OUT}/opus-social-minimap-phone.png` });
  console.log("saved", `${OUT}/opus-social-minimap-phone.png`);

  // Teleport semua 4 distrik baru via shortcut keyboard 2, 3, 4, 5 & verifikasi zona HUD
  await pp.keyboard.press("Digit2"); // Pantai Koi
  await pp.waitForTimeout(450);
  const zPantai = await pp.evaluate(() => ({ ...window.__soraSocialState(), hud: document.getElementById("socZonePill").textContent.trim() }));
  ok("Teleport Pantai Koi + zona HUD", zPantai.zone === "pantai" && zPantai.hud === "PANTAI KOI", JSON.stringify(zPantai));

  await pp.keyboard.press("Digit3"); // Pasar Sakura
  await pp.waitForTimeout(450);
  const zPasar = await pp.evaluate(() => ({ ...window.__soraSocialState(), hud: document.getElementById("socZonePill").textContent.trim() }));
  ok("Teleport Pasar Sakura + zona HUD", zPasar.zone === "pasar" && zPasar.hud === "PASAR SAKURA", JSON.stringify(zPasar));

  await pp.keyboard.press("Digit4"); // Taman Bunga
  await pp.waitForTimeout(450);
  const zTaman = await pp.evaluate(() => ({ ...window.__soraSocialState(), hud: document.getElementById("socZonePill").textContent.trim() }));
  ok("Teleport Taman Bunga + zona HUD", zTaman.zone === "taman" && zTaman.hud === "TAMAN BUNGA", JSON.stringify(zTaman));

  await pp.keyboard.press("Digit5"); // Rumah Pohon
  await pp.waitForTimeout(500);
  const zPohon = await pp.evaluate(() => ({ ...window.__soraSocialState(), hud: document.getElementById("socZonePill").textContent.trim() }));
  ok("Teleport Rumah Pohon + zona HUD", zPohon.zone === "pohon" && zPohon.hud === "RUMAH POHON", JSON.stringify(zPohon));

  // NAIK RUMAH POHON BENERAN via tombol Lift ke Balkon (y >= 7.0) lalu LUNCUR PEROSOTAN turun!
  await pp.waitForFunction(() => !document.getElementById("socZoneAction").hidden, null, { timeout: 25000 });
  await pp.evaluate(() => document.getElementById("socZoneAction").click());
  await pp.waitForFunction(() => window.__soraSocialState().sy >= 7.0, null, { timeout: 30000 });
  const topState = await pp.evaluate(() => window.__soraSocialState());
  ok("Naik Rumah Pohon ke Balkon Lantai 2 beneran (sy >= 7.0m)", topState.sy >= 7.0, `sy=${topState.sy}`);

  // Luncur perosotan turun ke tanah
  await pp.waitForFunction(() => document.getElementById("socZoneAction").textContent.includes("PEROSOTAN"), null, { timeout: 25000 });
  await pp.evaluate(() => document.getElementById("socZoneAction").click());
  await pp.waitForFunction(() => window.__soraSocialState().sy <= 0.5, null, { timeout: 30000 });
  const botState = await pp.evaluate(() => window.__soraSocialState());
  ok("Luncur Perosotan Rumah Pohon turun kembali ke tanah", botState.sy <= 0.5, `sy=${botState.sy}`);

  // Mini Game 1: PANCING KOI (tunggu jarum di zona emas -> klik TARIK -> dapat koin!)
  await pp.evaluate(() => document.getElementById("socMenuBtn").click());
  await pp.waitForFunction(() => !document.getElementById("socDrawer").hidden, null, { timeout: 15000 });
  await pp.evaluate(() => document.querySelector('#socMiniGameGrid button[data-mg="pancing"]').click());
  await pp.waitForFunction(() => !document.getElementById("socFishBar").hidden, null, { timeout: 20000 });
  const coinsBeforeFish = await pp.evaluate(() => Number(localStorage.soraCoins || 0));
  // Tunggu sampai jarum berada di dalam sweet spot zona emas
  await pp.waitForFunction(() => {
    const z = document.getElementById("socFishZone");
    const c = document.getElementById("socFishCursor");
    const lo = parseFloat(z.style.left);
    const w = parseFloat(z.style.width);
    const cur = parseFloat(c.style.left);
    return cur >= lo + 1 && cur <= lo + w - 1;
  }, null, { timeout: 25000 });
  await pp.evaluate(() => document.getElementById("socFishPullBtn").click());
  await pp.waitForTimeout(400);
  const coinsAfterFish = await pp.evaluate(() => Number(localStorage.soraCoins || 0));
  ok("Mini Game Pancing Koi dapat ikan & hadiah koin masuk progression", coinsAfterFish > coinsBeforeFish, `${coinsBeforeFish} -> ${coinsAfterFish}`);
  await pp.evaluate(() => document.getElementById("socMgStopBtn").click());

  // Mini Game 2: KOIN HUNT
  await pp.evaluate(() => document.getElementById("socMenuBtn").click());
  await pp.evaluate(() => document.querySelector('#socMiniGameGrid button[data-mg="koin"]').click());
  await pp.waitForFunction(() => !document.getElementById("socMgHud").hidden, null, { timeout: 15000 });
  const mg2Text = await pp.textContent("#socMgText");
  ok("Mini Game Koin Hunt aktif tampil di HUD", mg2Text.includes("KOIN HUNT") && mg2Text.includes("/12"), mg2Text);
  await pp.evaluate(() => document.getElementById("socMgStopBtn").click());

  // Mini Game 3: SPRINT KELILING
  await pp.evaluate(() => document.getElementById("socMenuBtn").click());
  await pp.evaluate(() => document.querySelector('#socMiniGameGrid button[data-mg="sprint"]').click());
  await pp.waitForFunction(() => !document.getElementById("socMgHud").hidden, null, { timeout: 15000 });
  const mg3Text = await pp.textContent("#socMgText");
  ok("Mini Game Sprint Keliling aktif tampil checkpoint & timer", mg3Text.includes("SPRINT") && mg3Text.includes("PANTAI KOI"), mg3Text);
  await pp.evaluate(() => document.getElementById("socMgStopBtn").click());

  // Ganti Cuaca HUJAN + Waktu MALAM
  await pp.evaluate(() => {
    document.getElementById("socMenuBtn").click();
    for (let i = 0; i < 3; i++) document.getElementById("socTimeBtn").click();
    document.getElementById("socWeatherBtn").click();
  });
  await pp.waitForTimeout(500);
  const envSt = await pp.evaluate(() => window.__soraSocialState());
  ok("Toggle Waktu MALAM & Cuaca HUJAN aktif", envSt.timeMode === "malam" && envSt.weather === "hujan", JSON.stringify({ t: envSt.timeMode, w: envSt.weather }));

  // Picu Event Pulau
  await pp.evaluate(() => document.getElementById("socEventBtn").click());
  await pp.waitForFunction(() => !document.getElementById("socEventBanner").hidden, null, { timeout: 15000 });
  const evTitle = await pp.textContent("#socEventTitle");
  ok("Picu Island Event menampilkan banner & timer HUD", evTitle.includes("EVENT:"), evTitle);

  // Uji Guild UI (buat -> kode keluar -> badge tampil -> keluar -> gabung salah ditolak)
  await pp.evaluate(() => {
    document.getElementById("socMenuBtn").click();
    document.getElementById("socGuildBtn").click();
  });
  await pp.waitForFunction(() => !document.getElementById("guildPanel").hidden, null, { timeout: 15000 });
  await pp.fill("#guildNameInput", "KAZE TEAM");
  await pp.evaluate(() => document.getElementById("guildCreateBtn").click());
  await pp.waitForFunction(() => !document.getElementById("guildCurrent").hidden, null, { timeout: 15000 });
  const guildCodeRaw = await pp.textContent("#guildCurCode");
  const gCode = guildCodeRaw.replace("KODE:", "").trim();
  ok("Buat Guild lewat UI & kode keluar", gCode.length >= 4, gCode);
  await pp.evaluate(() => document.getElementById("guildClose").click());
  await pp.waitForTimeout(500);
  const guildTagShown = await pp.evaluate(() =>
    Array.from(document.querySelectorAll(".soc-tag")).some((d) => d.style.display !== "none" && d.textContent.includes("KAZE TEAM")),
  );
  ok("Badge Guild tampil di atas avatar Social Island", guildTagShown);

  await pp.evaluate(() => {
    document.getElementById("socMenuBtn").click();
    document.getElementById("socGuildBtn").click();
    document.getElementById("guildLeaveBtn").click();
  });
  await pp.waitForFunction(() => !document.getElementById("guildSetup").hidden, null, { timeout: 15000 });
  await pp.fill("#guildJoinInput", "WRONG");
  await pp.evaluate(() => document.getElementById("guildJoinBtn").click());
  await pp.waitForFunction(() => document.getElementById("guildMsg").textContent.toLowerCase().includes("tidak ditemukan"), null, { timeout: 15000 });
  ok("Gabung Guild kode salah ditolak di UI", true);

  // Seed guild baru di server -> gabung dengan kode benar lewat UI -> badge tampil!
  const seededG = await (
    await fetch(SERVER + "/api/guild", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", playerId: "seed-owner", playerName: "SORA", name: "SAKURA CLAN", color: "#21e6e3" }),
    })
  ).json();
  await pp.fill("#guildJoinInput", seededG.guild.code);
  await pp.evaluate(() => document.getElementById("guildJoinBtn").click());
  await pp.waitForFunction(() => !document.getElementById("guildCurrent").hidden && document.getElementById("guildCurName").textContent.includes("SAKURA CLAN"), null, { timeout: 15000 });
  ok("Gabung Guild kode benar berhasil lewat UI", true, seededG.guild.code);
  await pp.evaluate(() => document.getElementById("guildClose").click());

  ok("Phone 844x390 nol page/console error", phone.pageErrors.length === 0 && phone.consoleErrors.length === 0, [...phone.pageErrors, ...phone.consoleErrors].join("; "));
  await phone.ctx.close();

  console.log("=== [2] PC 1280x720: SCREENSHOT 4 DISTRIK, MALAM+HUJAN, DAN MAP SAKURA LANDMARK BARU ===");
  const pc = await openGame({ width: 1280, height: 720 }, false, "HD");
  const p = pc.page;

  // Masuk Social Island solo
  await p.click('#modeRow button[data-smode="social"]');
  await p.click("#go");
  await p.waitForSelector("#socialHud:not([hidden])", { timeout: 30000 });
  // Paksa Siang cerah untuk foto distrik yang cerah & tajam
  await p.keyboard.press("KeyT"); // AUTO -> SIANG
  await p.waitForTimeout(700);

  // 1) Pantai Koi
  await p.keyboard.press("Digit2");
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/opus-social-pantai.png` });
  console.log("saved", `${OUT}/opus-social-pantai.png`);

  // 2) Pasar Sakura
  await p.keyboard.press("Digit3");
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/opus-social-pasar.png` });
  console.log("saved", `${OUT}/opus-social-pasar.png`);

  // 3) Taman Bunga
  await p.keyboard.press("Digit4");
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/opus-social-taman.png` });
  console.log("saved", `${OUT}/opus-social-taman.png`);

  // 4) Rumah Pohon (foto tampilan naik ke Balkon Lantai 2 menghadap pemandangan pulau!)
  await p.keyboard.press("Digit5");
  await p.waitForFunction(() => !document.getElementById("socZoneAction").hidden, null, { timeout: 25000 });
  await p.evaluate(() => document.getElementById("socZoneAction").click()); // Naik Lift ke Balkon!
  await p.waitForFunction(() => window.__soraSocialState().sy >= 7.35 && document.getElementById("socZoneAction").textContent.includes("PEROSOTAN"), null, { timeout: 30000 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/opus-social-rumah-pohon.png` });
  console.log("saved", `${OUT}/opus-social-rumah-pohon.png`);

  // 5) Malam + Hujan + Event Kembang Api di Pasar Sakura!
  await p.keyboard.press("Digit3"); // Pasar Sakura (lentera menyala terang malam!)
  await p.keyboard.press("KeyT"); // SIANG -> SENJA
  await p.keyboard.press("KeyT"); // SENJA -> MALAM
  await p.keyboard.press("KeyR"); // CERAH -> HUJAN
  await p.evaluate(() => {
    document.getElementById("socEventBtn").click();
    document.getElementById("socEventBtn").click(); // Kembang Api Festival di malam hujan!
  });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/opus-social-malam-hujan.png` });
  console.log("saved", `${OUT}/opus-social-malam-hujan.png`);

  // 6) Balapan Sakura Skyway (landmark baru: Kereta Sakura Express, Torii Sakura, Shortcut Ring, Minimap!)
  await p.evaluate(() => document.getElementById("socExitBtn").click());
  await p.waitForFunction(() => !document.getElementById("menu").hidden, null, { timeout: 25000 });
  await p.evaluate(() => {
    document.querySelector('#modeRow button[data-smode="race"]').click();
    document.getElementById("go").click();
  });
  await p.waitForFunction(() => {
    const c = document.getElementById("clock")?.textContent;
    return c && c !== "0:00.00";
  }, null, { timeout: 120000 });
  await p.waitForTimeout(2200);
  await p.screenshot({ path: `${OUT}/opus-map-sakura.png` });
  console.log("saved", `${OUT}/opus-map-sakura.png`);

  ok("PC 1280x720 nol page/console error", pc.pageErrors.length === 0 && pc.consoleErrors.length === 0, [...pc.pageErrors, ...pc.consoleErrors].join("; "));
  await pc.ctx.close();

  console.log(`=== ALL ${results.length} ISLAND UPDATE E2E CHECKS PASSED ===`);
} finally {
  await browser.close();
  srv.kill();
}
process.exit(0);
