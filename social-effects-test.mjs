// Tes E2E Social Island (solo + mabar 2 pemain + late join + emot/chat + foto mode)
// & verifikasi visual effect semua 5 map di phone landscape (844x390) + PC (1280x720).
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const SERVER = process.env.SERVER || "http://127.0.0.1:8198";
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

console.log("=== [1] WS SOCIAL ISLAND PROTOCOL TEST (SERVER.MJS) ===");
const s1 = await wsClient();
const s2 = await wsClient();
const s3 = await wsClient();
s1.send({ t: "create", name: "SORA1", pilot: 0, course: 0, mode: "social", skin: 1, veh: 14 });
const sw1 = await s1.wait((m) => m.t === "welcome");
ok("WS create room mode social", sw1.mode === "social" && sw1.code.length === 5, sw1.code);

s2.send({ t: "join", code: sw1.code, name: "SORA2", pilot: 2, skin: 3, veh: 16 });
await s2.wait((m) => m.t === "welcome" && m.players.length === 2);
s1.send({ t: "start" });
const st1 = await s1.wait((m) => m.t === "start");
const st2 = await s2.wait((m) => m.t === "start");
ok("WS start social tanpa countdown (delay=0)", st1.mode === "social" && st1.delay === 0 && st2.delay === 0);

s1.send({ t: "state", social: 1, sx: 4.5, sz: -12.2, sy: 0.65, yaw: 0.8, v: 9, steer: 0.1, act: 1 });
const rxState = await s2.wait((m) => m.t === "state" && m.social === 1);
ok("WS social state sync posisi/heading", Math.abs(rxState.sx - 4.5) < 0.01 && Math.abs(rxState.sz + 12.2) < 0.01);

s2.send({ t: "emote", e: 6 });
const rxEm = await s1.wait((m) => m.t === "emote" && m.e === 6);
s2.send({ t: "chat", q: 1, text: "Ayo foto bareng!" });
const rxChat = await s1.wait((m) => m.t === "chat");
ok("WS social emote & chat sync", rxEm.e === 6 && rxChat.text === "Ayo foto bareng!");

// Late join client #3 saat island sudah berjalan
s3.send({ t: "join", code: sw1.code, name: "LATE3", pilot: 4, skin: 2, veh: 15 });
const st3 = await s3.wait((m) => m.t === "start" && m.mode === "social");
const hasS1Pos = st3.socialStates?.some((x) => Math.abs(x.sx - 4.5) < 0.01);
ok("WS late join ke Social Island aktif langsung masuk + dapat posisi pemain lain", st3.delay === 0 && !!hasS1Pos);
s1.close();
s2.close();
s3.close();

// ---------- Browser Playwright E2E ----------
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
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("CONSOLE: " + m.text());
  });
  await page.addInitScript((q) => {
    try {
      localStorage.soraQuality = q;
    } catch {}
  }, quality);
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

// Seed top leaderboard entry so 3D Papan Rank on Social Island shows real data!
await fetch(SERVER + "/api/leaderboard", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ id: "seed-1", name: "KAZEPRO", time: 74.2, points: 240, course: 0, mode: "race", won: true }),
});
await fetch(SERVER + "/api/leaderboard", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ id: "seed-2", name: "SAKURAAI", time: 78.5, points: 185, course: 4, mode: "boss", won: true }),
});

console.log("=== [2] PHONE LANDSCAPE (844x390): MENU SOCIAL ISLAND, SOLO ISLAND, PHOTO MODE, EFFECTS ===");
const phone = await openGame({ width: 844, height: 390 }, true, "HD");
const pp = phone.page;

// Pastikan modeRow tidak overflow layar & tombol SOCIAL ISLAND ada
const modeInfo = await pp.evaluate(() => {
  const row = document.getElementById("modeRow");
  const btn = row.querySelector('button[data-smode="social"]');
  btn.scrollIntoView({ inline: "end" });
  const r = row.getBoundingClientRect();
  return {
    hasBtn: !!btn,
    label: btn?.textContent?.trim(),
    fitsX: r.left >= 0 && r.right <= innerWidth,
    hasHP: /\bHP\b/.test(document.body.innerText),
  };
});
ok("Phone modeRow punya SOCIAL ISLAND & tidak overflow", modeInfo.hasBtn && modeInfo.label === "SOCIAL ISLAND" && modeInfo.fitsX && !modeInfo.hasHP, JSON.stringify(modeInfo));

await pp.click('#modeRow button[data-smode="social"]');
const goTxt = await pp.textContent("#go");
ok("Label tombol mulai berubah ke MASUK ISLAND", goTxt.includes("MASUK ISLAND"), goTxt.trim());
await pp.waitForTimeout(450);
await pp.screenshot({ path: SHOTS + "social-phone-menu.png" });

