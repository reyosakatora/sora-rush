// Bukti phone ergonomis + render 4K. Serve dist/ lewat route, tanpa jaringan.
// Pakai: node phone4k-test.mjs [phone|small|portrait|4k|all] [prefix]
import { chromium } from "playwright-core";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
const DIST = new URL("./dist", import.meta.url).pathname;
const OUT = process.env.OUT || "/home/hatch/workspace/your_files";
mkdirSync(OUT, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain", ".png": "image/png", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };
const which = process.argv[2] || "all";
const prefix = process.argv[3] || "phone4k";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/hatch/bin/hatch-chromium-sandbox",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--ignore-gpu-blocklist"],
});
const report = { errors: [], overlaps: [], small: [], offscreen: [], stats: {} };

async function open(opts) {
  const { skin, ...ctxOpts } = opts;
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/leaderboard|Failed to load resource|WebSocket/i.test(m.text())) report.errors.push(m.text()); });
  await page.addInitScript((sk) => {
    try {
      if (sessionStorage.p4kInit) return;
      sessionStorage.p4kInit = 1;
      localStorage.removeItem("soraQuality");
      localStorage.soraUnlocked = JSON.stringify({ char: [...Array(14).keys()], veh: [...Array(18).keys()] });
      localStorage.soraDaily = JSON.stringify({ streak: 1, lastClaim: new Date().toISOString().slice(0, 10) });
      if (sk) { localStorage.soraSkinChar = String(sk[0]); localStorage.soraSkinVeh = String(sk[1]); }
    } catch {}
  }, opts.skin || null);
  await page.route("http://sora.test/**", async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.includes("/api/")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, entries: [], top: [] }) });
    let p = u.pathname;
    if (p.endsWith("/")) p += "index.html";
    const file = join(DIST, p);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
    return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || "application/octet-stream", body: readFileSync(file) });
  });
  await page.goto("http://sora.test/");
  await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 90000 });
  await page.waitForTimeout(1200);
  return { ctx, page };
}

// Audit: semua tombol yang kelihatan harus >= min px, di dalam layar, tidak saling tumpuk.
async function audit(page, tag, min = 44) {
  const res = await page.evaluate((min) => {
    const vis = (e) => {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      return !e.closest("[hidden]") && e.offsetParent !== null || s.position === "fixed";
    };
    const sel = "header button, #touch button, #steerStick, #hud #item, #socTouch button, #socStick, #socialTopBtns button, #emoteBar, #menuTools button, #socZoneAction, #pilot button";
    const els = [...document.querySelectorAll(sel)].filter(vis);
    const W = innerWidth, H = innerHeight;
    const boxes = els.map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.dataset.key || e.dataset.skey || e.className || e.tagName, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, inScroll: !!e.closest("#emoteBar") }; });
    const small = boxes.filter((b) => (b.w < min || b.h < min) && b.id !== "emoteBar").map((b) => `${b.id} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`);
    const off = boxes.filter((b) => b.l < -1 || b.t < -1 || b.r > W + 1 || b.b > H + 1).map((b) => `${b.id} [${b.l.toFixed(0)},${b.t.toFixed(0)},${b.r.toFixed(0)},${b.b.toFixed(0)}]`);
    const ov = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        if (ix > 2 && iy > 2) ov.push(`${a.id} x ${b.id}`);
      }
    return { small, off, ov, n: boxes.length, W, H };
  }, min);
  if (res.small.length) report.small.push(`${tag}: ${res.small.join(", ")}`);
  if (res.off.length) report.offscreen.push(`${tag}: ${res.off.join(", ")}`);
  if (res.ov.length) report.overlaps.push(`${tag}: ${res.ov.join(", ")}`);
  console.log(tag, `${res.W}x${res.H}`, "buttons", res.n, "small", res.small.length, "off", res.off.length, "overlap", res.ov.length);
}

async function shot(page, name) {
  await page.screenshot({ timeout: 180000, path: `${OUT}/${prefix}-${name}.png` });
  console.log("saved", `${OUT}/${prefix}-${name}.png`);
}

async function social(page, name, tag) {
  await page.evaluate(() => document.querySelector('#modeRow button[data-smode="social"]').click());
  await page.evaluate(() => document.getElementById("go").click());
  await page.waitForSelector("#socialHud:not([hidden])", { timeout: 60000 });
  await page.waitForTimeout(2500);
  await audit(page, tag + "-social", 56);
  report.stats[tag + "-social"] = await page.evaluate(() => window.__soraPerf?.());
  if (name) await shot(page, name);
  await page.evaluate(() => document.getElementById("socExitBtn").click());
  await page.waitForSelector("#menu:not([hidden])", { timeout: 20000 });
}

async function race(page, name, tag) {
  await page.evaluate(() => document.querySelector('#modeRow button[data-smode="race"]')?.click());
  await page.evaluate(() => document.getElementById("go").click());
  await page.waitForFunction(() => { const c = document.getElementById("clock")?.textContent; return c && c !== "0:00.00"; }, null, { timeout: 180000 });
  await page.waitForTimeout(2200);
  await audit(page, tag + "-race", 56);
  report.stats[tag + "-race"] = await page.evaluate(() => window.__soraPerf?.());
  if (name) await shot(page, name);
}

async function garasi(page, name, tag, opts = {}) {
  await page.evaluate(() => document.getElementById("garasiBtn").click());
  await page.waitForFunction(() => !document.getElementById("garasi").hidden, null, {timeout:60000});
  if (opts.char !== undefined) {
    await page.evaluate(({ c, v }) => {
      document.querySelectorAll("#swChar button")[c]?.click();
      document.querySelectorAll("#swVeh button")[v]?.click();
    }, { c: opts.char, v: opts.veh });
  }
  await page.waitForTimeout(1500);
  await audit(page, tag + "-garasi", 44);
  report.stats[tag + "-menu"] = await page.evaluate(() => window.__soraPerf?.());
  if (name) await shot(page, name);
  await page.evaluate(() => document.getElementById("garasiClose").click());
}

const phoneCtx = (w, h) => ({ hasTouch: true, isMobile: true, viewport: { width: w, height: h }, deviceScaleFactor: 2 });

if (which === "phone" || which === "all") {
  const { ctx, page } = await open({ ...phoneCtx(844, 390), skin: [3, 12] });
  await audit(page, "844-menu", 44);
  await garasi(page, "garasi-phone", "844", { char: 3, veh: 12 });
  await social(page, "social-phone", "844");
  await race(page, "race-phone", "844");
  await ctx.close();
}
if (which === "small" || which === "all") {
  const { ctx, page } = await open(phoneCtx(740, 360));
  await audit(page, "740-menu", 44);
  await garasi(page, "garasi-740", "740");
  await social(page, "social-740", "740");
  await race(page, "race-740", "740");
  await ctx.close();
}
if (which === "portrait" || which === "all") {
  const { ctx, page } = await open(phoneCtx(360, 740));
  await audit(page, "360p-menu", 44);
  await shot(page, "menu-portrait");
  await social(page, "social-portrait", "360p");
  await race(page, "race-portrait", "360p");
  await ctx.close();
}
if (which === "4k" || which === "all") {
  const { ctx, page } = await open({ viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1, skin: [5, 10] });
  report.stats["4k-menu0"] = await page.evaluate(() => window.__soraPerf?.());
  await garasi(page, "4k-garasi", "4k", { char: 5, veh: 10 });
  await race(page, "4k-race", "4k");
  await ctx.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