// Masuk Social Island solo
await pp.click("#go");
await pp.waitForSelector("#socialHud:not([hidden])", { timeout: 15000 });
const socLayout = await pp.evaluate(() => {
  const hudHidden = document.getElementById("hud").hidden;
  const info = document.getElementById("socialInfo").getBoundingClientRect();
  const qual = document.getElementById("quality").getBoundingClientRect();
  return { hudHidden, noHeaderOverlap: info.right < qual.left };
});
ok("Social Island solo aktif tanpa HUD balap & header rapi di kanan", socLayout.hudHidden && socLayout.noHeaderOverlap, JSON.stringify(socLayout));

// Gerak santai sedikit + emot di Social Island & pastikan bubble muncul di atas kepala
await pp.keyboard.down("KeyW");
await pp.waitForTimeout(700);
await pp.keyboard.up("KeyW");
await pp.click("#emoteBar button:nth-child(2)");
await pp.waitForFunction(() =>
  Array.from(document.querySelectorAll(".soc-bubble")).some((d) => d.style.display === "flex"),
  null,
  { timeout: 10000 },
);
await pp.screenshot({ path: SHOTS + "social-phone-island-solo.png" });

// Quick chat strip
await pp.click("#socChatToggle");
await pp.waitForSelector("#socChatStrip:not([hidden])");
await pp.click("#socChatStrip button:nth-child(2)");
await pp.waitForTimeout(350);

// Mode Foto (sembunyikan HUD & tampilkan photoBar)
await pp.click("#socPhotoBtn");
await pp.waitForSelector("#photoBar:not([hidden])");
const photoOn = await pp.evaluate(() => document.body.classList.contains("photo-mode"));
ok("Social Island Foto Mode menyembunyikan HUD", photoOn);
await pp.waitForTimeout(300);
await pp.screenshot({ path: SHOTS + "social-phone-photo.png" });
await pp.click("#photoCloseBtn");

// Keluar Social Island -> balik menu bersih
await pp.click("#socExitBtn");
await pp.waitForSelector("#menu:not([hidden])", { timeout: 10000 });
const socHidden = await pp.evaluate(() => document.getElementById("socialHud").hidden);
ok("Keluar Social Island balik menu bersih", socHidden);

// Screenshot effects di Phone Landscape (Sakura Race, Senja Menu, Neon Night Race)
await pp.click('#modeRow button[data-smode="race"]');
await pp.click("#go");
await pp.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 90000 });
// Aktifkan drift sedikit di Sakura Skyway
await pp.keyboard.down("KeyD");
await pp.keyboard.down("Space");
await pp.waitForTimeout(900);
await pp.screenshot({ path: SHOTS + "effect-phone-sakura-race.png" });
await pp.keyboard.up("Space");
await pp.keyboard.up("KeyD");
await pp.click("#pause");
await pp.click("#home");
await pp.waitForSelector("#menu:not([hidden])");

// Pindah ke Senja Heights (course 1)
await pp.click("#next");
await pp.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
await pp.waitForTimeout(500);
await pp.screenshot({ path: SHOTS + "effect-phone-senja-menu.png" });

// Pindah ke Neon Night (course 2) & balap sebentar
await pp.click("#next");
await pp.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
await pp.click("#go");
await pp.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 90000 });
await pp.waitForTimeout(900);
await pp.screenshot({ path: SHOTS + "effect-phone-neon-race.png" });

ok("Phone tanpa console/page error", phone.errors.length === 0, phone.errors.join("; "));
await phone.ctx.close();

console.log("=== [3] PC (1280x720): SOCIAL ISLAND MABAR 2 PEMAIN + EFFECTS SEMUA MAP ===");
const pc1 = await openGame({ width: 960, height: 540 }, false, "HEMAT");
const pc2 = await openGame({ width: 960, height: 540 }, false, "HEMAT");

// Screenshot menu PC dengan Social Island
await pc1.page.click('#modeRow button[data-smode="social"]');
await pc1.page.waitForTimeout(450);
await pc1.page.screenshot({ path: SHOTS + "social-pc-menu.png" });

// Host buat room mode Social Island, Guest gabung via kode, masuk pulau bareng!
await pc1.page.evaluate(() => {
  if (document.getElementById("mabar").classList.contains("closed")) document.getElementById("mpToggle").click();
});
await pc1.page.fill("#mpName", "KAZEHOST");
await pc1.page.click("#mpCreate");
await pc1.page.waitForFunction(() => document.getElementById("mpRoomCode").textContent.length === 5);
const roomCode = await pc1.page.textContent("#mpRoomCode");
await pc1.page.evaluate(() => document.querySelector('#mpModes button[data-mpmode="social"]').click());
await pc1.page.waitForFunction(() => document.getElementById("mpStart").textContent.includes("MASUK ISLAND"));

await pc2.page.evaluate(() => {
  if (document.getElementById("mabar").classList.contains("closed")) document.getElementById("mpToggle").click();
});
await pc2.page.fill("#mpName", "SAKURAFAN");
await pc2.page.fill("#mpCode", roomCode);
await pc2.page.click("#mpJoinBtn");
await pc2.page.waitForFunction(() => document.getElementById("mpPlayers").textContent.includes("KAZEHOST"), null, { timeout: 15000 });

// Host klik MASUK ISLAND -> kedua pemain langsung masuk pulau tanpa countdown!
await pc1.page.click("#mpStart", { noWaitAfter: true, timeout: 60000 });
await pc1.page.waitForSelector("#socialHud:not([hidden])", { timeout: 60000 });
await pc2.page.waitForSelector("#socialHud:not([hidden])", { timeout: 60000 });

// Gerakkan pc2 sedikit ke depan agar berada di dalam pandangan kamera pc1, lalu kirim emot & chat!
await pc2.page.keyboard.down("KeyW");
await pc2.page.waitForTimeout(900);
await pc2.page.keyboard.up("KeyW");
// AUTO MAJU: lepas W tetap jalan sendiri, rem pakai S biar berhenti di pandangan host
await pc2.page.waitForTimeout(700);
const autoState = await pc2.page.evaluate(() => window.__soraSocialState());
ok("AUTO MAJU Social Island jalan terus sesudah lepas W", autoState.autoMajuAktif === true && autoState.v > 3, JSON.stringify(autoState));
await pc2.page.keyboard.down("KeyS");
await pc2.page.waitForTimeout(500);
await pc2.page.keyboard.up("KeyS");
await pc2.page.click("#socChatToggle");
await pc2.page.click("#socChatStrip button:nth-child(2)");
await pc1.page.click("#emoteBar button:nth-child(7)");
await pc1.page.waitForFunction(() => {
  const tags = Array.from(document.querySelectorAll(".soc-tag")).filter(
    (d) => d.style.display !== "none" && d.textContent.includes("SAKURAFAN"),
  );
  const bubs = Array.from(document.querySelectorAll(".soc-bubble")).filter(
    (d) => d.style.display === "flex",
  );
  return tags.length > 0 && bubs.length > 0;
}, null, { timeout: 15000 });

const mabarCount = await pc1.page.textContent("#socCountPill");
const seesPeerTag = await pc1.page.evaluate(() => {
  return Array.from(document.querySelectorAll(".soc-tag")).some(
    (d) => d.style.display !== "none" && d.textContent.includes("SAKURAFAN"),
  );
});
const bubbleCount = await pc1.page.evaluate(() => {
  return Array.from(document.querySelectorAll(".soc-bubble")).filter(
    (d) => d.style.display === "flex",
  ).length;
});
ok("Mabar Social Island 2 pemain melihat nama & bubble real-time", mabarCount.includes("2/8") && seesPeerTag && bubbleCount >= 1, `${mabarCount}, peerTag=${seesPeerTag}, bubbles=${bubbleCount}`);
await pc1.page.screenshot({ path: SHOTS + "social-pc-mabar-2p.png" });

// Keluar dari mabar Social Island
await pc1.page.click("#socExitBtn");
await pc2.page.click("#socExitBtn");
await pc1.page.waitForSelector("#menu:not([hidden])");
await pc1.page.click("#mpLeave");
await pc2.page.click("#mpLeave");
await pc2.ctx.close();

// Screenshot effects di PC untuk semua 5 map (Sakura, Senja, Neon Night, Snow Peak, Fuji Malam)
await pc1.page.click('#modeRow button[data-smode="race"]');
const mapShotNames = [
  { idx: 0, menu: null, race: "effect-pc-sakura-race.png" },
  { idx: 1, menu: null, race: "effect-pc-senja-race.png" },
  { idx: 2, menu: null, race: "effect-pc-neon-race.png" },
  { idx: 3, menu: null, race: "effect-pc-snow-race.png" },
  { idx: 4, menu: "effect-pc-fuji-menu.png", race: "effect-pc-fuji-race.png" },
];
for (let i = 0; i < mapShotNames.length; i++) {
  const m = mapShotNames[i];
  if (i > 0) {
    await pc1.page.click("#next");
    await pc1.page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
  }
  await pc1.page.waitForTimeout(450);
  if (m.menu) await pc1.page.screenshot({ path: SHOTS + m.menu });

  await pc1.page.click("#go", { noWaitAfter: true, timeout: 60000 });
  await pc1.page.waitForFunction(() => {
    const c = document.getElementById("clock")?.textContent;
    return c && c !== "0:00.00";
  }, null, { timeout: 90000 });
  await pc1.page.keyboard.down("KeyD");
  await pc1.page.keyboard.down("Space");
  await pc1.page.waitForTimeout(1000);
  await pc1.page.screenshot({ path: SHOTS + m.race });
  await pc1.page.keyboard.up("Space");
  await pc1.page.keyboard.up("KeyD");
  await pc1.page.click("#pause");
  await pc1.page.click("#home");
  await pc1.page.waitForSelector("#menu:not([hidden])");
}

ok("PC tanpa console/page error", pc1.errors.length === 0 && pc2.errors.length === 0, [...pc1.errors, ...pc2.errors].join("; "));
await pc1.ctx.close();
await browser.close();

console.log(`=== ALL ${results.length} SOCIAL + EFFECTS CHECKS PASSED ===`);
process.exit(0);
